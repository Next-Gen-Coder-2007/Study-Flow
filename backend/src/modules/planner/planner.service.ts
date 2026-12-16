import { z } from 'zod';
import {
  NotFoundError,
  UnprocessableEntityError,
} from '../../shared/errors/AppError';
import { getGeminiAdapter } from '../ai/geminiClient';
import { UserModel } from '../auth/user.model';
import { StudyGoalModel } from '../goals/goal.model';
import {
  removeStudyBlockFromGoogleCalendar,
  syncStudyBlockToGoogleCalendar,
} from '../integrations/calendar.service';
import { CalendarEventModel } from '../integrations/calendarEvent.model';
import { dispatchOrScheduleNotification } from '../notifications/notifications.service';
import { SubjectModel } from '../subjects/subject.model';
import { AcademicTaskModel } from '../tasks/task.model';
import {
  ConflictItem,
  detectIntervalConflicts,
  generateDeterministicDailySchedule,
} from './plannerEngine';
import {
  CreateBlockInput,
  UpdateBlockInput,
} from './planner.schemas';
import {
  IStudyBlock,
  StudyBlockModel,
  StudyBlockStatus,
} from './studyBlock.model';

export interface StudyBlockDTO {
  id: string;
  date: string;
  taskId: string | null;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  startTime: string;
  endTime: string;
  estimatedMinutes: number;
  orderIndex: number;
  status: StudyBlockStatus;
  source: 'manual' | 'deterministic_engine' | 'ai_engine';
}

function toBlockDTO(b: IStudyBlock): StudyBlockDTO {
  return {
    id: b._id.toString(),
    date: b.date,
    taskId: b.taskId ? b.taskId.toString() : null,
    subjectId: b.subjectId ? b.subjectId.toString() : null,
    topicId: b.topicId ? b.topicId.toString() : null,
    title: b.title,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime.toISOString(),
    estimatedMinutes: b.estimatedMinutes,
    orderIndex: b.orderIndex,
    status: b.status,
    source: b.source,
  };
}

export function getLocalDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getWeekStartString(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export async function getDailyPlanner(userId: string, dateStr?: string) {
  const date = dateStr ?? getLocalDateString();
  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);

  const [user, dailyGoal, blocks, unfinishedTasks, googleEvents] = await Promise.all([
    UserModel.findOne({ _id: userId, deletedAt: null }).lean(),
    StudyGoalModel.findOne({ userId, periodType: 'daily', periodStart: date }).lean(),
    StudyBlockModel.find({ userId, date }).sort({ orderIndex: 1, startTime: 1 }),
    AcademicTaskModel.find({
      userId,
      deletedAt: null,
      status: { $in: ['pending', 'in_progress'] },
    })
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(50),
    CalendarEventModel.find({
      userId,
      startTime: { $lt: dayEnd },
      endTime: { $gt: dayStart },
    })
      .sort({ startTime: 1 })
      .lean(),
  ]);

  const scheduledTaskIds = new Set(
    blocks.map((b) => b.taskId?.toString()).filter((id): id is string => Boolean(id)),
  );

  const unscheduledTasks = unfinishedTasks
    .filter((t) => !scheduledTaskIds.has(t._id.toString()))
    .map((t) => ({
      id: t._id.toString(),
      subjectId: t.subjectId.toString(),
      topicId: t.topicId ? t.topicId.toString() : null,
      title: t.title,
      estimatedDurationMinutes: t.estimatedDurationMinutes,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      status: t.status,
    }));

  const targetMinutes =
    dailyGoal?.studyDurationTargetMinutes ??
    user?.preferences.dailyStudyGoalMinutes ??
    120;

  const activeBlocks = blocks.filter((b) => b.status !== 'skipped');
  const plannedMinutes = activeBlocks.reduce(
    (sum, b) => sum + b.estimatedMinutes,
    0,
  );
  const completedMinutes = activeBlocks
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + b.estimatedMinutes, 0);
  const completionPercent =
    plannedMinutes > 0 ? Math.round((completedMinutes / plannedMinutes) * 100) : 0;

  const conflicts: ConflictItem[] = detectIntervalConflicts(
    activeBlocks.map((b) => ({
      id: b._id.toString(),
      title: b.title,
      startTime: b.startTime,
      endTime: b.endTime,
    })),
  );

  return {
    date,
    dailyTargetMinutes: targetMinutes,
    plannedMinutes,
    completedMinutes,
    completionPercent,
    availableMinutes: Math.max(0, targetMinutes - plannedMinutes),
    blocks: blocks.map(toBlockDTO),
    unfinishedTasks: unscheduledTasks,
    googleEvents: googleEvents.map((e) => ({
      id: e._id.toString(),
      title: e.title,
      origin: e.origin,
      startTime: e.startTime.toISOString(),
      endTime: e.endTime.toISOString(),
    })),
    conflicts,
  };
}

