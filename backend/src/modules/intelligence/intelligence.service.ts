import { z } from 'zod';
import { NotFoundError } from '../../shared/errors/AppError';
import { getGeminiAdapter } from '../ai/geminiClient';
import { UserModel } from '../auth/user.model';
import { FlashcardReviewModel } from '../flashcards/flashcard.model';
import { getWeekStartString } from '../planner/planner.service';
import { StudyBlockModel } from '../planner/studyBlock.model';
import { QuizAttemptModel } from '../quizzes/quizAttempt.model';
import { StudySessionModel } from '../sessions/studySession.model';
import { SubjectModel } from '../subjects/subject.model';
import { AcademicTaskModel } from '../tasks/task.model';
import { TopicModel } from '../topics/topic.model';
import { getMasteryBand } from './masteryEngine';
import { WeeklyReportModel } from './weeklyReport.model';

const WeeklyInsightSchema = z.object({
  headline: z.string().min(1),
  insights: z.array(z.string()).default([]),
  nextWeekPriorities: z.array(z.string()).default([]),
});

export async function getLearningAnalytics(userId: string) {
  const [
    user,
    subjects,
    topics,
    sessions,
    blocks,
    attempts,
    completedTasks,
    flashcardReviews,
  ] = await Promise.all([
    UserModel.findOne({ _id: userId, deletedAt: null }).lean(),
    SubjectModel.find({ userId, deletedAt: null }).lean(),
    TopicModel.find({ userId, deletedAt: null }).lean(),
    StudySessionModel.find({ userId, status: 'completed' })
      .sort({ startedAt: 1 })
      .lean(),
    StudyBlockModel.find({ userId, status: { $ne: 'skipped' } }).lean(),
    QuizAttemptModel.find({ userId, status: 'submitted' })
      .sort({ submittedAt: 1 })
      .lean(),
    AcademicTaskModel.countDocuments({
      userId,
      deletedAt: null,
      status: 'completed',
    }),
    FlashcardReviewModel.countDocuments({ userId }),
  ]);

  const dailyGoalMinutes = user?.preferences.dailyStudyGoalMinutes ?? 120;

  // Compute study streaks & consistency from real completed sessions
  const dayMinutes = new Map<string, number>();
  for (const s of sessions) {
    const key = s.startedAt.toISOString().slice(0, 10);
    dayMinutes.set(key, (dayMinutes.get(key) ?? 0) + s.durationMinutes);
  }

  const sortedDays = Array.from(dayMinutes.keys()).sort();
  let longestStreakDays = 0;
  let running = 0;
  let prevDayMs: number | null = null;
  for (const d of sortedDays) {
    const ms = new Date(`${d}T00:00:00.000Z`).getTime();
    if (prevDayMs !== null && ms - prevDayMs === 24 * 3600 * 1000) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreakDays) longestStreakDays = running;
    prevDayMs = ms;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 24 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  let currentStreakDays = 0;
  if (dayMinutes.has(todayStr) || dayMinutes.has(yesterdayStr)) {
    let cursor = new Date(
      `${dayMinutes.has(todayStr) ? todayStr : yesterdayStr}T00:00:00.000Z`,
    );
    while (dayMinutes.has(cursor.toISOString().slice(0, 10))) {
      currentStreakDays += 1;
      cursor = new Date(cursor.getTime() - 24 * 3600 * 1000);
    }
  }

  const plannedMinutesTotal = blocks.reduce(
    (sum, b) => sum + b.estimatedMinutes,
    0,
  );
  const actualMinutesTotal = sessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0,
  );

  // Quiz improvement tracking
  const quizTrend = attempts.map((a) => ({
    attemptId: a._id.toString(),
    accuracyPercent: a.accuracyPercent,
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
  }));
  const firstAcc = quizTrend[0]?.accuracyPercent ?? 0;
  const latestAcc = quizTrend[quizTrend.length - 1]?.accuracyPercent ?? 0;
  const quizImprovementDelta =
    quizTrend.length >= 2 ? latestAcc - firstAcc : 0;

  // Subject-wise performance
  const subjectPerformance = subjects.map((subj) => {
    const sid = subj._id.toString();
    const subjTopics = topics.filter((t) => t.subjectId.toString() === sid);
    const avgMastery =
      subjTopics.length > 0
        ? Math.round(
            subjTopics.reduce((s, t) => s + t.masteryLevel, 0) /
              subjTopics.length,
          )
        : 0;
    const subjMinutes = sessions
      .filter((s) => s.subjectId?.toString() === sid)
      .reduce((s, sess) => s + sess.durationMinutes, 0);
    const subjAttempts = attempts.filter((a) => a.subjectId.toString() === sid);
    const avgQuiz =
      subjAttempts.length > 0
        ? Math.round(
            subjAttempts.reduce((s, a) => s + a.accuracyPercent, 0) /
              subjAttempts.length,
          )
        : null;

    return {
      subjectId: sid,
      subjectName: subj.name,
      color: subj.color,
      studyMinutes: subjMinutes,
      averageMastery: avgMastery,
      averageQuizAccuracy: avgQuiz,
      topicsCount: subjTopics.length,
    };
  });

  // Weak topics & mastery breakdown
  const weakTopics = topics
    .filter((t) => t.masteryLevel < 60 || t.status === 'needs_revision')
    .sort((a, b) => a.masteryLevel - b.masteryLevel)
    .slice(0, 5)
    .map((t) => ({
      topicId: t._id.toString(),
      name: t.name,
      masteryLevel: t.masteryLevel,
      band: getMasteryBand(t.masteryLevel),
      status: t.status,
    }));

  // Real activity-grounded recommendations
  const recommendations: string[] = [];
  if (weakTopics.length > 0) {
    recommendations.push(
      `Focus your next revision quiz on "${weakTopics[0]!.name}" (currently ${weakTopics[0]!.masteryLevel}% mastery).`,
    );
  }
  if (plannedMinutesTotal > 0 && actualMinutesTotal < plannedMinutesTotal * 0.6) {
    recommendations.push(
      'Your planned study blocks exceed completed focus minutes—try breaking sessions into smaller 20-minute blocks.',
    );
  }
  if (quizImprovementDelta > 0) {
    recommendations.push(
      `Your quiz accuracy improved by +${quizImprovementDelta}% across recent attempts—keep up the spaced repetition!`,
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Complete a focus session or quiz to unlock personalized study recommendations.',
    );
  }

  return {
    streaks: {
      currentStreakDays,
      longestStreakDays,
      dailyGoalMinutes,
    },
    plannedVsActual: {
      plannedMinutesTotal,
      actualMinutesTotal,
    },
    completedTasksTotal: completedTasks,
    flashcardReviewsTotal: flashcardReviews,
    quizTrend,
    quizImprovementDelta,
    subjectPerformance,
    weakTopics,
    studyConsistency: sortedDays.slice(-14).map((d) => ({
      date: d,
      minutesStudied: dayMinutes.get(d) ?? 0,
      goalMet: (dayMinutes.get(d) ?? 0) >= dailyGoalMinutes,
    })),
    recommendations,
  };
}

