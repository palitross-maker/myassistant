import { useCallback, useRef, useState } from 'react';
import { Bot, Camera, Settings2 } from 'lucide-react';
import AssistantTab from './components/AssistantTab';
import CameraTab from './components/CameraTab';
import SettingsTab from './components/SettingsTab';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import { useCamera } from './hooks/useCamera';

type Tab = 'assistant' | 'camera' | 'settings';

const TABS: Array<{ id: Tab; label: string; icon: typeof Bot }> = [
  { id: 'assistant', label: 'Ассистент', icon: Bot },
  { id: 'camera', label: 'Камера', icon: Camera },
  { id: 'settings', label: 'Настройки', icon: Settings2 },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('assistant');
  const cameraCmdResolver = useRef<((cmd: string) => void) | null>(null);

  const onCameraCommand = useCallback((cmd: string) => {
    cameraCmdResolver.current?.(cmd);
  }, []);

  const {
    state,
    chat,
    partial,
    keyStatusText,
    startSession,
    stopSession,
    sendText,
    stopSpeaking,
  } = useVoiceAssistant(onCameraCommand);

  const camera = useCamera(
    useCallback((text: string) => {
      // Озвучка подтверждений камеры через движок ассистента
      stopSpeaking();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      const voices = window.speechSynthesis.getVoices();
      const ru = voices.find((v) => v.lang.startsWith('ru'));
      if (ru) u.voice = ru;
      window.speechSynthesis.speak(u);
    }, [stopSpeaking])
  );

  // Передаём команды голосового ассистента в камеру
  cameraCmdResolver.current = camera.handleCommand;

  const handleCameraTabOpen = () => {
    setTab('camera');
  };

  return (
    <div className="mx-auto flex h-[100dvh] max-w-md flex-col bg-night-950 text-zinc-100">
      {/* Контент */}
      <main className="relative flex-1 overflow-hidden">
        <div className={`absolute inset-0 ${tab === 'assistant' ? '' : 'hidden'}`}>
          <AssistantTab
            state={state}
            chat={chat}
            partial={partial}
            keyStatusText={keyStatusText}
            onStart={startSession}
            onStop={stopSession}
            onSend={sendText}
            onInterrupt={stopSpeaking}
          />
        </div>
        <div className={`absolute inset-0 ${tab === 'camera' ? '' : 'hidden'}`}>
          <CameraTab
            videoRef={camera.videoRef}
            state={camera.state}
            facing={camera.facing}
            zoom={camera.zoom}
            recording={camera.recording}
            error={camera.error}
            onSwitchCamera={camera.switchCamera}
            onPhoto={camera.handleCommand.bind(null, 'фото')}
            onStartRecording={camera.handleCommand.bind(null, 'начни запись')}
            onStopRecording={camera.handleCommand.bind(null, 'стоп запись')}
            onZoomIn={camera.handleCommand.bind(null, 'приблизь')}
            onZoomOut={camera.handleCommand.bind(null, 'отдали')}
          />
        </div>
        <div className={`absolute inset-0 overflow-y-auto ${tab === 'settings' ? '' : 'hidden'}`}>
          <SettingsTab />
        </div>
      </main>

      {/* Нижняя навигация */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-md border-t border-night-700 bg-night-900/95 backdrop-blur-lg"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const activeTab = tab === id;
          return (
            <button
              key={id}
              onClick={id === 'camera' ? handleCameraTabOpen : () => setTab(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
                activeTab ? 'text-accent-400' : 'text-zinc-500'
              }`}
            >
              <Icon size={22} strokeWidth={activeTab ? 2.4 : 2} />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