export async function generateDailyPlan(userId: string, date: string) {
  const [user, dailyGoal, existingBlocks, candidateTasks] = await Promise.all([
    UserModel.findOne({ _id: userId, deletedAt: null }).lean(),
    StudyGoalModel.findOne({ userId, periodType: 'daily', periodStart: date }).lean(),
    StudyBlockModel.find({ userId, date, status: { $ne: 'skipped' } }).sort({
      startTime: 1,
    }),
    AcademicTaskModel.find({
      userId,
      deletedAt: null,
      status: { $in: ['pending', 'in_progress'] },
    }).limit(50),
  ]);

  if (!user) {
    throw new NotFoundError('User account not found');
  }

  const scheduledTaskIds = new Set(
    existingBlocks
      .map((b) => b.taskId?.toString())
      .filter((id): id is string => Boolean(id)),
  );

  const unscheduled = candidateTasks
    .filter((t) => !scheduledTaskIds.has(t._id.toString()))
    .map((t) => ({
      id: t._id.toString(),
      subjectId: t.subjectId.toString(),
      topicId: t.topicId ? t.topicId.toString() : null,
      title: t.title,
      estimatedDurationMinutes: t.estimatedDurationMinutes,
      priority: t.priority,
      dueDate: t.dueDate,
    }));

  const { proposedBlocks } = generateDeterministicDailySchedule({
    date,
    tasks: unscheduled,
    existingBlocks: existingBlocks.map((b) => ({
      id: b._id.toString(),
      title: b.title,
      startTime: b.startTime,
      endTime: b.endTime,
    })),
    dailyGoalMinutes:
      dailyGoal?.studyDurationTargetMinutes ??
      user.preferences.dailyStudyGoalMinutes,
    preferredWindow: user.preferences.preferredStudyWindow,
    breakMinutes: user.preferences.pomodoroBreakMinutes,
  });

  if (proposedBlocks.length > 0) {
    await StudyBlockModel.insertMany(
      proposedBlocks.map((draft) => ({
        userId,
        date,
        taskId: draft.taskId,
        subjectId: draft.subjectId,
        topicId: draft.topicId,
        title: draft.title,
        startTime: draft.startTime,
        endTime: draft.endTime,
        estimatedMinutes: draft.estimatedMinutes,
        orderIndex: draft.orderIndex,
        status: 'scheduled',
        source: 'deterministic_engine',
      })),
    );
  }

  return getDailyPlanner(userId, date);
}

export async function createStudyBlock(userId: string, input: CreateBlockInput) {
  const start = new Date(input.startTime);
  const end = new Date(input.endTime);
  if (end <= start) {
    throw new UnprocessableEntityError('endTime must be after startTime');
  }

  if (input.taskId) {
    const task = await AcademicTaskModel.findOne({
      _id: input.taskId,
      userId,
      deletedAt: null,
    }).lean();
    if (!task) throw new NotFoundError('Referenced task not found');
  }

  const count = await StudyBlockModel.countDocuments({ userId, date: input.date });
  const estimatedMinutes = Math.max(
    5,
    Math.round((end.getTime() - start.getTime()) / 60000),
  );

  const block = await StudyBlockModel.create({
    userId,
    date: input.date,
    taskId: input.taskId ?? null,
    subjectId: input.subjectId ?? null,
    topicId: input.topicId ?? null,
    title: input.title,
    startTime: start,
    endTime: end,
    estimatedMinutes,
    orderIndex: count,
    status: 'scheduled',
    source: 'manual',
  });

  const dto = toBlockDTO(block);
  await Promise.all([
    syncStudyBlockToGoogleCalendar(userId, dto),
    dispatchOrScheduleNotification({
      userId,
      type: 'study_reminder',
      title: `Study Block Planned: ${dto.title}`,
      body: `${dto.date} • ${dto.startTime.slice(11, 16)}–${dto.endTime.slice(11, 16)} (${dto.estimatedMinutes}m)`,
      dataRoute: '/(tabs)/plan',
      idempotencyKey: `block-created-${dto.id}`,
    }).catch(() => undefined),
  ]);
  return dto;
}

