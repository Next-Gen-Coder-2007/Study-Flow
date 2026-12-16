import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IFormula extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  title: string;
  expression: string;
  variables: string;
  notes: string;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const FormulaSchema = new Schema<IFormula>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    expression: { type: String, required: true, trim: true, maxlength: 500 },
    variables: { type: String, default: '', maxlength: 500 },
    notes: { type: String, default: '', maxlength: 1000 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'formulas' },
);

FormulaSchema.index({ userId: 1, subjectId: 1, deletedAt: 1 });

export const FormulaModel: Model<IFormula> =
  mongoose.models.Formula ?? mongoose.model<IFormula>('Formula', FormulaSchema);
