import vm from 'vm';
import { CodeTestCase } from '../quiz.model';

/**
 * Executes student JavaScript code inside an isolated Node vm context with
 * strict CPU timeout (1000ms), zero host globals (no process, require, fs, fetch),
 * and deterministic input/output test-case assertions.
 */
export function evaluateCodeInSandbox(params: {
  studentCode: string;
  testCases: CodeTestCase[];
  maxPoints: number;
}): {
  isCorrect: boolean;
  pointsEarned: number;
  passedCount: number;
  totalCount: number;
  feedback: string;
} {
  if (!params.studentCode.trim()) {
    return {
      isCorrect: false,
      pointsEarned: 0,
      passedCount: 0,
      totalCount: params.testCases.length,
      feedback: 'No code submitted.',
    };
  }

  if (params.testCases.length === 0) {
    return {
      isCorrect: false,
      pointsEarned: 0,
      passedCount: 0,
      totalCount: 0,
      feedback: 'No test cases configured for this problem.',
    };
  }

  let passedCount = 0;
  const failures: string[] = [];

  for (let i = 0; i < params.testCases.length; i++) {
    const tc = params.testCases[i]!;
    try {
      const sandbox: Record<string, unknown> = {
        __input: tc.input,
        __output: undefined,
      };
      const context = vm.createContext(sandbox, {
        codeGeneration: { strings: false, wasm: false },
      });

      const wrappedCode = `
        "use strict";
        ${params.studentCode}
        if (typeof solve === 'function') {
          __output = String(solve(__input));
        } else if (typeof solution === 'function') {
          __output = String(solution(__input));
        } else {
          throw new Error('Define a solve(input) function');
        }
      `;

      const script = new vm.Script(wrappedCode);
      script.runInContext(context, { timeout: 1000 });

      const actual = String(sandbox.__output ?? '').trim();
      const expected = tc.expectedOutput.trim();
      if (actual === expected) {
        passedCount += 1;
      } else {
        failures.push(
          tc.isHidden
            ? `Hidden test #${i + 1} failed`
            : `Test #${i + 1}: expected "${expected}", got "${actual}"`,
        );
      }
    } catch (err) {
      const msg =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message)
          : 'Runtime error';
      failures.push(
        tc.isHidden
          ? `Hidden test #${i + 1} errored: ${msg}`
          : `Test #${i + 1} errored: ${msg}`,
      );
    }
  }

  const ratio = passedCount / params.testCases.length;
  const pointsEarned = Math.round(params.maxPoints * ratio * 100) / 100;
  const isCorrect = passedCount === params.testCases.length;

  return {
    isCorrect,
    pointsEarned,
    passedCount,
    totalCount: params.testCases.length,
    feedback: isCorrect
      ? `Passed all ${params.testCases.length} test cases.`
      : `Passed ${passedCount}/${params.testCases.length} test cases. ${failures.slice(0, 2).join('; ')}`,
  };
}
