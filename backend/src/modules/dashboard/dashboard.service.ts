import { NotFoundError } from '../../shared/errors/AppError';
import { UserModel } from '../auth/user.model';
import { StudyGoalModel } from '../goals/goal.model';
import {
  getLocalDateString,
  getWeekStartString,
} from '../planner/planner.service';
import { StudyBlockModel } from '../planner/studyBlock.model';
import { StudySessionModel } from '../sessions/studySession.model';
import { listSubjects } from '../subjects/subjects.service';
import { AcademicTaskModel } from '../tasks/task.model';

export async function getDashboardSummary(userId: string, dateStr?: string) {
  const date = dateStr ?? getLocalDateString();
  const refDate = new Date(`${date}T00:00:00.000Z`);
  const nextDate = new Date(refDate.getTime() + 24 * 3600 * 1000);
  const weekStart = getWeekStartString(refDate);
  const weekStartDate = new Date(`${weekStart}T00:00:00.000Z`);
  const weekEndDate = new Date(weekStartDate.getTime() + 7 * 24 * 3600 * 1000);

  const [
    user,
    dailyGoal,
    weeklyGoal,
    todayBlocks,
    completedTasksToday,
    totalTasksPending,
    upcomingDeadlines,
    activeSession,
    weekSessions,
    subjectsResult,
  ] = await Promise.all([
    UserModel.findOne({ _id: userId, deletedAt: null }).lean(),
    StudyGoalModel.findOne({ userId, periodType: 'daily', periodStart: date }).lean(),
    StudyGoalModel.findOne({
      userId,
      periodType: 'weekly',
      periodStart: weekStart,
    }).lean(),
    StudyBlockModel.find({ userId, date, status: { $ne: 'skipped' } }).sort({
      orderIndex: 1,
      startTime: 1,
    }),
    AcademicTaskModel.countDocuments({
      userId,
      deletedAt: null,
      status: 'completed',
      completedAt: { $gte: refDate, $lt: nextDate },
    }),
    AcademicTaskModel.countDocuments({
      userId,
      deletedAt: null,
      status: { $in: ['pending', 'in_progress'] },
    }),
    AcademicTaskModel.find({
      userId,
      deletedAt: null,
      status: { $in: ['pending', 'in_progress'] },
      dueDate: { $ne: null },
    })
      .sort({ dueDate: 1 })
      .limit(5),
    StudySessionModel.findOne({
      userId,
      status: { $in: ['active', 'paused'] },
    })
      .sort({ startedAt: -1 })
      .lean(),
    StudySessionModel.find({
      userId,
      status: 'completed',
      startedAt: { $gte: weekStartDate, $lt: weekEndDate },
    }).lean(),
    listSubjects(userId, {
      page: 1,
      limit: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    }),
  ]);

  if (!user) {
    throw new NotFoundError('User account not found');
  }

  const dailyGoalMinutes =
    dailyGoal?.studyDurationTargetMinutes ?? user.preferences.dailyStudyGoalMinutes;
  const dailyTaskTarget = dailyGoal?.taskCompletionTarget ?? 3;

  const dayMinutesMap = new Map<string, number>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStartDate.getTime() + i * 24 * 3600 * 1000)
      .toISOString()
      .slice(0, 10);
    dayMinutesMap.set(d, 0);
  }

  for (const s of weekSessions) {
    const key = s.startedAt.toISOString().slice(0, 10);
    dayMinutesMap.set(key, (dayMinutesMap.get(key) ?? 0) + s.durationMinutes);
  }

  const todayStudyMinutes = dayMinutesMap.get(date) ?? 0;
  const weeklyStudyMinutes = Array.from(dayMinutesMap.values()).reduce(
    (sum, m) => sum + m,
    0,
  );
  const weeklyTargetMinutes = weeklyGoal?.studyDurationTargetMinutes ?? dailyGoalMinutes * 5;

  const todayProgressPercent =
    dailyGoalMinutes > 0
      ? Math.min(100, Math.round((todayStudyMinutes / dailyGoalMinutes) * 100))
      : 0;

  const weeklyProgressPercent =
    weeklyTargetMinutes > 0
      ? Math.min(100, Math.round((weeklyStudyMinutes / weeklyTargetMinutes) * 100))
      : 0;

  const plannedTasksCount = todayBlocks.length;
  const completedBlocksCount = todayBlocks.filter(
    (b) => b.status === 'completed',
  ).length;

  let nextRecommendedAction: {
    type: 'resume_session' | 'start_block' | 'complete_task' | 'create_subject';
    title: string;
    subtitle: string;
    targetRoute: string;
  };

  if (activeSession) {
    nextRecommendedAction = {
      type: 'resume_session',
      title: 'Resume active study session',
      subtitle: `${activeSession.mode.toUpperCase()} timer in progress`,
      targetRoute: '/(tabs)/focus',
    };
  } else if (todayBlocks.some((b) => b.status === 'scheduled')) {
    const nextBlock = todayBlocks.find((b) => b.status === 'scheduled')!;
    nextRecommendedAction = {
      type: 'start_block',
      title: `Start: ${nextBlock.title}`,
      subtitle: `${nextBlock.estimatedMinutes}m planned block`,
      targetRoute: '/(tabs)/plan',
    };
  } else if (upcomingDeadlines[0]) {
    nextRecommendedAction = {
      type: 'complete_task',
      title: `Prioritize: ${upcomingDeadlines[0].title}`,
      subtitle: `Priority: ${upcomingDeadlines[0].priority}`,
      targetRoute: `/tasks/${upcomingDeadlines[0]._id.toString()}`,
    };
  } else if (subjectsResult.items.length === 0) {
    nextRecommendedAction = {
      type: 'create_subject',
      title: 'Add your first subject',
      subtitle: 'Organize topics, tasks, and study plans',
      targetRoute: '/(tabs)/study',
    };
  } else {
    nextRecommendedAction = {
      type: 'start_block',
      title: 'Generate today’s study plan',
      subtitle: 'Auto-schedule pending tasks into your study window',
      targetRoute: '/(tabs)/plan',
    };
  }

  return {
    date,
    userName: user.name,
    todayStudyDurationMinutes: todayStudyMinutes,
    todayProgressPercent,
    plannedVsCompletedTasks: {
      plannedBlocks: plannedTasksCount,
      completedBlocks: completedBlocksCount,
      completedTasksToday,
      pendingTasksTotal: totalTasksPending,
    },
    activeTimer: activeSession
      ? {
          id: activeSession._id.toString(),
          mode: activeSession.mode,
          status: activeSession.status,
          startedAt: activeSession.startedAt.toISOString(),
          durationMinutes: activeSession.durationMinutes,
        }
      : null,
    dailyGoalProgress: {
      targetMinutes: dailyGoalMinutes,
      completedMinutes: todayStudyMinutes,
      targetTasks: dailyTaskTarget,
      completedTasks: completedTasksToday,
    },
    weeklyProgress: {
      weekStart,
      targetMinutes: weeklyTargetMinutes,
      completedMinutes: weeklyStudyMinutes,
      progressPercent: weeklyProgressPercent,
    },
    subjectProgress: subjectsResult.items.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      totalTopics: s.totalTopics,
      progress: s.progress,
    })),
    upcomingDeadlines: upcomingDeadlines.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    })),
    nextRecommendedAction,
    weeklyConsistency: Array.from(dayMinutesMap.entries()).map(([d, mins]) => ({
      date: d,
      minutesStudied: mins,
      goalMet: mins >= dailyGoalMinutes,
    })),
  };
}
