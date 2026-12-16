import { apiRequest } from '../../core/api/client';
import { AuthResultDTO, UserProfileDTO } from './auth.types';

export function registerRequest(input: {
  name: string;
  email: string;
  password: string;
  timezone: string;
}): Promise<AuthResultDTO> {
  return apiRequest<AuthResultDTO>('/auth/register', {
    method: 'POST',
    body: input,
    authenticated: false,
  });
}

export function loginRequest(input: {
  email: string;
  password: string;
}): Promise<AuthResultDTO> {
  return apiRequest<AuthResultDTO>('/auth/login', {
    method: 'POST',
    body: input,
    authenticated: false,
  });
}

export function logoutRequest(refreshToken?: string): Promise<void> {
  return apiRequest<void>('/auth/logout', {
    method: 'POST',
    body: refreshToken ? { refreshToken } : {},
    authenticated: true,
    retryOnUnauthorized: false,
  });
}

export function getMeRequest(): Promise<UserProfileDTO> {
  return apiRequest<UserProfileDTO>('/users/me', {
    method: 'GET',
    authenticated: true,
  });
}

export function updateMeRequest(input: {
  name?: string;
  timezone?: string;
  preferences?: Partial<UserProfileDTO['preferences']>;
}): Promise<UserProfileDTO> {
  return apiRequest<UserProfileDTO>('/users/me', {
    method: 'PATCH',
    body: input,
    authenticated: true,
  });
}
