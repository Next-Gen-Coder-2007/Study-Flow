import { NotFoundError } from '../../shared/errors/AppError';
import { SubjectModel } from '../subjects/subject.model';
import { AcademicTaskModel } from '../tasks/task.model';
import {
  ITopic,
  TopicDifficulty,
  TopicModel,
  TopicStatus,
} from './topic.model';
import {
  AddRevisionInput,
  CreateTopicInput,
  ListTopicsQuery,
  UpdateTopicInput,
} from './topics.schemas';

export interface TopicDTO {
  id: string;
  subjectId: string;
  name: string;
  description: string;
  difficulty: TopicDifficulty;
  estimatedDurationMinutes: number;
  status: TopicStatus;
  masteryLevel: number;
  notes: string;
  revisionHistory: Array<{ revisedAt: string; summary: string }>;
  createdAt: string;
  updatedAt: string;
}

function toTopicDTO(topic: ITopic): TopicDTO {
  return {
    id: topic._id.toString(),
    subjectId: topic.subjectId.toString(),
    name: topic.name,
    description: topic.description,
    difficulty: topic.difficulty,
    estimatedDurationMinutes: topic.estimatedDurationMinutes,
    status: topic.status,
    masteryLevel: topic.masteryLevel,
    notes: topic.notes,
    revisionHistory: topic.revisionHistory.map((r) => ({
      revisedAt: r.revisedAt.toISOString(),
      summary: r.summary,
    })),
    createdAt: topic.createdAt.toISOString(),
    updatedAt: topic.updatedAt.toISOString(),
  };
}

export async function listTopics(userId: string, query: ListTopicsQuery) {
  const filter: Record<string, unknown> = { userId, deletedAt: null };
  if (query.subjectId) filter.subjectId = query.subjectId;
  if (query.status) filter.status = query.status;
  if (query.difficulty) filter.difficulty = query.difficulty;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const sortField = query.sortBy;
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    TopicModel.find(filter)
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(query.limit),
    TopicModel.countDocuments(filter),
  ]);

  return {
    items: items.map(toTopicDTO),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      hasMore: skip + items.length < total,
    },
  };
}

export async function createTopic(
  userId: string,
  input: CreateTopicInput,
): Promise<TopicDTO> {
  const subject = await SubjectModel.findOne({
    _id: input.subjectId,
    userId,
    deletedAt: null,
  }).lean();
  if (!subject) {
    throw new NotFoundError('Parent subject not found');
  }

  const created = await TopicModel.create({
    userId,
    subjectId: input.subjectId,
    name: input.name,
    description: input.description,
    difficulty: input.difficulty,
    estimatedDurationMinutes: input.estimatedDurationMinutes,
    status: input.status,
    masteryLevel: input.masteryLevel,
    notes: input.notes,
  });

  return toTopicDTO(created);
}

export async function getTopicById(
  userId: string,
  id: string,
): Promise<TopicDTO> {
  const topic = await TopicModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!topic) {
    throw new NotFoundError('Topic not found');
  }
  return toTopicDTO(topic);
}

export async function updateTopic(
  userId: string,
  id: string,
  input: UpdateTopicInput,
): Promise<TopicDTO> {
  const topic = await TopicModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!topic) {
    throw new NotFoundError('Topic not found');
  }

  if (input.name !== undefined) topic.name = input.name;
  if (input.description !== undefined) topic.description = input.description;
  if (input.difficulty !== undefined) topic.difficulty = input.difficulty;
  if (input.estimatedDurationMinutes !== undefined) {
    topic.estimatedDurationMinutes = input.estimatedDurationMinutes;
  }
  if (input.status !== undefined) topic.status = input.status;
  if (input.masteryLevel !== undefined) topic.masteryLevel = input.masteryLevel;
  if (input.notes !== undefined) topic.notes = input.notes;

  await topic.save();
  return toTopicDTO(topic);
}

export async function addTopicRevision(
  userId: string,
  id: string,
  input: AddRevisionInput,
): Promise<TopicDTO> {
  const topic = await TopicModel.findOne({
    _id: id,
    userId,
    deletedAt: null,
  });
  if (!topic) {
    throw new NotFoundError('Topic not found');
  }

  topic.revisionHistory.push({
    revisedAt: input.revisedAt ? new Date(input.revisedAt) : new Date(),
    summary: input.summary,
  });

  await topic.save();
  return toTopicDTO(topic);
}

export async function deleteTopic(userId: string, id: string): Promise<void> {
  const now = new Date();
  const deleted = await TopicModel.findOneAndUpdate(
    { _id: id, userId, deletedAt: null },
    { $set: { deletedAt: now } },
  );
  if (!deleted) {
    throw new NotFoundError('Topic not found');
  }

  await AcademicTaskModel.updateMany(
    { userId, topicId: deleted._id, deletedAt: null },
    { $set: { topicId: null } },
  );
}
