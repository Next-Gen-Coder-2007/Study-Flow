import {
  ConflictError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../shared/errors/AppError';
import { SubjectModel } from '../subjects/subject.model';
import { AcademicTaskModel } from '../tasks/task.model';
import { TopicModel } from '../topics/topic.model';
import {
  IStudySession,
  SessionMode,
  SessionPhase,
  SessionStatus,
  StudySessionModel,
} from './studySession.model';
import {
  FinishSessionInput,
  ListSessionsQuery,
  StartSessionInput,
} from './sessions.schemas';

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

export function toSessionDTO(s: IStudySession, now = new Date()): StudySessionDTO {
  return {
    id: s._id.toString(),
    subjectId: s.subjectId ? s.subjectId.toString() : null,
    topicId: s.topicId ? s.topicId.toString() : null,
    taskId: s.taskId ? s.taskId.toString() : null,
    mode: s.mode,
    status: s.status,
    currentPhase: s.currentPhase,
    targetFocusMinutes: s.targetFocusMinutes,
    targetBreakMinutes: s.targetBreakMinutes,
    startedAt: s.startedAt.toISOString(),
    phaseStartedAt: s.phaseStartedAt.toISOString(),
    pausedAt: s.pausedAt ? s.pausedAt.toISOString() : null,
    endedAt: s.endedAt ? s.endedAt.toISOString() : null,
    accumulatedFocusMs: s.accumulatedFocusMs,
    accumulatedBreakMs: s.accumulatedBreakMs,
    durationMinutes: s.durationMinutes,
    breakDurationMinutes: s.breakDurationMinutes,
    notes: s.notes,
    interruptionsCount: s.interruptionsCount,
    interruptions: s.interruptions.map((i) => ({
      occurredAt: i.occurredAt.toISOString(),
      reason: i.reason,
    })),
    serverTime: now.toISOString(),
  };
}

function accumulateElapsedForPhase(
  session: IStudySession,
  until: Date,
): { focusMs: number; breakMs: number } {
  let focusMs = session.accumulatedFocusMs;
  let breakMs = session.accumulatedBreakMs;

  if (session.status === 'active') {
    const delta = Math.max(0, until.getTime() - session.phaseStartedAt.getTime());
    if (session.currentPhase === 'focus') {
      focusMs += delta;
    } else {
      breakMs += delta;
    }
  }

  return { focusMs, breakMs };
}

export async function getActiveSession(
  userId: string,
): Promise<StudySessionDTO | null> {
  const session = await StudySessionModel.findOne({
    userId,
    status: { $in: ['active', 'paused'] },
  });
  return session ? toSessionDTO(session) : null;
}

export async function listSessions(userId: string, query: ListSessionsQuery) {
  const filter: Record<string, unknown> = { userId };
  if (query.subjectId) filter.subjectId = query.subjectId;
  if (query.status) filter.status = query.status;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    StudySessionModel.find(filter)
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(query.limit),
    StudySessionModel.countDocuments(filter),
  ]);

  return {
    items: items.map((s) => toSessionDTO(s)),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      hasMore: skip + items.length < total,
    },
  };
}

export async function getSessionById(
  userId: string,
  id: string,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  return toSessionDTO(session);
}

export async function startSession(
  userId: string,
  input: StartSessionInput,
): Promise<StudySessionDTO> {
  const existingByKey = await StudySessionModel.findOne({
    userId,
    idempotencyKey: input.idempotencyKey,
  });
  if (existingByKey) {
    return toSessionDTO(existingByKey);
  }

  const active = await StudySessionModel.findOne({
    userId,
    status: { $in: ['active', 'paused'] },
  }).lean();
  if (active) {
    throw new ConflictError('An active study session is already in progress');
  }

  if (input.subjectId) {
    const subj = await SubjectModel.findOne({
      _id: input.subjectId,
      userId,
      deletedAt: null,
    }).lean();
    if (!subj) throw new NotFoundError('Referenced subject not found');
  }
  if (input.topicId) {
    const topic = await TopicModel.findOne({
      _id: input.topicId,
      userId,
      deletedAt: null,
    }).lean();
    if (!topic) throw new NotFoundError('Referenced topic not found');
  }
  if (input.taskId) {
    const task = await AcademicTaskModel.findOne({
      _id: input.taskId,
      userId,
      deletedAt: null,
    }).lean();
    if (!task) throw new NotFoundError('Referenced task not found');
  }

  const now = new Date();
  const targetFocus =
    input.mode === 'stopwatch' || input.mode === 'open_focus'
      ? null
      : (input.targetFocusMinutes ?? 25);
  const targetBreak =
    input.mode === 'pomodoro' ? (input.targetBreakMinutes ?? 5) : null;

  try {
    const created = await StudySessionModel.create({
      userId,
      subjectId: input.subjectId ?? null,
      topicId: input.topicId ?? null,
      taskId: input.taskId ?? null,
      mode: input.mode,
      status: 'active',
      currentPhase: 'focus',
      targetFocusMinutes: targetFocus,
      targetBreakMinutes: targetBreak,
      startedAt: now,
      phaseStartedAt: now,
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
    });
    return toSessionDTO(created, now);
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    ) {
      throw new ConflictError('An active study session is already in progress');
    }
    throw err;
  }
}

