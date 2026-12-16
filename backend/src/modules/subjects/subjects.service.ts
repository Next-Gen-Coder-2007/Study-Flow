import mongoose from 'mongoose';
import { NotFoundError } from '../../shared/errors/AppError';
import { AcademicTaskModel } from '../tasks/task.model';
import { TopicModel } from '../topics/topic.model';
import { ISubject, SubjectModel, SubjectPriority } from './subject.model';
import {
  CreateSubjectInput,
  ListSubjectsQuery,
  UpdateSubjectInput,
} from './subjects.schemas';

export interface SubjectDTO {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  category: string;
  targetCompletionDate: string | null;
  priority: SubjectPriority;
  isArchived: boolean;
  totalTopics: number;
  masteredTopics: number;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

function toSubjectDTO(
  subject: ISubject,
  stats: { totalTopics: number; masteredTopics: number },
): SubjectDTO {
  const progress =
    stats.totalTopics > 0
      ? Math.round((stats.masteredTopics / stats.totalTopics) * 100)
      : 0;
  return {
    id: subject._id.toString(),
    name: subject.name,
    description: subject.description,
    color: subject.color,
    icon: subject.icon,
    category: subject.category,
    targetCompletionDate: subject.targetCompletionDate
      ? subject.targetCompletionDate.toISOString()
      : null,
    priority: subject.priority,
    isArchived: subject.isArchived,
    totalTopics: stats.totalTopics,
    masteredTopics: stats.masteredTopics,
    progress,
    createdAt: subject.createdAt.toISOString(),
    updatedAt: subject.updatedAt.toISOString(),
  };
}

async function getTopicStatsMap(
  userId: string,
  subjectIds: mongoose.Types.ObjectId[],
): Promise<Map<string, { totalTopics: number; masteredTopics: number }>> {
  const map = new Map<string, { totalTopics: number; masteredTopics: number }>();
  if (subjectIds.length === 0) return map;

  const rows = await TopicModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    totalTopics: number;
    masteredTopics: number;
  }>([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        subjectId: { $in: subjectIds },
        deletedAt: null,
      },
    },
    {
      $group: {
        _id: '$subjectId',
        totalTopics: { $sum: 1 },
        masteredTopics: {
          $sum: { $cond: [{ $eq: ['$status', 'mastered'] }, 1, 0] },
        },
      },
    },
  ]);

  for (const row of rows) {
    map.set(row._id.toString(), {
      totalTopics: row.totalTopics,
      masteredTopics: row.masteredTopics,
    });
  }
  return map;
}

export async function listSubjects(
  userId: string,
  query: ListSubjectsQuery,
) {
  const filter: Record<string, unknown> = { userId, deletedAt: null };
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const sortMap: Record<string, Record<string, 1 | -1>> = {
    name: { name: sortDir },
    priority: { priority: sortDir, createdAt: -1 },
    targetCompletionDate: { targetCompletionDate: sortDir, createdAt: -1 },
    createdAt: { createdAt: sortDir },
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    SubjectModel.find(filter)
      .sort(sortMap[query.sortBy] ?? { createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    SubjectModel.countDocuments(filter),
  ]);

  const statsMap = await getTopicStatsMap(
    userId,
    items.map((s) => s._id),
  );

  return {
    items: items.map((s) =>
      toSubjectDTO(
        s,
        statsMap.get(s._id.toString()) ?? { totalTopics: 0, masteredTopics: 0 },
      ),
    ),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      hasMore: skip + items.length < total,
    },
  };
}

export async function createSubject(
  userId: string,
  input: CreateSubjectInput,
): Promise<SubjectDTO> {
  const created = await SubjectModel.create({
    userId,
    name: input.name,
    description: input.description,
    color: input.color,
    icon: input.icon,
    category: input.category,
    targetCompletionDate: input.targetCompletionDate
      ? new Date(input.targetCompletionDate)
      : null,
    priority: input.priority,
  });

  return toSubjectDTO(created, { totalTopics: 0, masteredTopics: 0 });
}

export async function getSubjectById(
  userId: string,
  id: string,
): Promise<SubjectDTO> {
  const subject = await SubjectModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!subject) {
    throw new NotFoundError('Subject not found');
  }
  const statsMap = await getTopicStatsMap(userId, [subject._id]);
  return toSubjectDTO(
    subject,
    statsMap.get(subject._id.toString()) ?? {
      totalTopics: 0,
      masteredTopics: 0,
    },
  );
}

export async function updateSubject(
  userId: string,
  id: string,
  input: UpdateSubjectInput,
): Promise<SubjectDTO> {
  const subject = await SubjectModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!subject) {
    throw new NotFoundError('Subject not found');
  }

  if (input.name !== undefined) subject.name = input.name;
  if (input.description !== undefined) subject.description = input.description;
  if (input.color !== undefined) subject.color = input.color;
  if (input.icon !== undefined) subject.icon = input.icon;
  if (input.category !== undefined) subject.category = input.category;
  if (input.targetCompletionDate !== undefined) {
    subject.targetCompletionDate = input.targetCompletionDate
      ? new Date(input.targetCompletionDate)
      : null;
  }
  if (input.priority !== undefined) subject.priority = input.priority;
  if (input.isArchived !== undefined) subject.isArchived = input.isArchived;

  await subject.save();
  const statsMap = await getTopicStatsMap(userId, [subject._id]);
  return toSubjectDTO(
    subject,
    statsMap.get(subject._id.toString()) ?? {
      totalTopics: 0,
      masteredTopics: 0,
    },
  );
}

export async function deleteSubject(userId: string, id: string): Promise<void> {
  const now = new Date();
  const deleted = await SubjectModel.findOneAndUpdate(
    { _id: id, userId, deletedAt: null },
    { $set: { deletedAt: now } },
  );
  if (!deleted) {
    throw new NotFoundError('Subject not found');
  }

  await Promise.all([
    TopicModel.updateMany(
      { userId, subjectId: deleted._id, deletedAt: null },
      { $set: { deletedAt: now } },
    ),
    AcademicTaskModel.updateMany(
      { userId, subjectId: deleted._id, deletedAt: null },
      { $set: { deletedAt: now } },
    ),
  ]);
}