/**
 * Closed-loop recovery for poor quiz performance:
 * Creates a targeted revision task + follow-up study block for weak concepts.
 */
export async function createQuizRecoveryPlan(userId: string, attemptId: string) {
  const attempt = await QuizAttemptModel.findOne({ _id: attemptId, userId }).lean();
  if (!attempt) throw new NotFoundError('Quiz attempt not found');

  const missed = attempt.answers.filter((a) => !a.isCorrect);
  const weakConceptNames = Array.from(
    new Set(missed.map((m) => m.topicName).filter(Boolean)),
  );
  const firstTopicId = missed.find((m) => m.topicId)?.topicId ?? null;

  const task = await AcademicTaskModel.create({
    userId,
    subjectId: attempt.subjectId,
    topicId: firstTopicId,
    title: `Revise weak concepts: ${weakConceptNames.join(', ') || 'Quiz Mistakes'}`,
    description: `Follow-up revision generated from quiz attempt (${attempt.accuracyPercent}% accuracy).`,
    estimatedDurationMinutes: 25,
    priority: 'high',
    status: 'pending',
    notes: missed.map((m) => `• ${m.feedback}`).join('\n').slice(0, 1000),
  });

  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  const dateStr = tomorrow.toISOString().slice(0, 10);
  const start = new Date(`${dateStr}T10:00:00.000Z`);
  const end = new Date(start.getTime() + 25 * 60000);

  const block = await StudyBlockModel.create({
    userId,
    date: dateStr,
    taskId: task._id,
    subjectId: attempt.subjectId,
    topicId: firstTopicId,
    title: `Follow-up Revision: ${weakConceptNames[0] ?? 'Quiz Review'}`,
    startTime: start,
    endTime: end,
    estimatedMinutes: 25,
    orderIndex: 0,
    status: 'scheduled',
    source: 'deterministic_engine',
  });

  return {
    weakConcepts: weakConceptNames,
    revisionTaskId: task._id.toString(),
    scheduledBlockId: block._id.toString(),
    scheduledDate: dateStr,
    message: 'Created a targeted 25-minute revision task and scheduled a follow-up session.',
  };
}

