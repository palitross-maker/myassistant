import { useState } from 'react';
import { Eye, EyeOff, Save, RotateCcw } from 'lucide-react';
import type { Settings } from '../lib/settings';
import { DEFAULT_SYSTEM_PROMPT, DEFAULT_WEBHOOK_URL, loadSettings, saveSettings } from '../lib/settings';

export default function SettingsTab() {
  const [draft, setDraft] = useState<Settings>(loadSettings());
  const [saved, setSaved] = useState(false);
  const [showKeys, setShowKeys] = useState(false);

  const update = (patch: Partial<Settings>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved(false);
  };

  const handleSave = () => {
    saveSettings(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleReset = () => {
    setDraft((d) => ({ ...d, systemPrompt: DEFAULT_SYSTEM_PROMPT, webhookUrl: DEFAULT_WEBHOOK_URL }));
    setSaved(false);
  };

  const llmCount = draft.llmKeys.split('\n').filter((l) => {
    const t = l.trim();
    return t.startsWith('gsk_') || t.startsWith('sk-or-');
  }).length;
  const tavilyCount = draft.tavilyKeys.split('\n').filter((l) => l.trim().startsWith('tvly-')).length;

  return (
    <div className="flex flex-col gap-5 px-4 pb-28 pt-4">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            API-ключи нейросетей
          </h2>
          <button
            onClick={() => setShowKeys((v) => !v)}
            className="flex items-center gap-1 rounded-lg bg-night-700 px-2.5 py-1 text-xs text-zinc-300 active:scale-95"
          >
            {showKeys ? <EyeOff size={14} /> : <Eye size={14} />}
            {showKeys ? 'Скрыть' : 'Показать'}
          </button>
        </div>
        <p className="mb-2 text-xs leading-relaxed text-zinc-500">
          По одному ключу на строку. Groq (gsk_…), OpenRouter (sk-or-…). При ошибке 429 ключ меняется автоматически.
        </p>
        <textarea
          value={draft.llmKeys}
          onChange={(e) => update({ llmKeys: e.target.value })}
          rows={5}
          spellCheck={false}
          placeholder={'gsk_...\nsk-or-...'}
          className="w-full resize-none rounded-2xl border border-night-600 bg-night-800 p-3.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-accent-500/60"
        />
        <p className="mt-1.5 text-xs text-zinc-500">Ключей найдено: {llmCount}</p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Ключи поиска Tavily
        </h2>
        <p className="mb-2 text-xs leading-relaxed text-zinc-500">
          По одному ключу на строку (tvly-…). Используются для поиска свежей информации в интернете.
        </p>
        <textarea
          value={draft.tavilyKeys}
          onChange={(e) => update({ tavilyKeys: e.target.value })}
          rows={3}
          spellCheck={false}
          placeholder={'tvly-...'}
          className="w-full resize-none rounded-2xl border border-night-600 bg-night-800 p-3.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-accent-500/60"
        />
        <p className="mt-1.5 text-xs text-zinc-500">Ключей найдено: {tavilyCount}</p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Модель по умолчанию
        </h2>
        <p className="mb-2 text-xs leading-relaxed text-zinc-500">
          Название модели для ключей Groq. При ошибке автоматически используется запасная модель openai/gpt-oss-20b.
        </p>
        <input
          value={draft.groqModel}
          onChange={(e) => update({ groqModel: e.target.value })}
          spellCheck={false}
          placeholder="openai/gpt-oss-120b"
          className="w-full rounded-2xl border border-night-600 bg-night-800 p-3.5 text-sm text-zinc-100 outline-none transition focus:border-accent-500/60"
        />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Системный промпт
        </h2>
        <textarea
          value={draft.systemPrompt}
          onChange={(e) => update({ systemPrompt: e.target.value })}
          rows={4}
          className="w-full resize-none rounded-2xl border border-night-600 bg-night-800 p-3.5 text-sm leading-relaxed text-zinc-100 outline-none transition focus:border-accent-500/60"
        />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          URL вебхука MacroDroid
        </h2>
        <input
          value={draft.webhookUrl}
          onChange={(e) => update({ webhookUrl: e.target.value })}
          spellCheck={false}
          className="w-full rounded-2xl border border-night-600 bg-night-800 p-3.5 text-sm text-zinc-100 outline-none transition focus:border-accent-500/60"
        />
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
          Сюда отправляются команды «позвони» и «напиши сообщение».
        </p>
      </section>

      <div className="mt-2 flex gap-3">
        <button
          onClick={handleSave}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent-500 py-3.5 font-semibold text-night-950 transition active:scale-[0.98]"
        >
          <Save size={18} />
          Сохранить
        </button>
        <button
          onClick={handleReset}
          className="flex items-center justify-center gap-2 rounded-2xl border border-night-600 bg-night-800 px-4 text-sm text-zinc-300 transition active:scale-[0.98]"
        >
          <RotateCcw size={16} />
        </button>
      </div>

      {saved && (
        <p className="fade-up text-center text-sm font-medium text-accent-400">Настройки сохранены</p>
      )}
    </div>
  );
}

