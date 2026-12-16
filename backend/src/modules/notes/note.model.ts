import mongoose, { Document, Model, Schema } from 'mongoose';

export type NoteSourceType = 'pdf' | 'text';
export type NoteStatus = 'processing' | 'indexed' | 'failed';

export interface INote extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  title: string;
  sourceType: NoteSourceType;
  fileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number;
  status: NoteStatus;
  pageCount: number;
  chunkCount: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface INoteChunk extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  noteId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  noteTitle: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  embedding: number[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NoteSchema = new Schema<INote>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    sourceType: { type: String, enum: ['pdf', 'text'], required: true },
    fileName: { type: String, default: null, maxlength: 255 },
    mimeType: { type: String, default: null, maxlength: 120 },
    fileSizeBytes: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['processing', 'indexed', 'failed'],
      default: 'processing',
    },
    pageCount: { type: Number, default: 1, min: 1 },
    chunkCount: { type: Number, default: 0, min: 0 },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'notes',
  },
);

NoteSchema.index({ userId: 1, deletedAt: 1, updatedAt: -1 });
NoteSchema.index({ userId: 1, subjectId: 1, deletedAt: 1 });

const NoteChunkSchema = new Schema<INoteChunk>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    noteId: { type: Schema.Types.ObjectId, ref: 'Note', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    noteTitle: { type: String, required: true, maxlength: 160 },
    pageNumber: { type: Number, default: 1, min: 1 },
    chunkIndex: { type: Number, required: true, min: 0 },
    content: { type: String, required: true, maxlength: 4000 },
    embedding: { type: [Number], default: [] },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'note_chunks',
  },
);

NoteChunkSchema.index(
  { userId: 1, noteId: 1, chunkIndex: 1 },
  { unique: true },
);
NoteChunkSchema.index({ userId: 1, subjectId: 1, isDeleted: 1 });

export const NoteModel: Model<INote> =
  mongoose.models.Note ?? mongoose.model<INote>('Note', NoteSchema);

export const NoteChunkModel: Model<INoteChunk> =
  mongoose.models.NoteChunk ??
  mongoose.model<INoteChunk>('NoteChunk', NoteChunkSchema);
