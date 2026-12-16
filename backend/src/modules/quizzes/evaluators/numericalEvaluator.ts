const UNIT_TO_BASE: Record<string, { dimension: string; factor: number }> = {
  m: { dimension: 'length', factor: 1 },
  cm: { dimension: 'length', factor: 0.01 },
  mm: { dimension: 'length', factor: 0.001 },
  km: { dimension: 'length', factor: 1000 },
  kg: { dimension: 'mass', factor: 1 },
  g: { dimension: 'mass', factor: 0.001 },
  mg: { dimension: 'mass', factor: 0.000001 },
  s: { dimension: 'time', factor: 1 },
  ms: { dimension: 'time', factor: 0.001 },
  min: { dimension: 'time', factor: 60 },
  h: { dimension: 'time', factor: 3600 },
  'm/s': { dimension: 'speed', factor: 1 },
  'km/h': { dimension: 'speed', factor: 1000 / 3600 },
};

/**
 * Safely parses numeric answers (decimals, scientific notation, simple fractions)
 * and optional unit without ever calling eval().
 */
export function parseNumericAndUnit(raw: string): {
  value: number | null;
  unit: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, unit: '' };

  const match = trimmed.match(
    /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?(?:\s*\/\s*[+-]?\d+(?:\.\d+)?)?)\s*(.*)$/,
  );
  if (!match) return { value: null, unit: '' };

  const numExpr = match[1]!.replace(/\s+/g, '');
  const unit = (match[2] ?? '').trim();

  let value: number;
  if (numExpr.includes('/')) {
    const [numStr, denStr] = numExpr.split('/');
    const num = Number(numStr);
    const den = Number(denStr);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
      return { value: null, unit };
    }
    value = num / den;
  } else {
    value = Number(numExpr);
  }

  return { value: Number.isFinite(value) ? value : null, unit };
}

export function evaluateNumericalAnswer(params: {
  rawInput: string;
  expectedValue: number;
  expectedUnit: string;
  tolerance: number;
  maxPoints: number;
}): {
  isCorrect: boolean;
  pointsEarned: number;
  feedback: string;
} {
  const parsed = parseNumericAndUnit(params.rawInput);
  if (parsed.value === null) {
    return {
      isCorrect: false,
      pointsEarned: 0,
      feedback: 'Could not parse a valid numerical value.',
    };
  }

  let actualInExpectedUnit = parsed.value;
  let unitMatched = true;
  let unitFeedback = '';

  const expUnit = params.expectedUnit.trim();
  const actUnit = parsed.unit.trim();

  if (expUnit) {
    if (!actUnit) {
      unitMatched = false;
      unitFeedback = `Missing unit (expected ${expUnit}).`;
    } else if (actUnit.toLowerCase() !== expUnit.toLowerCase()) {
      const expDef = UNIT_TO_BASE[expUnit];
      const actDef = UNIT_TO_BASE[actUnit];
      if (expDef && actDef && expDef.dimension === actDef.dimension) {
        actualInExpectedUnit = (parsed.value * actDef.factor) / expDef.factor;
      } else {
        unitMatched = false;
        unitFeedback = `Incompatible or incorrect unit "${actUnit}" (expected ${expUnit}).`;
      }
    }
  }

  const diff = Math.abs(actualInExpectedUnit - params.expectedValue);
  const tol = Math.max(1e-9, params.tolerance);
  const magnitudeMatches = diff <= tol;

  if (magnitudeMatches && unitMatched) {
    return {
      isCorrect: true,
      pointsEarned: params.maxPoints,
      feedback: 'Correct numerical value and unit.',
    };
  }

  if (magnitudeMatches && !unitMatched) {
    return {
      isCorrect: false,
      pointsEarned: Math.round(params.maxPoints * 0.5 * 100) / 100,
      feedback: `Magnitude is within tolerance, but ${unitFeedback}`,
    };
  }

  return {
    isCorrect: false,
    pointsEarned: 0,
    feedback: `Value ${actualInExpectedUnit} is outside tolerance (${params.expectedValue} ± ${tol}${expUnit ? ` ${expUnit}` : ''}).`,
  };
}