export async function updateStudyBlock(
  userId: string,
  id: string,
  input: UpdateBlockInput,
) {
  const block = await StudyBlockModel.findOne({ _id: id, userId });
  if (!block) {
    throw new NotFoundError('Study block not found');
  }

  const nextStart = input.startTime ? new Date(input.startTime) : block.startTime;
  const nextEnd = input.endTime ? new Date(input.endTime) : block.endTime;
  if (nextEnd <= nextStart) {
    throw new UnprocessableEntityError('endTime must be after startTime');
  }

  if (input.date !== undefined) block.date = input.date;
  if (input.title !== undefined) block.title = input.title;
  if (input.subjectId !== undefined) block.subjectId = input.subjectId as never;
  block.startTime = nextStart;
  block.endTime = nextEnd;
  block.estimatedMinutes = Math.max(
    5,
    Math.round((nextEnd.getTime() - nextStart.getTime()) / 60000),
  );
  if (input.orderIndex !== undefined) block.orderIndex = input.orderIndex;
  if (input.status !== undefined) block.status = input.status;

  await block.save();
  const dto = toBlockDTO(block);
  await syncStudyBlockToGoogleCalendar(userId, dto);
  return dto;
}

export async function deleteStudyBlock(userId: string, id: string): Promise<void> {
  const deleted = await StudyBlockModel.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new NotFoundError('Study block not found');
  }
  await removeStudyBlockFromGoogleCalendar(userId, id);
}

export async function getWeeklyPlanner(userId: string, weekStartStr?: string) {
  const weekStart = weekStartStr ?? getWeekStartString();
  const startDate = new Date(`${weekStart}T00:00:00.000Z`);
  const endDate = new Date(startDate.getTime() + 7 * 24 * 3600 * 1000);
  const weekDates = Array.from({ length: 7 }, (_, i) =>
    new Date(startDate.getTime() + i * 24 * 3600 * 1000).toISOString().slice(0, 10),
  );

  const [weeklyGoal, blocks, completedTasksCount, upcomingDeadlines, subjects] =
    await Promise.all([
      StudyGoalModel.findOne({
        userId,
        periodType: 'weekly',
        periodStart: weekStart,
      }).lean(),
      StudyBlockModel.find({
        userId,
        date: { $in: weekDates },
        status: { $ne: 'skipped' },
      }),
      AcademicTaskModel.countDocuments({
        userId,
        deletedAt: null,
        status: 'completed',
        completedAt: { $gte: startDate, $lt: endDate },
      }),
      AcademicTaskModel.find({
        userId,
        deletedAt: null,
        status: { $in: ['pending', 'in_progress'] },
        dueDate: { $ne: null },
      })
        .sort({ dueDate: 1 })
        .limit(5),
      SubjectModel.find({ userId, deletedAt: null }).lean(),
    ]);

  const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));
  const subjectMinutes = new Map<string, number>();
  const dayMinutes = new Map<string, number>(weekDates.map((d) => [d, 0]));

  for (const b of blocks) {
    dayMinutes.set(b.date, (dayMinutes.get(b.date) ?? 0) + b.estimatedMinutes);
    if (b.subjectId) {
      const sid = b.subjectId.toString();
      subjectMinutes.set(sid, (subjectMinutes.get(sid) ?? 0) + b.estimatedMinutes);
    }
  }

  return {
    weekStart,
    weeklyGoal: weeklyGoal
      ? {
          studyDurationTargetMinutes: weeklyGoal.studyDurationTargetMinutes,
          topicsToCompleteTarget: weeklyGoal.topicsToCompleteTarget,
          problemsToSolveTarget: weeklyGoal.problemsToSolveTarget,
        }
      : null,
    plannedSessionsCount: blocks.length,
    plannedTotalMinutes: blocks.reduce((s, b) => s + b.estimatedMinutes, 0),
    completedTasksCount,
    subjectDistribution: Array.from(subjectMinutes.entries()).map(([sid, mins]) => ({
      subjectId: sid,
      subjectName: subjectMap.get(sid)?.name ?? 'General',
      color: subjectMap.get(sid)?.color ?? '#4F46E5',
      plannedMinutes: mins,
    })),
    workloadDistribution: weekDates.map((date) => ({
      date,
      plannedMinutes: dayMinutes.get(date) ?? 0,
    })),
    upcomingDeadlines: upcomingDeadlines.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    })),
  };
}

const AiPlannedBlockSchema = z.object({
  blocks: z.array(
    z.object({
      title: z.string().min(1).max(160),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      startHour: z.number().min(6).max(22),
      durationMinutes: z.number().int().min(15).max(180),
      taskId: z.string().nullable().default(null),
      subjectId: z.string().nullable().default(null),
    }),
  ),
});

