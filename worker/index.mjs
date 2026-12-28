import mongoose from "mongoose";
import ipaddr from "ipaddr.js";
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { createHash } from "node:crypto";

const MONGODB_URI = process.env.MONGODB_URI;
const BATCH_SIZE = Math.min(100, Math.max(1, Number(process.env.DRIFTRADAR_WORKER_BATCH_SIZE || 20)));
const POLL_INTERVAL_MS = 15_000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 64 * 1024;
const USER_AGENT = "DriftRadar-Monitor/1.0";

if (!MONGODB_URI) {
  console.error("Missing MONGODB_URI. Worker cannot start.");
  process.exit(1);
}

const monitorSchema = new mongoose.Schema({
  name: String,
  url: String,
  hostname: String,
  kind: String,
  status: String,
  intervalSeconds: { type: Number, default: 300 },
  lastCheckedAt: Date,
  lastResponseMs: Number,
  lastStatusCode: Number,
  lastContentHash: String,
  changeCount: { type: Number, default: 0 },
  workspaceKey: String,
}, { strict: false, collection: "monitors" });

const checkSchema = new mongoose.Schema({
  monitorId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  checkedAt: { type: Date, required: true, index: true },
  success: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, default: null },
  responseSizeBytes: { type: Number, default: 0 },
  contentHash: { type: String, default: null },
  error: { type: String, default: null },
}, { timestamps: true, collection: "checks" });
checkSchema.index({ monitorId: 1, checkedAt: -1 });

const incidentSchema = new mongoose.Schema({
  monitorId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  startedAt: { type: Date, required: true },
  resolvedAt: { type: Date, default: null },
  cause: { type: String, default: null },
  lastStatusCode: { type: Number, default: null },
}, { timestamps: true, collection: "incidents" });
incidentSchema.index({ monitorId: 1, resolvedAt: 1 });

const Monitor = mongoose.models.WorkerMonitor || mongoose.model("WorkerMonitor", monitorSchema);
const Check = mongoose.models.Check || mongoose.model("Check", checkSchema);
const Incident = mongoose.models.Incident || mongoose.model("Incident", incidentSchema);

function isPublicAddress(address) {
  try {
    const parsed = ipaddr.parse(address);
    return parsed.kind() === "ipv4"
      ? parsed.range() === "unicast"
      : parsed.range() === "unicast";
  } catch {
    return false;
  }
}

async function resolvePublicHost(hostname) {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !normalized ||
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized === "metadata.google.internal"
  ) throw new Error("Blocked non-public hostname");

  if (ipaddr.isValid(normalized)) {
    if (!isPublicAddress(normalized)) throw new Error("Blocked private or reserved IP address");
    const parsed = ipaddr.parse(normalized);
    return { address: normalized, family: parsed.kind() === "ipv4" ? 4 : 6 };
  }

  const records = await lookup(normalized, { all: true, verbatim: true });
  if (!records.length || records.some((record) => !isPublicAddress(record.address))) {
    throw new Error("Hostname resolves to a private or reserved IP address");
  }
  return records[0];
}

function requestOnce(url, redirectCount = 0) {
  return new Promise(async (resolve, reject) => {
    if (redirectCount > 3) return reject(new Error("Too many redirects"));

    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return reject(new Error("Invalid monitor URL"));
    }

    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      return reject(new Error("Only credential-free HTTP and HTTPS URLs are allowed"));
    }

    let vetted;
    try {
      vetted = await resolvePublicHost(parsed.hostname);
    } catch (error) {
      return reject(error);
    }

    const transport = parsed.protocol === "https:" ? https : http;
    const port = parsed.port ? Number(parsed.port) : (parsed.protocol === "https:" ? 443 : 80);
    const started = Date.now();
    const options = {
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port,
      method: "GET",
      path: parsed.pathname + parsed.search,
      headers: {
        "user-agent": USER_AGENT,
        accept: "*/*",
        "accept-encoding": "identity",
        connection: "close",
      },
      // Pin the socket to the address we validated to mitigate DNS rebinding.
      lookup: (_hostname, _options, callback) => callback(null, vetted.address, vetted.family),
      servername: parsed.hostname,
    };

    const req = transport.request(options, (res) => {
      const statusCode = res.statusCode || 0;
      const location = res.headers.location;
      if ([301, 302, 303, 307, 308].includes(statusCode) && location) {
        res.resume();
        let next;
        try { next = new URL(location, parsed).toString(); }
        catch { return reject(new Error("Invalid redirect URL")); }
        requestOnce(next, redirectCount + 1).then(resolve, reject);
        return;
      }

      const chunks = [];
      let size = 0;
      let truncated = false;
      res.on("data", (chunk) => {
        size += chunk.length;
        if (size <= MAX_BODY_BYTES) chunks.push(chunk);
        else {
          truncated = true;
          res.destroy(new Error("Response body exceeded the 64 KB monitoring limit"));
        }
      });
      res.on("end", () => {
        const body = Buffer.concat(chunks);
        resolve({
          statusCode,
          responseTimeMs: Date.now() - started,
          responseSizeBytes: size,
          contentHash: createHash("sha256").update(body).digest("hex"),
          truncated,
        });
      });
      res.on("error", reject);
    });

    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error("Request timed out after 10 seconds")));
    req.on("error", reject);
    req.end();
  });
}

