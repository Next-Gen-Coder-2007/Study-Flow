import { NotFoundError, ValidationError } from '../../shared/errors/AppError';
import { getGeminiAdapter } from '../ai/geminiClient';
import { SubjectModel } from '../subjects/subject.model';
import { TopicModel } from '../topics/topic.model';
import { INote, NoteChunkModel, NoteModel } from './note.model';

export interface RetrievedChunk {
  noteId: string;
  noteTitle: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  score: number;
}

export function chunkText(
  text: string,
  chunkSize = 900,
  overlap = 150,
): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    const end = Math.min(cleaned.length, start + chunkSize);
    const slice = cleaned.slice(start, end).trim();
    if (slice.length > 0) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function keywordOverlapScore(query: string, content: string): number {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  if (words.length === 0) return 0;
  const lower = content.toLowerCase();
  let hits = 0;
  for (const w of words) {
    if (lower.includes(w)) hits += 1;
  }
  return hits / words.length;
}

function toNoteDTO(n: INote) {
  return {
    id: n._id.toString(),
    subjectId: n.subjectId ? n.subjectId.toString() : null,
    topicId: n.topicId ? n.topicId.toString() : null,
    title: n.title,
    sourceType: n.sourceType,
    fileName: n.fileName,
    fileSizeBytes: n.fileSizeBytes,
    status: n.status,
    pageCount: n.pageCount,
    chunkCount: n.chunkCount,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

async function assertOptionalAcademicRefs(
  userId: string,
  subjectId?: string | null,
  topicId?: string | null,
): Promise<void> {
  if (subjectId) {
    const subj = await SubjectModel.exists({
      _id: subjectId,
      userId,
      deletedAt: null,
    });
    if (!subj) throw new NotFoundError('Referenced subject not found');
  }
  if (topicId) {
    const topic = await TopicModel.exists({
      _id: topicId,
      userId,
      deletedAt: null,
    });
    if (!topic) throw new NotFoundError('Referenced topic not found');
  }
}

async function indexNoteChunks(params: {
  userId: string;
  note: INote;
  text: string;
}): Promise<INote> {
  const chunks = chunkText(params.text);
  const adapter = getGeminiAdapter();

  const docs = [];
  for (let i = 0; i < chunks.length; i++) {
    const content = chunks[i]!;
    let embedding: number[] = [];
    try {
      embedding = await adapter.embedText(content);
    } catch {
      embedding = [];
    }
    docs.push({
      userId: params.userId,
      noteId: params.note._id,
      subjectId: params.note.subjectId,
      topicId: params.note.topicId,
      noteTitle: params.note.title,
      pageNumber: 1,
      chunkIndex: i,
      content,
      embedding,
      isDeleted: false,
    });
  }

  if (docs.length > 0) {
    await NoteChunkModel.insertMany(docs);
  }

  params.note.chunkCount = docs.length;
  params.note.status = 'indexed';
  await params.note.save();
  return params.note;
}

export async function createTextNote(
  userId: string,
  input: {
    title: string;
    content: string;
    subjectId?: string | null;
    topicId?: string | null;
  },
) {
  await assertOptionalAcademicRefs(userId, input.subjectId, input.topicId);

  const note = await NoteModel.create({
    userId,
    subjectId: input.subjectId ?? null,
    topicId: input.topicId ?? null,
    title: input.title,
    sourceType: 'text',
    fileSizeBytes: Buffer.byteLength(input.content, 'utf8'),
    status: 'processing',
    pageCount: 1,
  });

  await indexNoteChunks({ userId, note, text: input.content });
  return toNoteDTO(note);
}

export async function uploadPdfNote(
  userId: string,
  input: {
    title: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    subjectId?: string | null;
    topicId?: string | null;
  },
) {
  await assertOptionalAcademicRefs(userId, input.subjectId, input.topicId);

  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: input.buffer });
  const parsed = await parser.getText();
  const extracted = (parsed.text ?? '').trim();
  if (!extracted) {
    throw new ValidationError('Uploaded PDF contains no extractable text');
  }

  const note = await NoteModel.create({
    userId,
    subjectId: input.subjectId ?? null,
    topicId: input.topicId ?? null,
    title: input.title,
    sourceType: 'pdf',
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSizeBytes: input.buffer.length,
    status: 'processing',
    pageCount: Math.max(1, parsed.total || 1),
  });

  await indexNoteChunks({ userId, note, text: extracted });
  return toNoteDTO(note);
}

export async function listNotes(userId: string, subjectId?: string) {
  const filter: Record<string, unknown> = { userId, deletedAt: null };
  if (subjectId) filter.subjectId = subjectId;
  const items = await NoteModel.find(filter).sort({ updatedAt: -1 }).limit(50);
  return items.map(toNoteDTO);
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  const deleted = await NoteModel.findOneAndUpdate(
    { _id: id, userId, deletedAt: null },
    { $set: { deletedAt: new Date() } },
  );
  if (!deleted) throw new NotFoundError('Note not found');

  await NoteChunkModel.updateMany(
    { userId, noteId: deleted._id },
    { $set: { isDeleted: true } },
  );
}

/**
 * Retrieves top-K relevant note chunks strictly pre-filtered by userId
 * (and optionally subjectId/topicId) to guarantee tenant isolation.
 */
export async function retrieveRelevantChunks(params: {
  userId: string;
  query: string;
  subjectId?: string | null;
  topicId?: string | null;
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const filter: Record<string, unknown> = {
    userId: params.userId,
    isDeleted: false,
  };
  if (params.subjectId) filter.subjectId = params.subjectId;
  if (params.topicId) filter.topicId = params.topicId;

  const candidates = await NoteChunkModel.find(filter).limit(100).lean();
  if (candidates.length === 0) return [];

  let queryEmbedding: number[] = [];
  try {
    queryEmbedding = await getGeminiAdapter().embedText(params.query);
  } catch {
    queryEmbedding = [];
  }

  const scored: RetrievedChunk[] = candidates.map((c) => {
    const vecScore =
      queryEmbedding.length > 0 && c.embedding.length === queryEmbedding.length
        ? cosineSimilarity(queryEmbedding, c.embedding)
        : 0;
    const kwScore = keywordOverlapScore(params.query, c.content);
    const score = queryEmbedding.length > 0 ? vecScore * 0.7 + kwScore * 0.3 : kwScore;

    return {
      noteId: c.noteId.toString(),
      noteTitle: c.noteTitle,
      pageNumber: c.pageNumber,
      chunkIndex: c.chunkIndex,
      content: c.content,
      score,
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, params.limit ?? 4);
}
