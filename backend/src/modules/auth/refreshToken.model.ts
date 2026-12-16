import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IRefreshToken extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  tokenHash: string;
  familyId: string;
  deviceId: string | null;
  revokedAt: Date | null;
  replacedByTokenHash: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RefreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, select: false },
    familyId: { type: String, required: true },
    deviceId: { type: String, default: null, maxlength: 128 },
    revokedAt: { type: Date, default: null },
    replacedByTokenHash: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
    collection: 'refresh_tokens',
  },
);

RefreshTokenSchema.index({ tokenHash: 1 }, { unique: true });
RefreshTokenSchema.index({ userId: 1, familyId: 1, revokedAt: 1 });
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshTokenModel: Model<IRefreshToken> =
  mongoose.models.RefreshToken ??
  mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);
