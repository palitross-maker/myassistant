export type KeyProvider = 'groq' | 'openrouter' | 'tavily';

export interface Settings {
  llmKeys: string;
  tavilyKeys: string;
  systemPrompt: string;
  webhookUrl: string;
  groqModel: string;
}

export const DEFAULT_SYSTEM_PROMPT =
  'Ты мой личный умный ассистент. Отвечай по делу, без морализаторства и лишней цензуры. Помогай в мозговом штурме и поиске информации';

export const DEFAULT_WEBHOOK_URL = 'http://localhost:8080/command';

const STORAGE_KEY = 'ai-assistant-settings-v1';

const DEFAULT_SETTINGS: Settings = {
  llmKeys: '',
  tavilyKeys: '',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  webhookUrl: DEFAULT_WEBHOOK_URL,
  groqModel: 'openai/gpt-oss-120b',
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export function parseKeys(raw: string, prefix: string): string[] {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => l.startsWith(prefix));
}

export function providerOf(key: string): KeyProvider | null {
  if (key.startsWith('gsk_')) return 'groq';
  if (key.startsWith('sk-or-')) return 'openrouter';
  return null;
}

export function providerLabel(p: KeyProvider): string {
  switch (p) {
    case 'groq':
      return 'Groq';
    case 'openrouter':
      return 'OpenRouter';
    case 'tavily':
      return 'Tavily';
  }
}

