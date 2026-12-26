import { NextResponse } from "next/server";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Monitor } from "@/models/Monitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createMonitorSchema = z.object({
  name: z.string().trim().max(80).optional().default(""),
  url: z.string().trim().min(1).max(2048),
}).strict();

function validatePublicHttpUrl(input: string) {
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\\/\\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname.toLowerCase().replace(/^\\[|\\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) return null;

  if (isIP(hostname)) {
    try {
      if (ipaddr.parse(hostname).range() !== "unicast") return null;
    } catch {
      return null;
    }
  }

  parsed.hash = "";
  return parsed;
}

function apiDisabled() {
  return NextResponse.json(
    { error: "The unauthenticated monitor API is disabled in production. Implement authentication before enabling public access." },
    { status: 403 }
  );
}

function databaseUnavailable() {
  return NextResponse.json(
    { error: "Database is not configured. Add MONGODB_URI to .env.local and restart the dev server." },
    { status: 503 }
  );
}

function isProductionApiDisabled() {
  return process.env.NODE_ENV === "production" &&
    process.env.DRIFTRADAR_ENABLE_UNAUTHENTICATED_API !== "true";
}

export async function GET() {
  if (isProductionApiDisabled()) return apiDisabled();
  if (!process.env.MONGODB_URI) return databaseUnavailable();

  try {
    await connectToDatabase();
    const monitors = await Monitor.find({ workspaceKey: "local-default" })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      monitors: monitors.map((monitor) => ({
        id: String(monitor._id),
        name: monitor.name,
        url: monitor.url,
        hostname: monitor.hostname,
        kind: monitor.kind,
        status: monitor.status,
        intervalSeconds: monitor.intervalSeconds,
        createdAt: monitor.createdAt,
        lastCheckedAt: monitor.lastCheckedAt,
        lastResponseMs: monitor.lastResponseMs,
        lastStatusCode: monitor.lastStatusCode,
        changes: monitor.changeCount,
      })),
    });
  } catch (error) {
    console.error("GET /api/monitors failed:", error);
    return NextResponse.json({ error: "Could not load monitors from the database." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (isProductionApiDisabled()) return apiDisabled();
  if (!process.env.MONGODB_URI) return databaseUnavailable();

  try {
    const body = createMonitorSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ error: "Enter a valid URL and a name under 80 characters." }, { status: 400 });
    }

    const parsed = validatePublicHttpUrl(body.data.url);
    if (!parsed) {
      return NextResponse.json(
        { error: "Use a public HTTP or HTTPS URL. Local, private-network, credentialed, and unsupported URLs are blocked." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const hostname = parsed.hostname.toLowerCase();
    const kind = parsed.pathname.startsWith("/api/") || hostname.startsWith("api.") ? "API" : "Website";
    const name = body.data.name || hostname.replace(/^www\\./, "");

    const monitor = await Monitor.create({
      name,
      url: parsed.toString(),
      hostname,
      kind,
      status: "Pending",
      workspaceKey: "local-default",
    });

    return NextResponse.json({
      monitor: {
        id: String(monitor._id),
        name: monitor.name,
        url: monitor.url,
        hostname: monitor.hostname,
        kind: monitor.kind,
        status: monitor.status,
        intervalSeconds: monitor.intervalSeconds,
        createdAt: monitor.createdAt,
        lastCheckedAt: null,
        lastResponseMs: null,
        lastStatusCode: null,
        changes: 0,
      },
    }, { status: 201 });
  } catch (error) {
    console.error("POST /api/monitors failed:", error);
    return NextResponse.json({ error: "Could not save this monitor." }, { status: 500 });
  }
}
