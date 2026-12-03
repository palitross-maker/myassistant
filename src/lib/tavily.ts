import type { KeyStatus } from './llm';

export interface SearchResult {
  ok: boolean;
  text: string;
  status?: KeyStatus;
  error?: string;
}

const TAVILY_URL = 'https://api.tavily.com/search';

const SEARCH_TRIGGER_WORDS = [
  'найди',
  'поищи',
  'поиск',
  'узнай',
  'сейчас',
  'сегодня',
  'новости',
  'курс',
  'погода',
  'актуальн',
  'свеж',
  'последн',
  'цена',
  'стоимость',
  'кто такой',
  'что такое',
  'когда',
  'где',
  'сколько',
];

/** Эвристика: нужен ли для вопроса свежий поиск в интернете. */
export function needsWebSearch(question: string): boolean {
  const q = question.toLowerCase();
  return SEARCH_TRIGGER_WORDS.some((w) => q.includes(w));
}

/** Поиск через Tavily с ротацией ключей (api_key передаётся в теле JSON). */
export async function webSearch(query: string, keys: string[]): Promise<SearchResult> {
  if (keys.length === 0) {
    return { ok: false, text: '', error: 'Нет ключей Tavily. Добавьте их в Настройках.' };
  }

  let lastError = 'Неизвестная ошибка';

  for (let i = 0; i < keys.length; i++) {
    const status: KeyStatus = { index: i + 1, total: keys.length, provider: 'tavily' };
    try {
      const res = await fetch(TAVILY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: keys[i],
          query,
          search_depth: 'basic',
          max_results: 5,
          include_answer: true,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const parts: string[] = [];
        if (data?.answer) parts.push(String(data.answer));
        const results: Array<{ title?: string; content?: string; url?: string }> = data?.results ?? [];
        for (const r of results) {
          if (r.content) {
            parts.push(`${r.title ? r.title + ': ' : ''}${r.content.slice(0, 400)}`);
          }
        }
        if (parts.length > 0) {
          return { ok: true, text: parts.join('\n\n').slice(0, 4000), status };
        }
        lastError = 'Пустой ответ поиска';
        continue;
      }

      const bodyText = await res.text().catch(() => '');
      lastError = `${res.status} ${res.statusText}${bodyText ? ` — ${bodyText.slice(0, 300)}` : ''}`;
      if (res.status === 429 || res.status === 401 || res.status === 403) continue;
      return { ok: false, text: '', error: lastError, status };
    } catch (e) {
      lastError = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      continue;
    }
  }

  return { ok: false, text: '', error: `Все ключи Tavily исчерпаны. Последняя ошибка: ${lastError}` };
}

