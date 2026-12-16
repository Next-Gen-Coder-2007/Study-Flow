import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { fetchActiveSessionRequest } from './timerApi';
import { StudySessionDTO } from './timerMath';

interface TimerState {
  activeSession: StudySessionDTO | null;
  clockOffsetMs: number;
  syncing: boolean;
  syncError: string | null;
}

const initialState: TimerState = {
  activeSession: null,
  clockOffsetMs: 0,
  syncing: false,
  syncError: null,
};

export const syncActiveSession = createAsyncThunk(
  'timer/syncActive',
  async (): Promise<{ session: StudySessionDTO | null; clockOffsetMs: number }> => {
    const session = await fetchActiveSessionRequest();
    const clockOffsetMs = session
      ? new Date(session.serverTime).getTime() - Date.now()
      : 0;
    return { session, clockOffsetMs };
  },
);

const timerSlice = createSlice({
  name: 'timer',
  initialState,
  reducers: {
    setActiveSession(state, action: PayloadAction<StudySessionDTO | null>) {
      const s = action.payload;
      if (!s || s.status === 'completed' || s.status === 'cancelled') {
        state.activeSession = null;
        state.clockOffsetMs = 0;
      } else {
        state.activeSession = s;
        state.clockOffsetMs = new Date(s.serverTime).getTime() - Date.now();
      }
      state.syncError = null;
    },
    clearTimerState(state) {
      state.activeSession = null;
      state.clockOffsetMs = 0;
      state.syncError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(syncActiveSession.pending, (state) => {
        state.syncing = true;
        state.syncError = null;
      })
      .addCase(syncActiveSession.fulfilled, (state, action) => {
        state.syncing = false;
        state.activeSession = action.payload.session;
        state.clockOffsetMs = action.payload.clockOffsetMs;
      })
      .addCase(syncActiveSession.rejected, (state, action) => {
        state.syncing = false;
        state.syncError = action.error.message ?? 'Failed to sync timer';
      });
  },
});

export const { setActiveSession, clearTimerState } = timerSlice.actions;
export default timerSlice.reducer;
