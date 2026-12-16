import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loadEnv } from '../../config/env';
import { ConflictError, UnauthorizedError } from '../../shared/errors/AppError';
import { IUser, UserModel, UserPreferences } from './user.model';
import { RefreshTokenModel } from './refreshToken.model';
import { LoginInput, LogoutInput, RegisterInput } from './auth.schemas';

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  timezone: string;
  avatarUrl: string | null;
  preferences: UserPreferences;
  googleCalendarConnected: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokensDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResultDTO {
  user: UserProfileDTO;
  tokens: AuthTokensDTO;
}

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH =
  '$2a$12$C6UzMDM.H6dfI/f/IKxGhu5r5sR5X2N8r8nJ2wK9K3y/8p5o6z1y2';

export function toUserProfileDTO(user: IUser): UserProfileDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    timezone: user.timezone,
    avatarUrl: user.avatarUrl,
    preferences: {
      dailyStudyGoalMinutes: user.preferences.dailyStudyGoalMinutes,
      pomodoroFocusMinutes: user.preferences.pomodoroFocusMinutes,
      pomodoroBreakMinutes: user.preferences.pomodoroBreakMinutes,
      preferredStudyWindow: user.preferences.preferredStudyWindow,
      theme: user.preferences.theme,
    },
    googleCalendarConnected: user.googleCalendarConnected,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(userId: string): { token: string; expiresIn: number } {
  const env = loadEnv();
  const token = jwt.sign(
    { sub: userId, role: 'student', jti: crypto.randomUUID() },
    env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', expiresIn: env.JWT_ACCESS_TTL_SECONDS },
  );
  return { token, expiresIn: env.JWT_ACCESS_TTL_SECONDS };
}

async function issueSessionTokens(
  userId: string,
  deviceId: string | null = null,
  familyId: string = crypto.randomUUID(),
): Promise<AuthTokensDTO> {
  const env = loadEnv();
  const { token: accessToken, expiresIn } = signAccessToken(userId);
  const rawRefresh = crypto.randomBytes(48).toString('base64url');
  const tokenHash = hashRefreshToken(rawRefresh);
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await RefreshTokenModel.create({
    userId,
    tokenHash,
    familyId,
    deviceId,
    expiresAt,
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    expiresIn,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResultDTO> {
  const existing = await UserModel.findOne({
    email: input.email,
    deletedAt: null,
  }).lean();

  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
    timezone: input.timezone,
  });

  const tokens = await issueSessionTokens(user._id.toString());
  return {
    user: toUserProfileDTO(user),
    tokens,
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResultDTO> {
  const user = await UserModel.findOne({
    email: input.email,
    deletedAt: null,
  }).select('+passwordHash');

  if (!user) {
    await bcrypt.compare(input.password, DUMMY_BCRYPT_HASH);
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const tokens = await issueSessionTokens(
    user._id.toString(),
    input.deviceId ?? null,
  );
  return {
    user: toUserProfileDTO(user),
    tokens,
  };
}

export async function refreshSession(
  rawRefreshToken: string,
): Promise<AuthTokensDTO> {
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const now = new Date();

  // Atomically claim the active refresh token so concurrent requests cannot mint duplicate sessions.
  const claimed = await RefreshTokenModel.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now } },
    { new: false },
  ).select('+tokenHash');

  if (!claimed) {
    const existing = await RefreshTokenModel.findOne({ tokenHash }).select(
      '+tokenHash',
    );
    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token');
    }
    if (existing.revokedAt !== null) {
      await RefreshTokenModel.updateMany(
        { userId: existing.userId, familyId: existing.familyId, revokedAt: null },
        { $set: { revokedAt: now } },
      );
      throw new UnauthorizedError('Refresh token has been revoked');
    }
    throw new UnauthorizedError('Refresh token expired');
  }

  const user = await UserModel.findOne({
    _id: claimed.userId,
    deletedAt: null,
  }).lean();
  if (!user) {
    throw new UnauthorizedError('Account is no longer active');
  }

  const nextTokens = await issueSessionTokens(
    claimed.userId.toString(),
    claimed.deviceId,
    claimed.familyId,
  );
  const nextHash = hashRefreshToken(nextTokens.refreshToken);

  await RefreshTokenModel.updateOne(
    { _id: claimed._id },
    { $set: { replacedByTokenHash: nextHash } },
  );

  return nextTokens;
}

export async function logoutUser(
  userId: string,
  input: LogoutInput,
): Promise<void> {
  if (input.allDevices) {
    await RefreshTokenModel.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    return;
  }

  if (input.refreshToken) {
    const tokenHash = hashRefreshToken(input.refreshToken);
    await RefreshTokenModel.updateOne(
      { userId, tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
}
