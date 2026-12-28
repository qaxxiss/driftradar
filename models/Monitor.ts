import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const MonitorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, required: true, trim: true, maxlength: 2048 },
    hostname: { type: String, required: true, index: true },
    kind: { type: String, enum: ["Website", "API"], required: true },
    status: { type: String, enum: ["Pending", "Healthy", "Changed", "Paused", "Down"], default: "Pending" },
    intervalSeconds: { type: Number, min: 300, max: 86400, default: 300 },
    lastCheckedAt: { type: Date, default: null },
    lastResponseMs: { type: Number, default: null },
    lastStatusCode: { type: Number, default: null },
    lastContentHash: { type: String, default: null },
    changeCount: { type: Number, min: 0, default: 0 },
    workspaceKey: { type: String, required: true, index: true, default: "local-default" },
  },
  { timestamps: true }
);

MonitorSchema.index({ workspaceKey: 1, createdAt: -1 });

export type MonitorDocument = InferSchemaType<typeof MonitorSchema>;
export const Monitor: Model<MonitorDocument> =
  (mongoose.models.Monitor as Model<MonitorDocument>) ||
  mongoose.model<MonitorDocument>("Monitor", MonitorSchema);