export async function generateAiDailyPlan(userId: string, date: string) {
  const [user, dailyGoal, existingBlocks, tasks, subjects, calendarEvents] =
    await Promise.all([
      UserModel.findOne({ _id: userId, deletedAt: null }).lean(),
      StudyGoalModel.findOne({ userId, periodType: 'daily', periodStart: date }).lean(),
      StudyBlockModel.find({ userId, date, status: { $ne: 'skipped' } }).lean(),
      AcademicTaskModel.find({
        userId,
        deletedAt: null,
        status: { $in: ['pending', 'in_progress'] },
      }).limit(30).lean(),
      SubjectModel.find({ userId, deletedAt: null }).lean(),
      CalendarEventModel.find({
        userId,
        startTime: { $lt: new Date(`${date}T23:59:59.999Z`) },
        endTime: { $gt: new Date(`${date}T00:00:00.000Z`) },
      }).lean(),
    ]);

  if (!user) throw new NotFoundError('User account not found');

  const validTaskIds = new Set(tasks.map((t) => t._id.toString()));
  const validSubjectIds = new Set(subjects.map((s) => s._id.toString()));
  const occupied = [
    ...existingBlocks.map((b) => ({ start: b.startTime, end: b.endTime })),
    ...calendarEvents.map((e) => ({ start: e.startTime, end: e.endTime })),
  ];

  const targetMinutes =
    dailyGoal?.studyDurationTargetMinutes ?? user.preferences.dailyStudyGoalMinutes;

  try {
    const raw = await getGeminiAdapter().generateStructured({
      systemInstruction:
        'You are StudyFlow AI Study Planner. Create non-overlapping study blocks for the requested date respecting busy intervals and task priorities. Return JSON: { blocks: [{ title, date, startHour (6-22), durationMinutes (15-180), taskId, subjectId }] }.',
      prompt: JSON.stringify({
        date,
        targetMinutes,
        preferredWindow: user.preferences.preferredStudyWindow,
        tasks: tasks.map((t) => ({
          id: t._id.toString(),
          subjectId: t.subjectId.toString(),
          title: t.title,
          priority: t.priority,
          estimatedMinutes: t.estimatedDurationMinutes,
          dueDate: t.dueDate?.toISOString() ?? null,
        })),
        subjects: subjects.map((s) => ({ id: s._id.toString(), name: s.name })),
        busyIntervals: occupied.map((o) => ({
          start: o.start.toISOString(),
          end: o.end.toISOString(),
        })),
      }),
      responseSchema: {
        type: 'object',
        properties: {
          blocks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                date: { type: 'string' },
                startHour: { type: 'number' },
                durationMinutes: { type: 'integer' },
                taskId: { type: 'string', nullable: true },
                subjectId: { type: 'string', nullable: true },
              },
              required: ['title', 'date', 'startHour', 'durationMinutes'],
            },
          },
        },
        required: ['blocks'],
      },
    });

    const parsed = AiPlannedBlockSchema.safeParse(JSON.parse(raw));
    if (parsed.success && parsed.data.blocks.length > 0) {
      let nextOrder = existingBlocks.length;
      const toInsert = [];

      for (const b of parsed.data.blocks) {
        if (b.date !== date) continue;
        const start = new Date(`${date}T00:00:00.000Z`);
        start.setUTCHours(Math.floor(b.startHour), Math.round((b.startHour % 1) * 60), 0, 0);
        const end = new Date(start.getTime() + b.durationMinutes * 60000);

        const overlaps = occupied.some(
          (o) => start < o.end && o.start < end,
        );
        if (overlaps) continue;

        occupied.push({ start, end });
        toInsert.push({
          userId,
          date,
          taskId: b.taskId && validTaskIds.has(b.taskId) ? b.taskId : null,
          subjectId: b.subjectId && validSubjectIds.has(b.subjectId) ? b.subjectId : null,
          topicId: null,
          title: b.title,
          startTime: start,
          endTime: end,
          estimatedMinutes: b.durationMinutes,
          orderIndex: nextOrder++,
          status: 'scheduled' as const,
          source: 'ai_engine' as const,
        });
      }

      if (toInsert.length > 0) {
        await StudyBlockModel.insertMany(toInsert);
        return getDailyPlanner(userId, date);
      }
    }
  } catch {
    // Graceful fallback to deterministic scheduler if Gemini is unavailable
  }

  return generateDailyPlan(userId, date);
}

export async function generateAiWeeklyPlan(userId: string, weekStartStr?: string) {
  const weekStart = weekStartStr ?? getWeekStartString();
  const startDate = new Date(`${weekStart}T00:00:00.000Z`);
  const weekDates = Array.from({ length: 7 }, (_, i) =>
    new Date(startDate.getTime() + i * 24 * 3600 * 1000).toISOString().slice(0, 10),
  );

  for (const d of weekDates) {
    await generateAiDailyPlan(userId, d);
  }

  return getWeeklyPlanner(userId, weekStart);
}
