import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const IncidentSchema = new Schema({
  monitorId: { type: Schema.Types.ObjectId, ref: "Monitor", required: true, index: true },
  startedAt: { type: Date, required: true, index: true },
  resolvedAt: { type: Date, default: null, index: true },
  cause: { type: String, default: null, maxlength: 300 },
  lastStatusCode: { type: Number, default: null },
}, { timestamps: true });

IncidentSchema.index({ monitorId: 1, resolvedAt: 1 });

export type IncidentDocument = InferSchemaType<typeof IncidentSchema>;
export const Incident: Model<IncidentDocument> =
  (mongoose.models.Incident as Model<IncidentDocument>) ||
  mongoose.model<IncidentDocument>("Incident", IncidentSchema);
