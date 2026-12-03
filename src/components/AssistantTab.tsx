import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Square, Volume2, VolumeX, Loader2, User, Bot, AlertTriangle } from 'lucide-react';
import type { VoiceState, ChatEntry } from '../hooks/useVoiceAssistant';

interface Props {
  state: VoiceState;
  chat: ChatEntry[];
  partial: string;
  keyStatusText: string;
  onStart: () => void;
  onStop: () => void;
  onSend: (text: string) => void;
  onInterrupt: () => void;
}

const STATE_LABELS: Record<VoiceState, string> = {
  idle: 'Диалог остановлен',
  listening: 'Слушаю…',
  thinking: 'Думаю…',
  speaking: 'Говорю…',
};

export default function AssistantTab({
  state,
  chat,
  partial,
  keyStatusText,
  onStart,
  onStop,
  onSend,
  onInterrupt,
}: Props) {
  const [input, setInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.length, partial, state]);

  const active = state !== 'idle';

  const handleSubmit = () => {
    const text = input.trim();
    if (!text) return;
    onSend(text);
    setInput('');
  };

  return (
    <div className="flex h-full flex-col">
      {/* Статус ключа */}
      <div className="flex items-center justify-center px-4 pt-3">
        <div className="flex items-center gap-2 rounded-full border border-night-600 bg-night-800/80 px-3.5 py-1.5 text-xs font-medium text-zinc-300">
          <span
            className={`h-2 w-2 rounded-full ${
              active ? 'bg-accent-400 animate-pulse' : 'bg-zinc-600'
            }`}
          />
          {keyStatusText}
        </div>
      </div>

      {/* Чат */}
      <div className="no-scrollbar flex-1 overflow-y-auto px-4 py-4">
        {chat.length === 0 && (
          <div className="mt-8 flex flex-col items-center gap-3 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-night-800">
              <Mic size={32} className="text-accent-400" />
            </div>
            <p className="max-w-[260px] text-sm leading-relaxed text-zinc-500">
              Нажмите на кнопку ниже и говорите. Я ищу информацию в интернете, звоню и пишу сообщения по голосовой команде.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {chat.map((m) => (
            <div key={m.ts} className={`fade-up flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'rounded-br-md bg-sky2-500/90 text-white'
                    : m.role === 'error'
                      ? 'rounded-bl-md bg-red-500/15 text-red-300'
                      : 'rounded-bl-md bg-night-700 text-zinc-100'
                }`}
              >
                {m.role !== 'user' && (
                  <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-70">
                    {m.role === 'error' ? <AlertTriangle size={12} /> : <Bot size={12} />}
                    {m.role === 'error' ? 'Ошибка' : 'Ассистент'}
                  </span>
                )}
                {m.text}
              </div>
            </div>
          ))}
          {partial && state === 'listening' && (
            <div className="fade-up flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-sky2-500/40 px-4 py-2.5 text-sm italic text-sky2-400">
                {partial}
              </div>
            </div>
          )}
        </div>
        <div ref={chatEndRef} />
      </div>

      {/* Нижняя панель: состояние, микрофон, ввод */}
      <div className="border-t border-night-700 bg-night-900/95 px-4 pb-24 pt-3">
        <p className="mb-3 text-center text-xs font-medium text-zinc-400">
          {STATE_LABELS[state]}
        </p>

        <div className="flex items-end gap-3">
          <button
            onClick={active ? onStop : onStart}
            aria-label={active ? 'Остановить диалог' : 'Начать диалог'}
            className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
              state === 'listening'
                ? 'pulse-ring bg-accent-500 text-night-950'
                : state === 'thinking'
                  ? 'bg-amber-400 text-night-950'
                  : state === 'speaking'
                    ? 'bg-sky2-500 text-night-950'
                    : 'bg-night-700 text-accent-400'
            }`}
          >
            {state === 'thinking' ? (
              <Loader2 size={24} className="animate-spin" />
            ) : active ? (
              <Mic size={24} />
            ) : (
              <MicOff size={24} />
            )}
          </button>

          <div className="flex flex-1 items-end gap-2 rounded-2xl border border-night-600 bg-night-800 p-1.5 pl-4">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              placeholder="Напишите сообщение…"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none"
            />
            {state === 'speaking' && (
              <button
                onClick={onInterrupt}
                aria-label="Прервать озвучку"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 active:scale-90"
              >
                <VolumeX size={16} />
              </button>
            )}
            <button
              onClick={handleSubmit}
              aria-label="Отправить"
              disabled={!input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-500 text-night-950 transition active:scale-90 disabled:opacity-30"
            >
              <Send size={15} />
            </button>
          </div>
        </div>

        {state === 'speaking' && (
          <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-sky2-400">
            <Volume2 size={13} className="animate-pulse" />
            Говорите, чтобы прервать
          </div>
        )}
      </div>
    </div>
  );
}

