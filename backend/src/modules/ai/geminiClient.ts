import { loadEnv } from '../../config/env';

export interface GeminiGenerateRequest {
  systemInstruction: string;
  prompt: string;
  responseSchema?: Record<string, unknown>;
  maxOutputTokens?: number;
  temperature?: number;
  model?: string;
}

export interface GeminiAdapter {
  generateStructured(req: GeminiGenerateRequest): Promise<string>;
  embedText(text: string): Promise<number[]>;
}

const defaultGeminiAdapter: GeminiAdapter = {
  async generateStructured(req: GeminiGenerateRequest): Promise<string> {
    const env = loadEnv();
    if (!env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured on the server');
    }

    const candidatesToTry = Array.from(
      new Set([
        req.model ?? env.GEMINI_TUTOR_MODEL,
        'gemini-flash-latest',
        'gemini-3.5-flash',
      ]),
    );

    let lastError: Error | null = null;

    for (const model of candidatesToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30_000);

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: req.systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
            generationConfig: {
              temperature: req.temperature ?? 0.3,
              maxOutputTokens: req.maxOutputTokens ?? 2048,
              ...(req.responseSchema
                ? {
                    responseMimeType: 'application/json',
                    responseSchema: req.responseSchema,
                  }
                : {}),
            },
          }),
        });

        if (res.status === 429 || res.status === 503 || res.status === 404) {
          const errText = await res.text().catch(() => '');
          lastError = new Error(
            `Gemini API error (${res.status}) on ${model}: ${errText.slice(0, 200)}`,
          );
          continue;
        }

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(
            `Gemini API error (${res.status}): ${errText.slice(0, 200)}`,
          );
        }

        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          throw new Error('Gemini returned an empty response');
        }
        // Strip accidental markdown code fences if a model wraps JSON output
        return text
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
      } finally {
        clearTimeout(timeout);
      }
    }

    throw lastError ?? new Error('All Gemini models failed');
  },

  async embedText(text: string): Promise<number[]> {
    const env = loadEnv();
    if (!env.GEMINI_API_KEY) {
      return [];
    }

    const model = env.GEMINI_EMBEDDING_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          content: { parts: [{ text: text.slice(0, 4000) }] },
        }),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { embedding?: { values?: number[] } };
      return json.embedding?.values ?? [];
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  },
};

let activeAdapter: GeminiAdapter = defaultGeminiAdapter;

export function setGeminiAdapter(adapter: GeminiAdapter): void {
  activeAdapter = adapter;
}

export function resetGeminiAdapter(): void {
  activeAdapter = defaultGeminiAdapter;
}

export function getGeminiAdapter(): GeminiAdapter {
  return activeAdapter;
}