export async function pauseSession(
  userId: string,
  id: string,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  if (session.status === 'paused') return toSessionDTO(session);
  if (session.status !== 'active') {
    throw new UnprocessableEntityError('Only an active session can be paused');
  }

  const now = new Date();
  const { focusMs, breakMs } = accumulateElapsedForPhase(session, now);
  session.accumulatedFocusMs = focusMs;
  session.accumulatedBreakMs = breakMs;
  session.status = 'paused';
  session.pausedAt = now;
  await session.save();
  return toSessionDTO(session, now);
}

export async function resumeSession(
  userId: string,
  id: string,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  if (session.status === 'active') return toSessionDTO(session);
  if (session.status !== 'paused') {
    throw new UnprocessableEntityError('Only a paused session can be resumed');
  }

  const now = new Date();
  session.status = 'active';
  session.phaseStartedAt = now;
  session.pausedAt = null;
  await session.save();
  return toSessionDTO(session, now);
}

export async function switchSessionPhase(
  userId: string,
  id: string,
  phase: SessionPhase,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  if (session.status !== 'active' && session.status !== 'paused') {
    throw new UnprocessableEntityError('Session is already finished');
  }

  const now = new Date();
  const { focusMs, breakMs } = accumulateElapsedForPhase(session, now);
  session.accumulatedFocusMs = focusMs;
  session.accumulatedBreakMs = breakMs;
  session.currentPhase = phase;
  session.phaseStartedAt = now;
  if (session.status === 'paused') {
    session.pausedAt = now;
  }
  await session.save();
  return toSessionDTO(session, now);
}

export async function recordInterruption(
  userId: string,
  id: string,
  reason: string,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  if (session.status !== 'active' && session.status !== 'paused') {
    throw new UnprocessableEntityError('Cannot log interruption on finished session');
  }

  const now = new Date();
  session.interruptionsCount += 1;
  session.interruptions.push({ occurredAt: now, reason });
  await session.save();
  return toSessionDTO(session, now);
}

export async function finishSession(
  userId: string,
  id: string,
  input: FinishSessionInput,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  if (session.status === 'completed') return toSessionDTO(session);
  if (session.status === 'cancelled') {
    throw new UnprocessableEntityError('Cancelled session cannot be finished');
  }

  const now = new Date();
  const { focusMs, breakMs } = accumulateElapsedForPhase(session, now);
  session.accumulatedFocusMs = focusMs;
  session.accumulatedBreakMs = breakMs;
  session.durationMinutes = Math.round(focusMs / 60000);
  session.breakDurationMinutes = Math.round(breakMs / 60000);
  session.status = 'completed';
  session.endedAt = now;
  session.pausedAt = null;
  if (input.notes !== undefined) session.notes = input.notes;

  await session.save();
  return toSessionDTO(session, now);
}

export async function cancelSession(
  userId: string,
  id: string,
): Promise<StudySessionDTO> {
  const session = await StudySessionModel.findOne({ _id: id, userId });
  if (!session) throw new NotFoundError('Study session not found');
  if (session.status === 'cancelled') return toSessionDTO(session);
  if (session.status === 'completed') {
    throw new UnprocessableEntityError('Completed session cannot be cancelled');
  }

  const now = new Date();
  session.status = 'cancelled';
  session.endedAt = now;
  session.pausedAt = null;
  await session.save();
  return toSessionDTO(session, now);
}
