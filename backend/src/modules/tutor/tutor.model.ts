import mongoose, { Document, Model, Schema } from 'mongoose';

export type TutorMode =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'exam_prep'
  | 'interview_prep'
  | 'socratic';

export interface VerifiedCitation {
  noteId: string;
  noteTitle: string;
  pageNumber: number;
  snippet: string;
}

export interface ITutorConversation extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  title: string;
  mode: TutorMode;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITutorMessage extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  conversationId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  structured: {
    summary: string;
    steps: string[];
    commonMistakes: string[];
    followUpQuestions: string[];
    uncertain: boolean;
  } | null;
  citations: VerifiedCitation[];
  createdAt: Date;
  updatedAt: Date;
}

const TutorConversationSchema = new Schema<ITutorConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    mode: {
      type: String,
      enum: [
        'beginner',
        'intermediate',
        'advanced',
        'exam_prep',
        'interview_prep',
        'socratic',
      ],
      default: 'intermediate',
    },
    lastMessageAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    collection: 'tutor_conversations',
  },
);

TutorConversationSchema.index({ userId: 1, lastMessageAt: -1 });

const CitationSchema = new Schema<VerifiedCitation>(
  {
    noteId: { type: String, required: true },
    noteTitle: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    snippet: { type: String, required: true },
  },
  { _id: false },
);

const TutorMessageSchema = new Schema<ITutorMessage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'TutorConversation',
      required: true,
    },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 12000 },
    structured: {
      type: {
        summary: { type: String, default: '' },
        steps: { type: [String], default: [] },
        commonMistakes: { type: [String], default: [] },
        followUpQuestions: { type: [String], default: [] },
        uncertain: { type: Boolean, default: false },
      },
      default: null,
      _id: false,
    },
    citations: { type: [CitationSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'tutor_messages',
  },
);

TutorMessageSchema.index({ userId: 1, conversationId: 1, createdAt: 1 });

export const TutorConversationModel: Model<ITutorConversation> =
  mongoose.models.TutorConversation ??
  mongoose.model<ITutorConversation>(
    'TutorConversation',
    TutorConversationSchema,
  );

export const TutorMessageModel: Model<ITutorMessage> =
  mongoose.models.TutorMessage ??
  mongoose.model<ITutorMessage>('TutorMessage', TutorMessageSchema);
