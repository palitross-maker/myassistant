import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, KeyStatus } from '../lib/llm';
import { askLlm, keyStatusText } from '../lib/llm';
import { needsWebSearch, webSearch } from '../lib/tavily';
import { detectPhoneCommand, sendMacroDroid } from '../lib/macrodroid';
import { loadSettings, parseKeys, providerOf } from '../lib/settings';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface ChatEntry {
  role: 'user' | 'assistant' | 'error';
  text: string;
  ts: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function getRecognitionCtor(): any | null {
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoiceAssistant(onCameraCommand?: (cmd: string) => void) {
  const [state, setState] = useState<VoiceState>('idle');
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [keyStatus, setKeyStatus] = useState<KeyStatus | null>(null);
  const [partial, setPartial] = useState('');

  const runningRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const shouldListenRef = useRef(false);
  const speakingRef = useRef(false);
  const settingsRef = useRef(loadSettings());
  const interruptedRef = useRef(false);
  const onCameraCommandRef = useRef(onCameraCommand);
  onCameraCommandRef.current = onCameraCommand;

  const addChat = useCallback((entry: Omit<ChatEntry, 'ts'>) => {
    setChat((c) => [...c.slice(-60), { ...entry, ts: Date.now() }]);
  }, []);

  /* ---------- Озвучка ---------- */

  const stopSpeaking = useCallback(() => {
    speakingRef.current = false;
    window.speechSynthesis.cancel();
  }, []);

  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      stopSpeaking();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      u.rate = 1.05;
      u.pitch = 1;
      const voices = window.speechSynthesis.getVoices();
      const ru = voices.find((v) => v.lang.startsWith('ru'));
      if (ru) u.voice = ru;
      u.onstart = () => {
        speakingRef.current = true;
        setState('speaking');
      };
      u.onend = () => {
        speakingRef.current = false;
        onEnd?.();
      };
      u.onerror = () => {
        speakingRef.current = false;
        onEnd?.();
      };
      window.speechSynthesis.speak(u);
    },
    [stopSpeaking]
  );

  /* ---------- Распознавание ---------- */

  const startListening = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      addChat({ role: 'error', text: 'Распознавание речи не поддерживается этим браузером. Используйте Chrome на Android.' });
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch { /* noop */ }
      recognitionRef.current = null;
    }

    const rec = new Ctor();
    rec.lang = 'ru-RU';
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event: any) => {
      let finalText = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setPartial(interim || finalText);
      const heard = finalText.trim();
      if (heard) {
        setPartial('');
        interruptedRef.current = true;
        stopSpeaking(); // новая речь мгновенно прерывает озвучку
        void handleCommand(heard);
      }
    };

    rec.onerror = (event: any) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        addChat({ role: 'error', text: 'Нет доступа к микрофону. Разрешите его в настройках браузера.' });
        shouldListenRef.current = false;
        setState('idle');
      }
    };

    rec.onend = () => {
      // Перезапускаем цикл, пока режим диалога активен
      if (shouldListenRef.current) {
        setTimeout(() => {
          if (shouldListenRef.current) {
            try {
              rec.start();
            } catch { /* noop */ }
          }
        }, 300);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch { /* noop */ }
  }, [addChat, stopSpeaking]);

  /* ---------- Обработка команды ---------- */

  const handleCommand = useCallback(
    async (text: string) => {
      const s = settingsRef.current;

      // Голосовые команды камеры (работают и когда камера активна)
      const camCmd = text.toLowerCase();
      if (
        /^(сделай фото|фото|сделай снимок|сними фото)$/.test(camCmd) ||
        /^(начни запись|начни запись видео|запиши видео)$/.test(camCmd) ||
        /^(стоп запись|останови запись|закончить запись)$/.test(camCmd) ||
        /^(приблизь|отдали|отдали картинку|отдал)$/.test(camCmd)
      ) {
        onCameraCommandRef.current?.(camCmd);
        return;
      }

      addChat({ role: 'user', text });
      setState('thinking');

      // Команды MacroDroid: позвонить / написать сообщение
      const phone = detectPhoneCommand(text);
      if (phone) {
        const res = await sendMacroDroid(s.webhookUrl, phone);
        const confirmText = res.ok
          ? phone.action === 'call'
            ? `Звоню ${phone.contact ?? ''}`
            : `Отправляю сообщение ${phone.contact ?? ''}`
          : `Не удалось отправить команду: ${res.error}`;
        addChat({ role: 'assistant', text: confirmText });
        speak(confirmText);
        return;
      }

      const llmKeys = parseKeys(s.llmKeys, '').filter((k) => providerOf(k));
      const tavilyKeys = parseKeys(s.tavilyKeys, 'tvly-');

      const messages: ChatMessage[] = [
        { role: 'system', content: s.systemPrompt },
      ];

      // Умный поиск: сначала Tavily, затем результат — в контекст модели
      if (needsWebSearch(text)) {
        const search = await webSearch(text, tavilyKeys);
        if (search.ok) {
          setKeyStatus(search.status ?? null);
          messages.push({
            role: 'system',
            content: `Результаты поиска в интернете по запросу «${text}»:\n\n${search.text}\n\nИспользуй эти данные для ответа.`,
          });
        } else {
          addChat({ role: 'error', text: `Ошибка поиска: ${search.error}` });
          messages.push({ role: 'system', content: `Поиск не удался: ${search.error}. Ответь без свежих данных.` });
        }
      }

      messages.push({ role: 'user', content: text });

      const result = await askLlm(messages, llmKeys, s.groqModel);
      setKeyStatus(result.status ?? null);

      if (result.ok) {
        addChat({ role: 'assistant', text: result.text });
        speak(result.text);
      } else {
        addChat({ role: 'error', text: `Ошибка API: ${result.error}` });
        speak('Произошла ошибка при обращению к нейросети');
        setState('listening');
      }
    },
    [addChat, speak]
  );

  /* ---------- Публичное API ---------- */

  const startSession = useCallback(() => {
    settingsRef.current = loadSettings();
    if (!getRecognitionCtor()) {
      addChat({ role: 'error', text: 'Распознавание речи не поддерживается. Используйте Chrome на Android.' });
      return;
    }
    shouldListenRef.current = true;
    setState('listening');
    startListening();
    addChat({ role: 'assistant', text: 'Диалог запущен. Слушаю вас…' });
  }, [addChat, startListening]);

  const stopSession = useCallback(() => {
    shouldListenRef.current = false;
    stopSpeaking();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch { /* noop */ }
    }
    setState('idle');
    setPartial('');
  }, [stopSpeaking]);

  const sendText = useCallback(
    (text: string) => {
      settingsRef.current = loadSettings();
      stopSpeaking();
      void handleCommand(text);
    },
    [handleCommand, stopSpeaking]
  );

  useEffect(() => {
    // Прогрев списка голосов
    window.speechSynthesis.getVoices();
  }, []);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch { /* noop */ }
      window.speechSynthesis.cancel();
    };
  }, []);

  return {
    state,
    chat,
    partial,
    keyStatus,
    keyStatusText: keyStatusText(keyStatus),
    startSession,
    stopSession,
    sendText,
    stopSpeaking,
  };
}

