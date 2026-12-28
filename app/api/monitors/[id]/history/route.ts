import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Monitor } from "@/models/Monitor";
import { Check } from "@/models/Check";
import { Incident } from "@/models/Incident";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function apiDisabled() {
  return NextResponse.json(
    { error: "The unauthenticated monitor API is disabled in production. Implement authentication before enabling public access." },
    { status: 403 }
  );
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV === "production" && process.env.DRIFTRADAR_ENABLE_UNAUTHENTICATED_API !== "true") {
    return apiDisabled();
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid monitor ID." }, { status: 400 });
    }

    const url = new URL(request.url);
    const parsedLimit = z.coerce.number().int().min(1).max(100).safeParse(url.searchParams.get("limit") ?? "50");
    if (!parsedLimit.success) {
      return NextResponse.json({ error: "Limit must be between 1 and 100." }, { status: 400 });
    }

    await connectToDatabase();
    const monitor = await Monitor.findOne({ _id: id, workspaceKey: "local-default" }).select("_id name").lean();
    if (!monitor) return NextResponse.json({ error: "Monitor not found." }, { status: 404 });

    const [checks, incidents] = await Promise.all([
      Check.find({ monitorId: id })
        .sort({ checkedAt: -1 })
        .limit(parsedLimit.data)
        .select("checkedAt success statusCode responseTimeMs responseSizeBytes error")
        .lean(),
      Incident.find({ monitorId: id })
        .sort({ startedAt: -1 })
        .limit(50)
        .select("startedAt resolvedAt cause lastStatusCode")
        .lean(),
    ]);

    return NextResponse.json({
      monitor: { id: String(monitor._id), name: monitor.name },
      checks: checks.map((check) => ({
        id: String(check._id),
        checkedAt: check.checkedAt,
        success: check.success,
        statusCode: check.statusCode,
        responseTimeMs: check.responseTimeMs,
        responseSizeBytes: check.responseSizeBytes,
        error: check.error,
      })),
      incidents: incidents.map((incident) => ({
        id: String(incident._id),
        startedAt: incident.startedAt,
        resolvedAt: incident.resolvedAt,
        cause: incident.cause,
        lastStatusCode: incident.lastStatusCode,
      })),
    });
  } catch (error) {
    console.error("GET /api/monitors/[id]/history failed:", error);
    return NextResponse.json({ error: "Could not load monitor history." }, { status: 500 });
  }
}
