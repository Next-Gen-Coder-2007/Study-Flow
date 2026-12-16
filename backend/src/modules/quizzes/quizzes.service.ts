import {
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../shared/errors/AppError';
import { getGeminiAdapter } from '../ai/geminiClient';
import { computeMultiSignalMastery } from '../intelligence/masteryEngine';
import { SubjectModel } from '../subjects/subject.model';
import { TopicModel } from '../topics/topic.model';
import { evaluateCodeInSandbox } from './evaluators/codeSandbox';
import { evaluateNumericalAnswer } from './evaluators/numericalEvaluator';
import { evaluateTheoryAnswer } from './evaluators/theoryEvaluator';
import {
  IQuiz,
  QuestionType,
  QuizDifficulty,
  QuizMode,
  QuizModel,
  QuizQuestion,
} from './quiz.model';
import {
  EvaluatedAnswerRecord,
  IQuizAttempt,
  QuizAttemptModel,
} from './quizAttempt.model';
import { validateGeneratedQuestions } from './quizValidator';

export interface ClientQuizQuestionDTO {
  questionId: string;
  type: QuestionType;
  topicId: string | null;
  topicName: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  hint: string | null; // Stripped in examination mode
  options: string[];
  unit: string;
  starterCode: string;
  language: string;
  publicTestCases: Array<{ input: string; expectedOutput: string }>;
  maxPoints: number;
}

export interface ClientQuizDTO {
  id: string;
  subjectId: string;
  topicIds: string[];
  title: string;
  mode: QuizMode;
  difficulty: QuizDifficulty;
  timed: boolean;
  timeLimitMinutes: number | null;
  questions: ClientQuizQuestionDTO[];
  createdAt: string;
}

function toClientQuizDTO(quiz: IQuiz): ClientQuizDTO {
  return {
    id: quiz._id.toString(),
    subjectId: quiz.subjectId.toString(),
    topicIds: quiz.topicIds.map((id) => id.toString()),
    title: quiz.title,
    mode: quiz.mode,
    difficulty: quiz.difficulty,
    timed: quiz.timed,
    timeLimitMinutes: quiz.timeLimitMinutes,
    questions: quiz.questions.map((q) => ({
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      prompt: q.prompt,
      hint: quiz.mode === 'examination' ? null : q.hint,
      options: q.options,
      unit: q.unit,
      starterCode: q.starterCode,
      language: q.language,
      publicTestCases: q.testCases
        .filter((tc) => !tc.isHidden)
        .map((tc) => ({ input: tc.input, expectedOutput: tc.expectedOutput })),
      maxPoints: q.maxPoints,
    })),
    createdAt: quiz.createdAt.toISOString(),
  };
}

async function evaluateSingleQuestion(
  q: QuizQuestion,
  submission: {
    selectedOptionIndices?: number[];
    textAnswer?: string;
    skipped?: boolean;
  },
): Promise<EvaluatedAnswerRecord> {
  const skipped = Boolean(submission.skipped);
  const selected = submission.selectedOptionIndices ?? [];
  const text = submission.textAnswer ?? '';

  if (skipped) {
    return {
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      selectedOptionIndices: [],
      textAnswer: '',
      skipped: true,
      isCorrect: false,
      pointsEarned: 0,
      maxPoints: q.maxPoints,
      feedback: 'Question skipped.',
      missingPoints: [],
      explanation: q.explanation,
      aiConfidence: null,
    };
  }

  if (q.type === 'single_mcq' || q.type === 'true_false') {
    const isCorrect =
      selected.length === 1 && selected[0] === q.correctOptionIndices[0];
    return {
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      selectedOptionIndices: selected,
      textAnswer: '',
      skipped: false,
      isCorrect,
      pointsEarned: isCorrect ? q.maxPoints : 0,
      maxPoints: q.maxPoints,
      feedback: isCorrect ? 'Correct answer.' : 'Incorrect choice.',
      missingPoints: [],
      explanation: q.explanation,
      aiConfidence: null,
    };
  }

  if (q.type === 'multi_mcq') {
    const expectedSet = new Set(q.correctOptionIndices);
    let hits = 0;
    let wrong = 0;
    for (const idx of new Set(selected)) {
      if (expectedSet.has(idx)) hits += 1;
      else wrong += 1;
    }
    const rawRatio = Math.max(
      0,
      (hits - wrong) / Math.max(1, expectedSet.size),
    );
    const pointsEarned = Math.round(q.maxPoints * rawRatio * 100) / 100;
    const isCorrect = hits === expectedSet.size && wrong === 0;
    return {
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      selectedOptionIndices: selected,
      textAnswer: '',
      skipped: false,
      isCorrect,
      pointsEarned,
      maxPoints: q.maxPoints,
      feedback: isCorrect
        ? 'All correct options selected.'
        : `Selected ${hits}/${expectedSet.size} correct with ${wrong} incorrect.`,
      missingPoints: [],
      explanation: q.explanation,
      aiConfidence: null,
    };
  }

  if (q.type === 'fill_blank' || q.type === 'code_output') {
    const isCorrect =
      text.trim().toLowerCase() === q.expectedText.trim().toLowerCase() &&
      text.trim().length > 0;
    return {
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      selectedOptionIndices: [],
      textAnswer: text,
      skipped: false,
      isCorrect,
      pointsEarned: isCorrect ? q.maxPoints : 0,
      maxPoints: q.maxPoints,
      feedback: isCorrect
        ? 'Exact match.'
        : `Expected "${q.expectedText}".`,
      missingPoints: [],
      explanation: q.explanation,
      aiConfidence: null,
    };
  }

  if (q.type === 'numerical' || (q.type === 'equation' && q.expectedValue !== null)) {
    const res = evaluateNumericalAnswer({
      rawInput: text,
      expectedValue: q.expectedValue ?? 0,
      expectedUnit: q.unit,
      tolerance: q.tolerance,
      maxPoints: q.maxPoints,
    });
    return {
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      selectedOptionIndices: [],
      textAnswer: text,
      skipped: false,
      isCorrect: res.isCorrect,
      pointsEarned: res.pointsEarned,
      maxPoints: q.maxPoints,
      feedback: res.feedback,
      missingPoints: [],
      explanation: q.explanation,
      aiConfidence: null,
    };
  }

  if (q.type === 'programming' || q.type === 'debugging') {
    const res = evaluateCodeInSandbox({
      studentCode: text,
      testCases: q.testCases,
      maxPoints: q.maxPoints,
    });
    return {
      questionId: q.questionId,
      type: q.type,
      topicId: q.topicId,
      topicName: q.topicName,
      difficulty: q.difficulty,
      selectedOptionIndices: [],
      textAnswer: text,
      skipped: false,
      isCorrect: res.isCorrect,
      pointsEarned: res.pointsEarned,
      maxPoints: q.maxPoints,
      feedback: res.feedback,
      missingPoints: [],
      explanation: q.explanation,
      aiConfidence: null,
    };
  }

  // Theory / Equation (symbolic) / Derivation / Application / Case Study
  const evalRes = await evaluateTheoryAnswer({
    questionPrompt: q.prompt,
    expectedAnswer: q.expectedText,
    rubric: q.rubric,
    studentAnswer: text,
    maxPoints: q.maxPoints,
  });

  return {
    questionId: q.questionId,
    type: q.type,
    topicId: q.topicId,
    topicName: q.topicName,
    difficulty: q.difficulty,
    selectedOptionIndices: [],
    textAnswer: text,
    skipped: false,
    isCorrect: evalRes.isCorrect,
    pointsEarned: evalRes.pointsEarned,
    maxPoints: q.maxPoints,
    feedback: evalRes.feedback,
    missingPoints: evalRes.missingPoints,
    explanation: q.explanation,
    aiConfidence: evalRes.aiConfidence,
  };
}

export async function generateQuiz(
  userId: string,
  input: {
    subjectId: string;
    topicIds: string[];
    count: number;
    difficulty: QuizDifficulty;
    questionTypes: QuestionType[];
    timed: boolean;
    timeLimitMinutes?: number | null;
    mode: QuizMode;
    customInstructions?: string;
  },
) {
  const subject = await SubjectModel.findOne({
    _id: input.subjectId,
    userId,
    deletedAt: null,
  }).lean();
  if (!subject) throw new NotFoundError('Subject not found');

  const topics = await TopicModel.find({
    userId,
    subjectId: input.subjectId,
    deletedAt: null,
    ...(input.topicIds.length > 0 ? { _id: { $in: input.topicIds } } : {}),
  })
    .sort({ masteryLevel: 1 })
    .limit(10)
    .lean();

  let revisionMissedPrompts: string[] = [];
  if (input.mode === 'revision' || input.mode === 'adaptive') {
    const pastAttempts = await QuizAttemptModel.find({
      userId,
      subjectId: input.subjectId,
      status: 'submitted',
    })
      .sort({ submittedAt: -1 })
      .limit(5)
      .lean();
    revisionMissedPrompts = pastAttempts
      .flatMap((a) => a.answers.filter((ans) => !ans.isCorrect).map((ans) => ans.questionId))
      .slice(0, 5);
  }

  const systemInstruction = [
    'You are StudyFlow AI Assessment Engine. Generate unambiguous academic quiz questions with verified answer keys.',
    'Return valid JSON: { title: string, questions: [...] }.',
    'Each question MUST include: questionId, type, topicId, topicName, difficulty (easy|medium|hard), prompt, hint, options[], correctOptionIndices[], expectedText, expectedValue, unit, tolerance, rubric[], starterCode, language, testCases[], explanation, maxPoints.',
  ].join('\n');

  const prompt = [
    `Subject: ${subject.name} (${subject.category})`,
    `Mode: ${input.mode} | Difficulty: ${input.difficulty} | Count: ${input.count}`,
    `Allowed question types: ${input.questionTypes.join(', ')}`,
    topics.length > 0
      ? `Topics: ${topics.map((t) => `{ id: "${t._id.toString()}", name: "${t.name}", mastery: ${t.masteryLevel}% }`).join(', ')}`
      : 'No specific topics; cover general subject fundamentals.',
    revisionMissedPrompts.length > 0
      ? `Focus on weak areas (previously missed question IDs): ${revisionMissedPrompts.join(', ')}`
      : '',
    input.customInstructions
      ? `<custom_instructions>${input.customInstructions}</custom_instructions>`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await getGeminiAdapter().generateStructured({
    systemInstruction,
    prompt,
    temperature: 0.3,
    maxOutputTokens: 4096,
  });

  let parsedRaw: { title?: string; questions?: unknown[] };
  try {
    parsedRaw = JSON.parse(raw) as { title?: string; questions?: unknown[] };
  } catch {
    throw new UnprocessableEntityError('AI returned malformed quiz JSON');
  }

  const validQuestions = validateGeneratedQuestions(parsedRaw.questions ?? []);
  if (validQuestions.length === 0) {
    throw new UnprocessableEntityError(
      'Generated questions failed validation invariants; please retry.',
    );
  }

  const quiz = await QuizModel.create({
    userId,
    subjectId: input.subjectId,
    topicIds: topics.map((t) => t._id),
    title: parsedRaw.title?.trim() || `${subject.name} ${input.mode} Quiz`,
    mode: input.mode,
    difficulty: input.difficulty,
    timed: input.timed,
    timeLimitMinutes: input.timed ? (input.timeLimitMinutes ?? 15) : null,
    customInstructions: input.customInstructions ?? '',
    questions: validQuestions,
  });

  return toClientQuizDTO(quiz);
}

export async function getQuizById(userId: string, id: string) {
  const quiz = await QuizModel.findOne({ _id: id, userId });
  if (!quiz) throw new NotFoundError('Quiz not found');
  return toClientQuizDTO(quiz);
}

export async function listQuizzes(userId: string, subjectId?: string) {
  const filter: Record<string, unknown> = { userId };
  if (subjectId) filter.subjectId = subjectId;
  const items = await QuizModel.find(filter).sort({ createdAt: -1 }).limit(30);
  return items.map(toClientQuizDTO);
}

export async function startQuizAttempt(userId: string, quizId: string) {
  const quiz = await QuizModel.findOne({ _id: quizId, userId }).lean();
  if (!quiz) throw new NotFoundError('Quiz not found');

  const attempt = await QuizAttemptModel.create({
    userId,
    quizId: quiz._id,
    subjectId: quiz.subjectId,
    startedAt: new Date(),
    status: 'in_progress',
    maxScore: quiz.questions.reduce((s, q) => s + q.maxPoints, 0),
  });

  return {
    attemptId: attempt._id.toString(),
    quizId: quiz._id.toString(),
    startedAt: attempt.startedAt.toISOString(),
  };
}

export async function checkPracticeQuestion(
  userId: string,
  quizId: string,
  questionId: string,
  answer: { selectedOptionIndices?: number[]; textAnswer?: string },
) {
  const quiz = await QuizModel.findOne({ _id: quizId, userId }).lean();
  if (!quiz) throw new NotFoundError('Quiz not found');
  if (quiz.mode === 'examination') {
    throw new ForbiddenError(
      'Immediate question checking is disabled in examination mode',
    );
  }
  const q = quiz.questions.find((item) => item.questionId === questionId);
  if (!q) throw new NotFoundError('Question not found');
  return evaluateSingleQuestion(q, answer);
}

function buildResultBreakdown(attempt: IQuizAttempt) {
  const topicMap = new Map<
    string,
    { topicId: string | null; topicName: string; correct: number; total: number }
  >();
  const diffMap = new Map<string, { difficulty: string; correct: number; total: number }>();

  for (const a of attempt.answers) {
    const tKey = a.topicId ?? a.topicName;
    const tEntry = topicMap.get(tKey) ?? {
      topicId: a.topicId,
      topicName: a.topicName,
      correct: 0,
      total: 0,
    };
    tEntry.total += 1;
    if (a.isCorrect) tEntry.correct += 1;
    topicMap.set(tKey, tEntry);

    const dEntry = diffMap.get(a.difficulty) ?? {
      difficulty: a.difficulty,
      correct: 0,
      total: 0,
    };
    dEntry.total += 1;
    if (a.isCorrect) dEntry.correct += 1;
    diffMap.set(a.difficulty, dEntry);
  }

  return {
    id: attempt._id.toString(),
    quizId: attempt.quizId.toString(),
    subjectId: attempt.subjectId.toString(),
    status: attempt.status,
    submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
    timeTakenSeconds: attempt.timeTakenSeconds,
    totalScore: attempt.totalScore,
    maxScore: attempt.maxScore,
    accuracyPercent: attempt.accuracyPercent,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    skippedCount: attempt.skippedCount,
    topicPerformance: Array.from(topicMap.values()).map((t) => ({
      ...t,
      accuracyPercent: Math.round((t.correct / Math.max(1, t.total)) * 100),
    })),
    difficultyPerformance: Array.from(diffMap.values()).map((d) => ({
      ...d,
      accuracyPercent: Math.round((d.correct / Math.max(1, d.total)) * 100),
    })),
    answers: attempt.answers,
    recommendedNextSteps: attempt.recommendedNextSteps,
  };
}

export async function submitQuizAttempt(
  userId: string,
  attemptId: string,
  input: {
    timeTakenSeconds: number;
    answers: Array<{
      questionId: string;
      selectedOptionIndices?: number[];
      textAnswer?: string;
      skipped?: boolean;
    }>;
  },
) {
  const attempt = await QuizAttemptModel.findOne({ _id: attemptId, userId });
  if (!attempt) throw new NotFoundError('Quiz attempt not found');
  if (attempt.status === 'submitted') {
    return buildResultBreakdown(attempt);
  }

  const quiz = await QuizModel.findOne({ _id: attempt.quizId, userId }).lean();
  if (!quiz) throw new NotFoundError('Quiz not found');

  const subMap = new Map(input.answers.map((a) => [a.questionId, a]));
  const evaluated: EvaluatedAnswerRecord[] = [];

  for (const q of quiz.questions) {
    const sub = subMap.get(q.questionId) ?? { skipped: true };
    evaluated.push(await evaluateSingleQuestion(q, sub));
  }

  const totalScore =
    Math.round(evaluated.reduce((s, a) => s + a.pointsEarned, 0) * 100) / 100;
  const maxScore = evaluated.reduce((s, a) => s + a.maxPoints, 0);
  const correctCount = evaluated.filter((a) => a.isCorrect).length;
  const skippedCount = evaluated.filter((a) => a.skipped).length;
  const incorrectCount = evaluated.length - correctCount - skippedCount;
  const accuracyPercent =
    maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  // Update Topic mastery using multi-signal mastery engine (accuracy, difficulty, attempts, time decay)
  const topicPerf = new Map<
    string,
    { earned: number; max: number; hardest: 'easy' | 'medium' | 'hard' }
  >();
  for (const ans of evaluated) {
    if (!ans.topicId) continue;
    const prev = topicPerf.get(ans.topicId) ?? {
      earned: 0,
      max: 0,
      hardest: 'easy' as const,
    };
    prev.earned += ans.pointsEarned;
    prev.max += ans.maxPoints;
    if (
      ans.difficulty === 'hard' ||
      (ans.difficulty === 'medium' && prev.hardest === 'easy')
    ) {
      prev.hardest = ans.difficulty;
    }
    topicPerf.set(ans.topicId, prev);
  }

  const weakTopicNames: string[] = [];
  for (const [topicId, perf] of topicPerf.entries()) {
    const topic = await TopicModel.findOne({
      _id: topicId,
      userId,
      deletedAt: null,
    });
    if (!topic) continue;
    const sessionScore = perf.max > 0 ? (perf.earned / perf.max) * 100 : 0;
    const daysSince = Math.max(
      0,
      (Date.now() - topic.updatedAt.getTime()) / (24 * 3600 * 1000),
    );
    const masteryResult = computeMultiSignalMastery({
      currentScore: topic.masteryLevel,
      attemptsCount: 1,
      quizAccuracyPercent: sessionScore,
      difficulty: perf.hardest,
      daysSinceLastAssessment: daysSince,
    });
    topic.masteryLevel = masteryResult.score;
    if (topic.masteryLevel < 60) {
      weakTopicNames.push(topic.name);
      if (topic.status === 'not_started') topic.status = 'learning';
    } else if (topic.masteryLevel >= 85 && perf.max >= 2) {
      topic.status = 'mastered';
    }
    await topic.save();
  }

  const recommendedNextSteps: string[] = [];
  if (weakTopicNames.length > 0) {
    recommendedNextSteps.push(
      `Review weak topics with AI Tutor: ${weakTopicNames.join(', ')}`,
    );
    recommendedNextSteps.push('Schedule a Revision Quiz focused on missed questions.');
  } else if (accuracyPercent >= 80) {
    recommendedNextSteps.push('Great accuracy! Advance to harder difficulty or spaced-repetition flashcards.');
  } else {
    recommendedNextSteps.push('Review the explanations for incorrect questions and retry in Practice mode.');
  }

  attempt.status = 'submitted';
  attempt.submittedAt = new Date();
  attempt.timeTakenSeconds = input.timeTakenSeconds;
  attempt.totalScore = totalScore;
  attempt.maxScore = maxScore;
  attempt.accuracyPercent = accuracyPercent;
  attempt.correctCount = correctCount;
  attempt.incorrectCount = incorrectCount;
  attempt.skippedCount = skippedCount;
  attempt.answers = evaluated;
  attempt.recommendedNextSteps = recommendedNextSteps;
  await attempt.save();

  return buildResultBreakdown(attempt);
}

export async function getQuizAttemptResult(userId: string, attemptId: string) {
  const attempt = await QuizAttemptModel.findOne({ _id: attemptId, userId });
  if (!attempt) throw new NotFoundError('Quiz attempt not found');
  return buildResultBreakdown(attempt);
}
