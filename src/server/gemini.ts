import { GoogleGenAI } from '@google/genai';
import type { GroundedSource } from '../shared/types.ts';

let _aiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel.',
    );
  }
  if (!_aiClient) {
    _aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return _aiClient;
}

export function extractGroundedSources(
  interaction: { steps?: Array<Record<string, unknown>> },
  agent: string,
): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];

  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string' && ann.url.startsWith('http')) {
              const url = ann.url;
              if (!seen.has(url)) {
                seen.add(url);
                const fallbackTitle = (() => {
                  try {
                    return new URL(url).hostname.replace(/^www\./, '');
                  } catch {
                    return 'Source';
                  }
                })();
                sources.push({
                  url,
                  title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : fallbackTitle,
                  agent,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 12);
}

export async function runStructuredInteraction<T>(params: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}): Promise<T> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: params.prompt,
    system_instruction: params.systemInstruction,
    store: false,
    generation_config: params.thinkingLevel
      ? { thinking_level: params.thinkingLevel }
      : undefined,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: params.schema,
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('The AI agent returned an empty response. Please try again.');
  }
  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    console.error('Failed to parse structured JSON response:', raw.slice(0, 500), err);
    throw new Error('The AI agent produced malformed structured data. Please retry.');
  }
}

export async function runGroundedResearch(params: {
  prompt: string;
  systemInstruction: string;
  agent: string;
}): Promise<{ text: string; sources: GroundedSource[] }> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: params.prompt,
    system_instruction: params.systemInstruction,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const text = interaction.output_text?.trim() ?? '';
  if (!text) {
    throw new Error(`${params.agent} research returned empty results.`);
  }
  const sources = extractGroundedSources(
    interaction as unknown as { steps?: Array<Record<string, unknown>> },
    params.agent,
  );
  return { text, sources };
}

export function formatGeminiError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('API_KEY_INVALID') || message.includes('403') || message.includes('PERMISSION_DENIED')) {
    return 'Gemini API key issue detected. Please check your key in the Settings > Secrets panel.';
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return 'API rate limit or quota reached. Please wait a moment and try again.';
  }
  return message || 'Unexpected error while running the travel planning agents.';
}
