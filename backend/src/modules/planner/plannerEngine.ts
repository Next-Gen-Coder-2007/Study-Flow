import { StudyWindow } from '../auth/user.model';
import { TaskPriority } from '../tasks/task.model';

export interface SchedulableTask {
  id: string;
  subjectId: string;
  topicId: string | null;
  title: string;
  estimatedDurationMinutes: number;
  priority: TaskPriority;
  dueDate: Date | null;
}

export interface ExistingBlockInterval {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
}

export interface ConflictItem {
  blockAId: string;
  blockATitle: string;
  blockBId: string;
  blockBTitle: string;
  overlapMinutes: number;
}

export interface PlannedBlockDraft {
  taskId: string;
  subjectId: string;
  topicId: string | null;
  title: string;
  startTime: Date;
  endTime: Date;
  estimatedMinutes: number;
  orderIndex: number;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 400,
  high: 300,
  medium: 200,
  low: 100,
};

const WINDOW_START_HOUR: Record<StudyWindow, number> = {
  morning: 7,
  afternoon: 13,
  evening: 18,
  flexible: 9,
};

export function detectIntervalConflicts(
  blocks: ExistingBlockInterval[],
): ConflictItem[] {
  const sorted = [...blocks].sort(
    (a, b) => a.startTime.getTime() - b.startTime.getTime(),
  );
  const conflicts: ConflictItem[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]!;
      if (b.startTime.getTime() >= a.endTime.getTime()) break;

      const overlapMs =
        Math.min(a.endTime.getTime(), b.endTime.getTime()) -
        Math.max(a.startTime.getTime(), b.startTime.getTime());
      if (overlapMs > 0) {
        conflicts.push({
          blockAId: a.id,
          blockATitle: a.title,
          blockBId: b.id,
          blockBTitle: b.title,
          overlapMinutes: Math.round(overlapMs / 60000),
        });
      }
    }
  }

  return conflicts;
}

export function scoreTaskForPlanning(
  task: SchedulableTask,
  referenceDate: Date,
): number {
  let score = PRIORITY_WEIGHT[task.priority];

  if (task.dueDate) {
    const hoursUntilDue =
      (task.dueDate.getTime() - referenceDate.getTime()) / (1000 * 60 * 60);
    if (hoursUntilDue <= 0) {
      score += 500; // Overdue tasks surface first
    } else if (hoursUntilDue <= 24) {
      score += 350;
    } else if (hoursUntilDue <= 72) {
      score += 200;
    } else if (hoursUntilDue <= 168) {
      score += 100;
    }
  }

  return score;
}

/**
 * Deterministic scheduling engine:
 * Places highest-priority / soonest-due unscheduled tasks into non-overlapping
 * slots inside the user's preferred daily study window and daily goal budget.
 */
export function generateDeterministicDailySchedule(params: {
  date: string; // YYYY-MM-DD
  tasks: SchedulableTask[];
  existingBlocks: ExistingBlockInterval[];
  dailyGoalMinutes: number;
  preferredWindow: StudyWindow;
  breakMinutes: number;
}): {
  proposedBlocks: PlannedBlockDraft[];
  availableMinutesRemaining: number;
} {
  const {
    date,
    tasks,
    existingBlocks,
    dailyGoalMinutes,
    preferredWindow,
    breakMinutes,
  } = params;

  const baseDate = new Date(`${date}T00:00:00.000Z`);
  const windowStartHour = WINDOW_START_HOUR[preferredWindow];
  const dayStart = new Date(baseDate.getTime() + windowStartHour * 3600 * 1000);
  const dayEnd = new Date(baseDate.getTime() + 22 * 3600 * 1000);

  const alreadyScheduledMinutes = existingBlocks.reduce(
    (sum, b) =>
      sum + Math.max(0, Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000)),
    0,
  );

  let remainingBudget = Math.max(0, dailyGoalMinutes - alreadyScheduledMinutes);

  const rankedTasks = [...tasks].sort(
    (a, b) =>
      scoreTaskForPlanning(b, dayStart) - scoreTaskForPlanning(a, dayStart),
  );

  const occupied = [...existingBlocks].sort(
    (a, b) => a.startTime.getTime() - b.startTime.getTime(),
  );

  const proposedBlocks: PlannedBlockDraft[] = [];
  let cursor = new Date(dayStart.getTime());
  let nextOrder = existingBlocks.length;

  for (const task of rankedTasks) {
    if (remainingBudget < 5) break;
    const duration = Math.min(task.estimatedDurationMinutes, remainingBudget);
    if (duration < 5) continue;

    // Advance cursor past any overlapping occupied interval
    let placed = false;
    while (cursor.getTime() + duration * 60000 <= dayEnd.getTime()) {
      const candidateEnd = new Date(cursor.getTime() + duration * 60000);
      const conflict = occupied.find(
        (b) =>
          cursor.getTime() < b.endTime.getTime() &&
          b.startTime.getTime() < candidateEnd.getTime(),
      );

      if (!conflict) {
        proposedBlocks.push({
          taskId: task.id,
          subjectId: task.subjectId,
          topicId: task.topicId,
          title: task.title,
          startTime: new Date(cursor.getTime()),
          endTime: candidateEnd,
          estimatedMinutes: duration,
          orderIndex: nextOrder++,
        });
        occupied.push({
          id: `draft-${task.id}`,
          title: task.title,
          startTime: new Date(cursor.getTime()),
          endTime: candidateEnd,
        });
        occupied.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
        remainingBudget -= duration;
        cursor = new Date(candidateEnd.getTime() + breakMinutes * 60000);
        placed = true;
        break;
      }

      cursor = new Date(conflict.endTime.getTime() + breakMinutes * 60000);
    }

    if (!placed) {
      continue;
    }
  }

  return {
    proposedBlocks,
    availableMinutesRemaining: remainingBudget,
  };
}
