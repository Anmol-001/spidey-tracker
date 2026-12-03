import { Model, Schema, model, models } from 'mongoose';
import type { IRefreshToken } from './auth.types.js';

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyId: { type: String, required: true, index: true },
    // TTL index: MongoDB deletes the document once expiresAt has passed (checked every ~60 s)
    expiresAt: { type: Date, required: true, expires: 0 },
    rotatedAt: { type: Date, default: null },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);

export const RefreshToken =
  (models['RefreshToken'] as Model<IRefreshToken>) ||
  model<IRefreshToken>('RefreshToken', refreshTokenSchema, 'refresh_tokens');
