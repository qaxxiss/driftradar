import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const CheckSchema = new Schema({
  monitorId: { type: Schema.Types.ObjectId, ref: "Monitor", required: true, index: true },
  checkedAt: { type: Date, required: true, index: true },
  success: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, default: null },
  responseSizeBytes: { type: Number, default: 0 },
  contentHash: { type: String, default: null },
  error: { type: String, default: null, maxlength: 300 },
}, { timestamps: true });

CheckSchema.index({ monitorId: 1, checkedAt: -1 });

export type CheckDocument = InferSchemaType<typeof CheckSchema>;
export const Check: Model<CheckDocument> =
  (mongoose.models.Check as Model<CheckDocument>) ||
  mongoose.model<CheckDocument>("Check", CheckSchema);
