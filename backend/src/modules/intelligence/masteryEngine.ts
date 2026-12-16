export type MasteryBand =
  | 'Needs Attention'
  | 'Developing'
  | 'Proficient'
  | 'Mastered';

export interface MasterySignalsInput {
  currentScore: number;
  attemptsCount: number;
  quizAccuracyPercent: number; // 0..100
  difficulty: 'easy' | 'medium' | 'hard';
  daysSinceLastAssessment: number;
  revisionAccuracyPercent?: number | null; // 0..100
  selfAssessmentRating?: number | null; // 1..5
}

const DIFFICULTY_WEIGHT: Record<'easy' | 'medium' | 'hard', number> = {
  easy: 0.85,
  medium: 1.0,
  hard: 1.2,
};

export function getMasteryBand(score: number): MasteryBand {
  if (score >= 90) return 'Mastered';
  if (score >= 75) return 'Proficient';
  if (score >= 50) return 'Developing';
  return 'Needs Attention';
}

/**
 * Multi-signal mastery calculation:
 * Combines quiz accuracy, difficulty weight, repeated performance sample size,
 * time decay since last assessment, revision accuracy, and optional self-assessment.
 * Never determined by study hours alone.
 */
export function computeMultiSignalMastery(input: MasterySignalsInput): {
  score: number;
  confidence: number;
  band: MasteryBand;
} {
  const diffFactor = DIFFICULTY_WEIGHT[input.difficulty];
  const effectiveQuiz = Math.min(100, input.quizAccuracyPercent * diffFactor);

  // Sample-size damping so a single easy quiz cannot jump mastery from 0 to 100
  const alpha = input.attemptsCount === 0 ? 0.45 : 0.35;
  let blended = input.currentScore * (1 - alpha) + effectiveQuiz * alpha;

  if (
    input.revisionAccuracyPercent !== undefined &&
    input.revisionAccuracyPercent !== null
  ) {
    blended = blended * 0.8 + input.revisionAccuracyPercent * 0.2;
  }

  if (
    input.selfAssessmentRating !== undefined &&
    input.selfAssessmentRating !== null
  ) {
    const selfScore = ((input.selfAssessmentRating - 1) / 4) * 100;
    blended = blended * 0.9 + selfScore * 0.1;
  }

  // Gentle time-decay penalty after 7 days without assessment
  const decayDays = Math.max(0, input.daysSinceLastAssessment - 7);
  const decayPenalty = Math.min(20, decayDays * 0.5);
  const finalScore = Math.max(0, Math.min(100, Math.round(blended - decayPenalty)));

  const confidenceBase = Math.min(1, (input.attemptsCount + 1) / 5);
  const confidence = Math.max(
    0.1,
    Math.round((confidenceBase - Math.min(0.4, decayDays * 0.015)) * 100) / 100,
  );

  return {
    score: finalScore,
    confidence,
    band: getMasteryBand(finalScore),
  };
}
