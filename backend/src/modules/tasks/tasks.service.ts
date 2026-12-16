import { NotFoundError } from '../../shared/errors/AppError';
import {
  removeTaskFromGoogleCalendar,
  syncTaskToGoogleCalendar,
} from '../integrations/calendar.service';
import { dispatchOrScheduleNotification } from '../notifications/notifications.service';
import { SubjectModel } from '../subjects/subject.model';
import { TopicModel } from '../topics/topic.model';
import {
  AcademicTaskModel,
  IAcademicTask,
  TaskPriority,
  TaskStatus,
} from './task.model';
import {
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
} from './tasks.schemas';

export interface TaskDTO {
  id: string;
  subjectId: string;
  topicId: string | null;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  actualTimeSpentMinutes: number;
  priority: TaskPriority;
  dueDate: string | null;
  scheduledDate: string | null;
  status: TaskStatus;
  completedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

function toTaskDTO(task: IAcademicTask): TaskDTO {
  return {
    id: task._id.toString(),
    subjectId: task.subjectId.toString(),
    topicId: task.topicId ? task.topicId.toString() : null,
    title: task.title,
    description: task.description,
    estimatedDurationMinutes: task.estimatedDurationMinutes,
    actualTimeSpentMinutes: task.actualTimeSpentMinutes,
    priority: task.priority,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    scheduledDate: task.scheduledDate ? task.scheduledDate.toISOString() : null,
    status: task.status,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    notes: task.notes,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

async function assertReferencesOwned(
  userId: string,
  subjectId: string,
  topicId: string | null | undefined,
): Promise<void> {
  const subject = await SubjectModel.findOne({
    _id: subjectId,
    userId,
    deletedAt: null,
  }).lean();
  if (!subject) {
    throw new NotFoundError('Referenced subject not found');
  }

  if (topicId) {
    const topic = await TopicModel.findOne({
      _id: topicId,
      userId,
      subjectId,
      deletedAt: null,
    }).lean();
    if (!topic) {
      throw new NotFoundError('Referenced topic not found in this subject');
    }
  }
}

export async function listTasks(userId: string, query: ListTasksQuery) {
  const filter: Record<string, unknown> = { userId, deletedAt: null };
  if (query.subjectId) filter.subjectId = query.subjectId;
  if (query.topicId) filter.topicId = query.topicId;
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    AcademicTaskModel.find(filter)
      .sort({ [query.sortBy]: sortDir, createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    AcademicTaskModel.countDocuments(filter),
  ]);

  return {
    items: items.map(toTaskDTO),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      hasMore: skip + items.length < total,
    },
  };
}

export async function createTask(
  userId: string,
  input: CreateTaskInput,
): Promise<TaskDTO> {
  await assertReferencesOwned(userId, input.subjectId, input.topicId);

  const created = await AcademicTaskModel.create({
    userId,
    subjectId: input.subjectId,
    topicId: input.topicId ?? null,
    title: input.title,
    description: input.description,
    estimatedDurationMinutes: input.estimatedDurationMinutes,
    actualTimeSpentMinutes: input.actualTimeSpentMinutes,
    priority: input.priority,
    dueDate: input.dueDate ? new Date(input.dueDate) : null,
    scheduledDate: input.scheduledDate ? new Date(input.scheduledDate) : null,
    status: input.status,
    completedAt: input.status === 'completed' ? new Date() : null,
    notes: input.notes,
  });

  const dto = toTaskDTO(created);
  await Promise.all([
    syncTaskToGoogleCalendar(userId, dto),
    dispatchOrScheduleNotification({
      userId,
      type: 'deadline_reminder',
      title: `Task Added: ${dto.title}`,
      body: dto.dueDate
        ? `Due ${dto.dueDate.slice(0, 10)} • Est. ${dto.estimatedDurationMinutes}m`
        : `Estimated duration: ${dto.estimatedDurationMinutes}m`,
      dataRoute: '/(tabs)/study',
      idempotencyKey: `task-created-${dto.id}`,
    }).catch(() => undefined),
  ]);
  return dto;
}

export async function getTaskById(
  userId: string,
  id: string,
): Promise<TaskDTO> {
  const task = await AcademicTaskModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!task) {
    throw new NotFoundError('Task not found');
  }
  return toTaskDTO(task);
}

/**
 * Updates a task. Per StudyFlow product rules, completing a task NEVER
 * automatically marks its linked topic as mastered.
 */
export async function updateTask(
  userId: string,
  id: string,
  input: UpdateTaskInput,
): Promise<TaskDTO> {
  const task = await AcademicTaskModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  const nextSubjectId = input.subjectId ?? task.subjectId.toString();
  const nextTopicId =
    input.topicId !== undefined
      ? input.topicId
      : task.topicId
        ? task.topicId.toString()
        : null;

  if (input.subjectId !== undefined || input.topicId !== undefined) {
    await assertReferencesOwned(userId, nextSubjectId, nextTopicId);
  }

  if (input.subjectId !== undefined) {
    task.set('subjectId', input.subjectId);
  }
  if (input.topicId !== undefined) {
    task.set('topicId', input.topicId);
  }
  if (input.title !== undefined) task.title = input.title;
  if (input.description !== undefined) task.description = input.description;
  if (input.estimatedDurationMinutes !== undefined) {
    task.estimatedDurationMinutes = input.estimatedDurationMinutes;
  }
  if (input.actualTimeSpentMinutes !== undefined) {
    task.actualTimeSpentMinutes = input.actualTimeSpentMinutes;
  }
  if (input.priority !== undefined) task.priority = input.priority;
  if (input.dueDate !== undefined) {
    task.dueDate = input.dueDate ? new Date(input.dueDate) : null;
  }
  if (input.scheduledDate !== undefined) {
    task.scheduledDate = input.scheduledDate
      ? new Date(input.scheduledDate)
      : null;
  }
  if (input.status !== undefined) {
    task.status = input.status;
    task.completedAt = input.status === 'completed' ? new Date() : null;
  }
  if (input.notes !== undefined) task.notes = input.notes;

  await task.save();
  const dto = toTaskDTO(task);
  await syncTaskToGoogleCalendar(userId, dto);
  if (input.status === 'completed') {
    await dispatchOrScheduleNotification({
      userId,
      type: 'daily_goal_reminder',
      title: 'Task Completed',
      body: `"${dto.title}" has been marked completed.`,
      dataRoute: '/(tabs)/study',
      idempotencyKey: `task-completed-${dto.id}-${Date.now()}`,
    }).catch(() => undefined);
  }
  return dto;
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  const deleted = await AcademicTaskModel.findOneAndUpdate(
    { _id: id, userId, deletedAt: null },
    { $set: { deletedAt: new Date() } },
  );
  if (!deleted) {
    throw new NotFoundError('Task not found');
  }
  await removeTaskFromGoogleCalendar(userId, id);
}
