import OpenAI from 'openai';
import { env } from '../config/env.js';

const client = new OpenAI({
  apiKey: env.OPENROUTER_API_KEY,
  baseURL: 'https://openrouter.ai/api/v1',
});

/**
 * Send a chat completion request to the LLM via OpenRouter.
 */
export async function askLLM(systemPrompt: string, userMessage: string): Promise<string> {
  const response = await client.chat.completions.create({
    model: env.LLM_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('LLM returned empty response');
  }

  return content;
}

/**
 * Stream a chat completion request to the LLM via OpenRouter.
 * Yields content delta strings as they arrive.
 */
export async function* askLLMStream(
  systemPrompt: string,
  userMessage: string,
): AsyncGenerator<string, void, unknown> {
  const stream = await client.chat.completions.create({
    model: env.LLM_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
    stream: true,
  });

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      yield delta;
    }
  }
}