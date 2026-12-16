export type SessionMode = 'pomodoro' | 'stopwatch' | 'custom' | 'open_focus';
export type SessionStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type SessionPhase = 'focus' | 'break';

export interface StudySessionDTO {
  id: string;
  subjectId: string | null;
  topicId: string | null;
  taskId: string | null;
  mode: SessionMode;
  status: SessionStatus;
  currentPhase: SessionPhase;
  targetFocusMinutes: number | null;
  targetBreakMinutes: number | null;
  startedAt: string;
  phaseStartedAt: string;
  pausedAt: string | null;
  endedAt: string | null;
  accumulatedFocusMs: number;
  accumulatedBreakMs: number;
  durationMinutes: number;
  breakDurationMinutes: number;
  notes: string;
  interruptionsCount: number;
  interruptions: Array<{ occurredAt: string; reason: string }>;
  serverTime: string;
}

/**
 * Reconstructs authoritative elapsed focus & break milliseconds from server
 * timestamps rather than counting JS interval ticks.
 */
export function computeSessionElapsedMs(
  session: StudySessionDTO,
  clientNowMs: number = Date.now(),
  clockOffsetMs = 0,
): {
  focusMs: number;
  breakMs: number;
  currentPhaseMs: number;
  remainingTargetMs: number | null;
} {
  const adjustedNow = clientNowMs + clockOffsetMs;
  const phaseStartMs = new Date(session.phaseStartedAt).getTime();

  const liveDeltaMs =
    session.status === 'active' ? Math.max(0, adjustedNow - phaseStartMs) : 0;

  const focusMs =
    session.accumulatedFocusMs +
    (session.currentPhase === 'focus' ? liveDeltaMs : 0);
  const breakMs =
    session.accumulatedBreakMs +
    (session.currentPhase === 'break' ? liveDeltaMs : 0);

  const currentPhaseMs = session.currentPhase === 'focus' ? focusMs : breakMs;

  const targetMinutes =
    session.currentPhase === 'focus'
      ? session.targetFocusMinutes
      : session.targetBreakMinutes;

  const remainingTargetMs =
    targetMinutes !== null
      ? Math.max(0, targetMinutes * 60000 - currentPhaseMs)
      : null;

  return { focusMs, breakMs, currentPhaseMs, remainingTargetMs };
}

export function formatDurationMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}
