import {
  NotFoundError,
  UnprocessableEntityError,
} from '../../shared/errors/AppError';
import { RefreshTokenModel } from '../auth/refreshToken.model';
import { toUserProfileDTO, UserProfileDTO } from '../auth/auth.service';
import { UserModel } from '../auth/user.model';
import { DeleteMeInput, UpdateMeInput } from './users.schemas';

export async function getUserProfile(userId: string): Promise<UserProfileDTO> {
  const user = await UserModel.findOne({ _id: userId, deletedAt: null });
  if (!user) {
    throw new NotFoundError('User account not found');
  }
  return toUserProfileDTO(user);
}

export async function updateUserProfile(
  userId: string,
  input: UpdateMeInput,
): Promise<UserProfileDTO> {
  const user = await UserModel.findOne({ _id: userId, deletedAt: null });
  if (!user) {
    throw new NotFoundError('User account not found');
  }

  if (input.name !== undefined) user.name = input.name;
  if (input.timezone !== undefined) user.timezone = input.timezone;
  if (input.preferences) {
    user.preferences = {
      ...user.preferences,
      ...input.preferences,
    };
  }

  await user.save();
  return toUserProfileDTO(user);
}

export async function softDeleteUserAccount(
  userId: string,
  input: DeleteMeInput,
): Promise<void> {
  const user = await UserModel.findOne({ _id: userId, deletedAt: null });
  if (!user) {
    throw new NotFoundError('User account not found');
  }

  if (user.email !== input.confirmEmail) {
    throw new UnprocessableEntityError(
      'Confirmation email does not match account email',
    );
  }

  user.deletedAt = new Date();
  await user.save();

  await RefreshTokenModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}
