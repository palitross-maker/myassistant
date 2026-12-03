import { Camera, Camera as CameraIcon, Circle, Square, SwitchCamera, ZoomIn, ZoomOut, Video } from 'lucide-react';
import type { CameraState } from '../hooks/useCamera';

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>;
  state: CameraState;
  facing: 'environment' | 'user';
  zoom: number;
  recording: boolean;
  error: string | null;
  onSwitchCamera: () => void;
  onPhoto: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export default function CameraTab({
  videoRef,
  state,
  facing,
  zoom,
  recording,
  error,
  onSwitchCamera,
  onPhoto,
  onStartRecording,
  onStopRecording,
  onZoomIn,
  onZoomOut,
}: Props) {
  const on = state === 'on';

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full object-cover transition-transform ${!on && 'opacity-0'}`}
        style={{ transform: zoom > 1 ? `scale(${zoom})` : undefined, transformOrigin: 'center' }}
      />

      {/* Оверлей до включения */}
      {!on && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
          {state === 'starting' ? (
            <>
              <Camera size={40} className="animate-pulse text-accent-400" />
              <p className="text-sm text-zinc-400">Включаю камеру…</p>
            </>
          ) : (
            <>
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-night-800">
                <CameraIcon size={34} className="text-zinc-500" />
              </div>
              <p className="max-w-[280px] text-sm leading-relaxed text-zinc-500">
                {error ?? 'Включите камеру, чтобы снимать фото и видео голосовыми командами: «Сделай фото», «Начни запись», «Стоп запись», «Приблизь», «Отдали».'}
              </p>
            </>
          )}
        </div>
      )}

      {/* Верхняя панель */}
      {on && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-4">
          <div className="flex items-center gap-2 rounded-full bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
            <span className={`h-2 w-2 rounded-full ${recording ? 'animate-pulse bg-red-500' : 'bg-zinc-500'}`} />
            {recording ? 'Идёт запись' : facing === 'environment' ? 'Основная' : 'Фронтальная'}
            {zoom > 1 && <span className="text-zinc-300">· {zoom.toFixed(1)}x</span>}
          </div>
          <button
            onClick={onSwitchCamera}
            aria-label="Переключить камеру"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition active:scale-90"
          >
            <SwitchCamera size={20} />
          </button>
        </div>
      )}

      {/* Нижние кнопки */}
      {on && (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-8 pb-24 pt-8 [background:linear-gradient(to_top,rgba(0,0,0,0.7),transparent)]">
          <button
            onClick={onZoomOut}
            aria-label="Отдалить"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition active:scale-90"
          >
            <ZoomOut size={20} />
          </button>

          <button
            onClick={onPhoto}
            aria-label="Сделать фото"
            className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-4 border-white/80 bg-white/10 text-white backdrop-blur transition active:scale-90"
          >
            <CameraIcon size={28} />
          </button>

          <button
            onClick={recording ? onStopRecording : onStartRecording}
            aria-label={recording ? 'Остановить запись' : 'Начать запись'}
            className={`flex h-12 w-12 items-center justify-center rounded-full backdrop-blur transition active:scale-90 ${
              recording ? 'bg-red-500 text-white' : 'bg-white/15 text-white'
            }`}
          >
            {recording ? <Square size={18} fill="currentColor" /> : <Circle size={22} fill="currentColor" />}
          </button>
        </div>
      )}

      {/* Подсказка голосовых команд */}
      {on && !recording && (
        <div className="pointer-events-none absolute inset-x-0 bottom-36 flex justify-center">
          <div className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-[11px] text-zinc-300 backdrop-blur">
            <Video size={12} />
            Голос: «Сделай фото», «Начни запись», «Стоп запись», «Приблизь», «Отдали»
          </div>
        </div>
      )}
    </div>
  );
}