/**
 * Missed study session detection & supportive non-guilt comeback proposal.
 */
export async function listMissedSessions(userId: string) {
  const now = new Date();
  const missed = await StudyBlockModel.find({
    userId,
    status: 'scheduled',
    endTime: { $lt: now },
  })
    .sort({ endTime: -1 })
    .limit(10)
    .lean();

  return missed.map((b) => ({
    blockId: b._id.toString(),
    title: b.title,
    date: b.date,
    originalMinutes: b.estimatedMinutes,
    comebackSuggestion: {
      title: `Quick Comeback: ${b.title}`,
      suggestedMinutes: Math.min(20, Math.max(10, Math.round(b.estimatedMinutes / 2))),
      supportiveMessage:
        'Schedules shift—let’s pick up with a lighter, focused comeback session when you are ready.',
    },
  }));
}

export async function scheduleComebackSession(
  userId: string,
  blockId: string,
  targetDate?: string,
) {
  const block = await StudyBlockModel.findOne({ _id: blockId, userId });
  if (!block) throw new NotFoundError('Study block not found');

  const dateStr =
    targetDate ??
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const comebackMinutes = Math.min(
    20,
    Math.max(10, Math.round(block.estimatedMinutes / 2)),
  );
  const start = new Date(`${dateStr}T09:00:00.000Z`);
  const end = new Date(start.getTime() + comebackMinutes * 60000);

  block.status = 'skipped';
  await block.save();

  const comebackBlock = await StudyBlockModel.create({
    userId,
    date: dateStr,
    taskId: block.taskId,
    subjectId: block.subjectId,
    topicId: block.topicId,
    title: `Quick Comeback: ${block.title}`,
    startTime: start,
    endTime: end,
    estimatedMinutes: comebackMinutes,
    orderIndex: 0,
    status: 'scheduled',
    source: 'deterministic_engine',
  });

  return {
    comebackBlockId: comebackBlock._id.toString(),
    date: dateStr,
    estimatedMinutes: comebackMinutes,
  };
}

