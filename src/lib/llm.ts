import type { KeyProvider } from './settings';
import { providerOf, providerLabel } from './settings';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface KeyStatus {
  index: number;
  total: number;
  provider: KeyProvider;
}

export interface LlmResult {
  ok: boolean;
  text: string;
  status?: KeyStatus;
  error?: string;
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_FALLBACK_MODEL = 'openai/gpt-oss-20b';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = 'deepseek/deepseek-chat:free';

/**
 * Пытается получить ответ от LLM, перебирая ключи по очереди.
 * При ошибке 429 / доступе сразу берёт следующий ключ и повторяет запрос.
 * Для Groq: сначала модель из настроек, при её ошибке — запасная модель.
 */
export async function askLlm(
  messages: ChatMessage[],
  keys: string[],
  groqModel?: string
): Promise<LlmResult> {
  if (keys.length === 0) {
    return { ok: false, text: '', error: 'Нет API-ключей. Добавьте ключи Groq или OpenRouter в Настройках.' };
  }

  let lastError = 'Неизвестная ошибка';

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const provider = providerOf(key);
    if (!provider) continue;

    const status: KeyStatus = { index: i + 1, total: keys.length, provider };
    const url = provider === 'groq' ? GROQ_URL : OPENROUTER_URL;
    // Для Groq — запасная модель при ошибке основной
    const models: string[] =
      provider === 'groq'
        ? [groqModel?.trim() || 'openai/gpt-oss-120b', GROQ_FALLBACK_MODEL].filter(
            (m, idx, arr) => arr.indexOf(m) === idx
          )
        : [OPENROUTER_MODEL];

    for (const model of models) {
      const attempt = await requestModel(url, key, model, messages);
      if (attempt.ok) return { ok: true, text: attempt.text, status };
      lastError = attempt.error;
      // Ошибка ключа (429/401/403) — дальше смысла пробовать модели нет, меняем ключ
      if (/^\s*4(29|01|403)\b/.test(attempt.error)) break;
    }
  }

  return {
    ok: false,
    text: '',
    error: `Все ключи исчерпаны. Последняя ошибка: ${lastError}`,
  };
}

async function requestModel(
  url: string,
  key: string,
  model: string,
  messages: ChatMessage[]
): Promise<{ ok: boolean; text: string; error: string }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const text: string = data?.choices?.[0]?.message?.content?.trim() ?? '';
      if (text) return { ok: true, text, error: '' };
      return { ok: false, text: '', error: 'Пустой ответ от модели' };
    }

    const bodyText = await res.text().catch(() => '');
    return {
      ok: false,
      text: '',
      error: `${res.status} ${res.statusText}${bodyText ? ` — ${bodyText.slice(0, 300)}` : ''}`,
    };
  } catch (e) {
    return {
      ok: false,
      text: '',
      error: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
    };
  }
}

export function keyStatusText(s: KeyStatus | null): string {
  if (!s) return 'Ключ не активен';
  return `Ключ ${s.index}/${s.total} (${providerLabel(s.provider)})`;
}

