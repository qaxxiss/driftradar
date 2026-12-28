import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import { Monitor } from "@/models/Monitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  status: z.enum(["Pending", "Paused"]).optional(),
  intervalSeconds: z.number().int().min(300).max(86400).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

function apiDisabled() {
  return NextResponse.json(
    { error: "The unauthenticated monitor API is disabled in production. Implement authentication before enabling public access." },
    { status: 403 }
  );
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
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

    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide a valid name, status, or check interval." }, { status: 400 });
    }

    await connectToDatabase();
    const monitor = await Monitor.findOneAndUpdate(
      { _id: id, workspaceKey: "local-default" },
      { $set: parsed.data },
      { new: true, runValidators: true }
    ).lean();

    if (!monitor) return NextResponse.json({ error: "Monitor not found." }, { status: 404 });

    return NextResponse.json({
      monitor: {
        id: String(monitor._id),
        name: monitor.name,
        url: monitor.url,
        kind: monitor.kind,
        status: monitor.status,
        intervalSeconds: monitor.intervalSeconds,
        lastCheckedAt: monitor.lastCheckedAt,
        lastResponseMs: monitor.lastResponseMs,
        lastStatusCode: monitor.lastStatusCode,
        changes: monitor.changeCount,
      },
    });
  } catch (error) {
    console.error("PATCH /api/monitors/[id] failed:", error);
    return NextResponse.json({ error: "Could not update this monitor." }, { status: 500 });
  }
}