export async function generateWeeklyReport(userId: string, weekStartStr?: string) {
  const weekStart = weekStartStr ?? getWeekStartString();
  const start = new Date(`${weekStart}T00:00:00.000Z`);
  const end = new Date(start.getTime() + 7 * 24 * 3600 * 1000);

  const [sessions, completedTasks, attempts, subjects, topics] = await Promise.all([
    StudySessionModel.find({
      userId,
      status: 'completed',
      startedAt: { $gte: start, $lt: end },
    }).lean(),
    AcademicTaskModel.countDocuments({
      userId,
      deletedAt: null,
      status: 'completed',
      completedAt: { $gte: start, $lt: end },
    }),
    QuizAttemptModel.find({
      userId,
      status: 'submitted',
      submittedAt: { $gte: start, $lt: end },
    })
      .sort({ submittedAt: 1 })
      .lean(),
    SubjectModel.find({ userId, deletedAt: null }).lean(),
    TopicModel.find({ userId, deletedAt: null }).lean(),
  ]);

  const studyMinutes = sessions.reduce((s, sess) => s + sess.durationMinutes, 0);
  const subjectIdsUsed = new Set(
    sessions.map((s) => s.subjectId?.toString()).filter(Boolean),
  );
  const subjectsCovered = subjects
    .filter((s) => subjectIdsUsed.has(s._id.toString()))
    .map((s) => s.name);

  const averageQuizAccuracy =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((s, a) => s + a.accuracyPercent, 0) / attempts.length,
        )
      : 0;

  const strongTopics = topics
    .filter((t) => t.masteryLevel >= 75)
    .slice(0, 5)
    .map((t) => t.name);
  const weakTopics = topics
    .filter((t) => t.masteryLevel < 60)
    .slice(0, 5)
    .map((t) => t.name);

  const improvementTrend =
    attempts.length >= 2
      ? `${attempts[attempts.length - 1]!.accuracyPercent - attempts[0]!.accuracyPercent >= 0 ? '+' : ''}${attempts[attempts.length - 1]!.accuracyPercent - attempts[0]!.accuracyPercent}% across ${attempts.length} quizzes`
      : `${attempts.length} quiz attempt(s) this week`;

  let headline = `Studied ${studyMinutes}m and completed ${completedTasks} tasks this week.`;
  let insights: string[] = [];
  let nextWeekPriorities: string[] = [];

  try {
    const raw = await getGeminiAdapter().generateStructured({
      systemInstruction:
        'Summarize the student weekly academic metrics concisely and constructively. Never invent numbers not present in the JSON. Return JSON: { headline, insights[], nextWeekPriorities[] }.',
      prompt: JSON.stringify({
        weekStart,
        studyMinutes,
        completedTasks,
        subjectsCovered,
        averageQuizAccuracy,
        strongTopics,
        weakTopics,
        improvementTrend,
      }),
      temperature: 0.3,
    });
    const parsed = WeeklyInsightSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      headline = parsed.data.headline;
      insights = parsed.data.insights;
      nextWeekPriorities = parsed.data.nextWeekPriorities;
    }
  } catch {
    insights = [
      `Total focus time: ${studyMinutes} minutes across ${subjectsCovered.length} subject(s).`,
      `Average quiz accuracy: ${averageQuizAccuracy}%.`,
    ];
    nextWeekPriorities =
      weakTopics.length > 0
        ? [`Prioritize revising: ${weakTopics.join(', ')}`]
        : ['Maintain daily study consistency and spaced repetition reviews.'];
  }

  const report = await WeeklyReportModel.findOneAndUpdate(
    { userId, weekStartDate: weekStart },
    {
      $set: {
        studyMinutes,
        completedTasksCount: completedTasks,
        subjectsCovered,
        averageQuizAccuracy,
        strongTopics,
        weakTopics,
        improvementTrend,
        headline,
        insights,
        nextWeekPriorities,
      },
    },
    { upsert: true, new: true },
  );

  return {
    id: report._id.toString(),
    weekStartDate: report.weekStartDate,
    studyMinutes: report.studyMinutes,
    completedTasksCount: report.completedTasksCount,
    subjectsCovered: report.subjectsCovered,
    averageQuizAccuracy: report.averageQuizAccuracy,
    strongTopics: report.strongTopics,
    weakTopics: report.weakTopics,
    improvementTrend: report.improvementTrend,
    headline: report.headline,
    insights: report.insights,
    nextWeekPriorities: report.nextWeekPriorities,
    createdAt: report.createdAt.toISOString(),
  };
}

export async function listWeeklyReports(userId: string) {
  const reports = await WeeklyReportModel.find({ userId })
    .sort({ weekStartDate: -1 })
    .limit(12);
  return reports.map((r) => ({
    id: r._id.toString(),
    weekStartDate: r.weekStartDate,
    studyMinutes: r.studyMinutes,
    completedTasksCount: r.completedTasksCount,
    subjectsCovered: r.subjectsCovered,
    averageQuizAccuracy: r.averageQuizAccuracy,
    strongTopics: r.strongTopics,
    weakTopics: r.weakTopics,
    improvementTrend: r.improvementTrend,
    headline: r.headline,
    insights: r.insights,
    nextWeekPriorities: r.nextWeekPriorities,
    createdAt: r.createdAt.toISOString(),
  }));
}