async function performCheck(monitor) {
  const checkedAt = new Date();
  let result;
  let error = null;

  try {
    result = await requestOnce(monitor.url);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : "Request failed";
  }

  const success = Boolean(result && result.statusCode >= 200 && result.statusCode < 400);
  const previousHash = monitor.lastContentHash || null;
  const changed = success && previousHash && result.contentHash !== previousHash;
  const nextStatus = !success ? "Down" : changed ? "Changed" : "Healthy";

  await Check.create({
    monitorId: monitor._id,
    checkedAt,
    success,
    statusCode: result?.statusCode ?? null,
    responseTimeMs: result?.responseTimeMs ?? null,
    responseSizeBytes: result?.responseSizeBytes ?? 0,
    contentHash: result?.contentHash ?? null,
    error,
  });

  const monitorUpdate = await Monitor.updateOne(
    { _id: monitor._id, status: { $ne: "Paused" } },
    {
      $set: {
        lastCheckedAt: checkedAt,
        lastResponseMs: result?.responseTimeMs ?? null,
        lastStatusCode: result?.statusCode ?? null,
        status: nextStatus,
        ...(success ? { lastContentHash: result.contentHash } : {}),
      },
      ...(changed ? { $inc: { changeCount: 1 } } : {}),
    }
  );

  if (monitorUpdate.matchedCount === 0) return;

  if (!success) {
    await Incident.updateOne(
      { monitorId: monitor._id, resolvedAt: null },
      {
        $setOnInsert: { monitorId: monitor._id, startedAt: checkedAt },
        $set: { cause: error || `HTTP ${result?.statusCode ?? "request failure"}`, lastStatusCode: result?.statusCode ?? null },
      },
      { upsert: true }
    );
  } else {
    await Incident.updateMany(
      { monitorId: monitor._id, resolvedAt: null },
      { $set: { resolvedAt: checkedAt } }
    );
  }

  console.log(JSON.stringify({
    event: "monitor_checked",
    monitorId: String(monitor._id),
    status: nextStatus,
    statusCode: result?.statusCode ?? null,
    responseTimeMs: result?.responseTimeMs ?? null,
    changed: Boolean(changed),
    error,
  }));
}

async function processDueMonitors() {
  const now = new Date();
  const dueBefore = new Date(now.getTime() - 60_000);
  const candidates = await Monitor.find({
    status: { $ne: "Paused" },
    $or: [
      { lastCheckedAt: null },
      { lastCheckedAt: { $exists: false } },
      { $expr: { $lte: ["$lastCheckedAt", { $subtract: [now, { $multiply: [{ $ifNull: ["$intervalSeconds", 300] }, 1000] }] }] } },
    ],
  }).sort({ lastCheckedAt: 1 }).limit(BATCH_SIZE).lean();

  for (const candidate of candidates) {
    const dueAt = candidate.lastCheckedAt
      ? new Date(new Date(candidate.lastCheckedAt).getTime() + Math.max(300, candidate.intervalSeconds || 300) * 1000)
      : dueBefore;
    if (dueAt > now) continue;

    const claimed = await Monitor.findOneAndUpdate(
      {
        _id: candidate._id,
        status: { $ne: "Paused" },
        ...(candidate.lastCheckedAt
          ? { lastCheckedAt: candidate.lastCheckedAt }
          : { $or: [{ lastCheckedAt: null }, { lastCheckedAt: { $exists: false } }] }),
      },
      { $set: { lastCheckedAt: now } },
      { new: false }
    ).lean();

    if (!claimed) continue;
    try {
      await performCheck({ ...candidate, lastCheckedAt: now });
    } catch (error) {
      console.error("Monitor check processing failed:", String(error));
    }
  }
}

async function main() {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  console.log("DriftRadar monitoring worker connected to MongoDB.");
  if (process.argv.includes("--once")) {
    try {
      await processDueMonitors();
    } finally {
      await mongoose.disconnect();
    }
    return;
  }
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    console.log("Stopping DriftRadar worker...");
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);

  while (!stopping) {
    const started = Date.now();
    try {
      await processDueMonitors();
    } catch (error) {
      console.error("Worker polling cycle failed:", error);
    }
    const wait = Math.max(1000, POLL_INTERVAL_MS - (Date.now() - started));
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

main().catch((error) => {
  console.error("Fatal worker error:", error);
  process.exit(1);
});
