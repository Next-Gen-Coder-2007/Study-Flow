import { NotFoundError } from '../../shared/errors/AppError';
import { SubjectModel } from '../subjects/subject.model';
import { TopicModel } from '../topics/topic.model';
import { GoalPeriodType, IStudyGoal, StudyGoalModel } from './goal.model';
import { ListGoalsQuery, UpsertGoalInput } from './goals.schemas';

export interface StudyGoalDTO {
  id: string;
  periodType: GoalPeriodType;
  periodStart: string;
  studyDurationTargetMinutes: number;
  taskCompletionTarget: number;
  selectedTopicIds: string[];
  personalObjectives: string[];
  topicsToCompleteTarget: number;
  problemsToSolveTarget: number;
  subjectObjectives: Array<{
    subjectId: string;
    objective: string;
    targetMinutes: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

function toGoalDTO(goal: IStudyGoal): StudyGoalDTO {
  return {
    id: goal._id.toString(),
    periodType: goal.periodType,
    periodStart: goal.periodStart,
    studyDurationTargetMinutes: goal.studyDurationTargetMinutes,
    taskCompletionTarget: goal.taskCompletionTarget,
    selectedTopicIds: goal.selectedTopicIds.map((id) => id.toString()),
    personalObjectives: goal.personalObjectives,
    topicsToCompleteTarget: goal.topicsToCompleteTarget,
    problemsToSolveTarget: goal.problemsToSolveTarget,
    subjectObjectives: goal.subjectObjectives.map((so) => ({
      subjectId: so.subjectId.toString(),
      objective: so.objective,
      targetMinutes: so.targetMinutes,
    })),
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
  };
}

export async function listGoals(userId: string, query: ListGoalsQuery) {
  const filter: Record<string, unknown> = { userId };
  if (query.periodType) filter.periodType = query.periodType;
  if (query.periodStart) filter.periodStart = query.periodStart;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    StudyGoalModel.find(filter)
      .sort({ periodStart: -1 })
      .skip(skip)
      .limit(query.limit),
    StudyGoalModel.countDocuments(filter),
  ]);

  return {
    items: items.map(toGoalDTO),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      hasMore: skip + items.length < total,
    },
  };
}

export async function upsertGoal(
  userId: string,
  input: UpsertGoalInput,
): Promise<StudyGoalDTO> {
  if (input.selectedTopicIds.length > 0) {
    const count = await TopicModel.countDocuments({
      _id: { $in: input.selectedTopicIds },
      userId,
      deletedAt: null,
    });
    if (count !== new Set(input.selectedTopicIds).size) {
      throw new NotFoundError('One or more selected topics were not found');
    }
  }

  if (input.subjectObjectives.length > 0) {
    const subjectIds = [...new Set(input.subjectObjectives.map((s) => s.subjectId))];
    const count = await SubjectModel.countDocuments({
      _id: { $in: subjectIds },
      userId,
      deletedAt: null,
    });
    if (count !== subjectIds.length) {
      throw new NotFoundError('One or more referenced subjects were not found');
    }
  }

  const goal = await StudyGoalModel.findOneAndUpdate(
    {
      userId,
      periodType: input.periodType,
      periodStart: input.periodStart,
    },
    {
      $set: {
        studyDurationTargetMinutes: input.studyDurationTargetMinutes,
        taskCompletionTarget: input.taskCompletionTarget,
        selectedTopicIds: input.selectedTopicIds,
        personalObjectives: input.personalObjectives,
        topicsToCompleteTarget: input.topicsToCompleteTarget,
        problemsToSolveTarget: input.problemsToSolveTarget,
        subjectObjectives: input.subjectObjectives,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return toGoalDTO(goal);
}

export async function deleteGoal(userId: string, id: string): Promise<void> {
  const deleted = await StudyGoalModel.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new NotFoundError('Goal not found');
  }
}
