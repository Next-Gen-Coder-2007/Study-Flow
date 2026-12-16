import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  clearAuthTokens,
  getAuthTokens,
  saveAuthTokens,
} from '../../core/auth/secureStorage';
import { getMeRequest, logoutRequest } from './authApi';
import { AuthResultDTO, UserProfileDTO } from './auth.types';

export type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated';

interface AuthState {
  status: AuthStatus;
  user: UserProfileDTO | null;
}

const initialState: AuthState = {
  status: 'bootstrapping',
  user: null,
};

export const bootstrapAuthSession = createAsyncThunk(
  'auth/bootstrap',
  async (): Promise<UserProfileDTO | null> => {
    const tokens = await getAuthTokens();
    if (!tokens) {
      return null;
    }
    try {
      return await getMeRequest();
    } catch {
      await clearAuthTokens();
      return null;
    }
  },
);

export const signOutSession = createAsyncThunk(
  'auth/signOut',
  async (): Promise<void> => {
    const tokens = await getAuthTokens();
    try {
      if (tokens?.accessToken) {
        await logoutRequest(tokens.refreshToken);
      }
    } catch {
      // Always clear local secure tokens even if network logout fails.
    } finally {
      await clearAuthTokens();
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticatedSession(state, action: PayloadAction<AuthResultDTO>) {
      state.status = 'authenticated';
      state.user = action.payload.user;
    },
    setUserProfile(state, action: PayloadAction<UserProfileDTO>) {
      state.user = action.payload;
    },
    forceUnauthenticated(state) {
      state.status = 'unauthenticated';
      state.user = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuthSession.pending, (state) => {
        state.status = 'bootstrapping';
      })
      .addCase(bootstrapAuthSession.fulfilled, (state, action) => {
        if (action.payload) {
          state.status = 'authenticated';
          state.user = action.payload;
        } else {
          state.status = 'unauthenticated';
          state.user = null;
        }
      })
      .addCase(bootstrapAuthSession.rejected, (state) => {
        state.status = 'unauthenticated';
        state.user = null;
      })
      .addCase(signOutSession.fulfilled, (state) => {
        state.status = 'unauthenticated';
        state.user = null;
      });
  },
});

export const {
  setAuthenticatedSession,
  setUserProfile,
  forceUnauthenticated,
} = authSlice.actions;

export async function persistAndDispatchAuth(
  dispatch: (action: unknown) => void,
  result: AuthResultDTO,
): Promise<void> {
  await saveAuthTokens({
    accessToken: result.tokens.accessToken,
    refreshToken: result.tokens.refreshToken,
  });
  dispatch(setAuthenticatedSession(result));
}

export default authSlice.reducer;
