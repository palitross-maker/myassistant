import { useCallback, useEffect, useRef, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type CameraState = 'off' | 'starting' | 'on';

export function useCamera(onVoiceFeedback: (text: string) => void) {
  const [state, setState] = useState<CameraState>('off');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [zoom, setZoom] = useState(1);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const zoomRef = useRef(1);
  const facingRef = useRef<'environment' | 'user'>('environment');
  const feedbackRef = useRef(onVoiceFeedback);
  feedbackRef.current = onVoiceFeedback;

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setState('off');
    setRecording(false);
    setZoom(1);
    zoomRef.current = 1;
  }, []);

  const start = useCallback(
    async (mode: 'environment' | 'user' = facingRef.current) => {
      setState('starting');
      setError(null);
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        streamRef.current = stream;
        facingRef.current = mode;
        setFacing(mode);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setState('on');
        applyZoom(1);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setError(`Не удалось включить камеру: ${msg}`);
        setState('off');
      }
    },
    []
  );

  const switchCamera = useCallback(() => {
    const next = facingRef.current === 'environment' ? 'user' : 'environment';
    facingRef.current = next;
    if (state === 'on') void start(next);
    else setFacing(next);
  }, [state, start]);

  function applyZoom(z: number) {
    const clamped = Math.min(5, Math.max(1, z));
    zoomRef.current = clamped;
    setZoom(clamped);
    const track = streamRef.current?.getVideoTracks()[0];
    if (track) {
      const caps: any = track.getCapabilities?.();
      if (caps?.zoom) {
        const val = Math.min(caps.zoom.max, Math.max(caps.zoom.min, clamped * (caps.zoom.max / 3)));
        track.applyConstraints({ advanced: [{ zoom: val }] } as any).catch(() => undefined);
        return;
      }
    }
    // Цифровой зум через CSS-трансформацию
    if (videoRef.current) {
      videoRef.current.style.transform = `scale(${clamped})`;
    }
  }

  const zoomIn = useCallback(() => {
    applyZoom(zoomRef.current + 0.5);
    feedbackRef.current('Приближаю');
  }, []);

  const zoomOut = useCallback(() => {
    applyZoom(zoomRef.current - 0.5);
    feedbackRef.current('Отдаляю');
  }, []);

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video || state !== 'on') {
      feedbackRef.current('Камера не включена');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Учитываем цифровой зум при снятии кадра
    if (zoomRef.current > 1) {
      const sw = canvas.width / zoomRef.current;
      const sh = canvas.height / zoomRef.current;
      ctx.drawImage(video, (canvas.width - sw) / 2, (canvas.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `photo_${Date.now()}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      feedbackRef.current('Фото готово');
    }, 'image/jpeg', 0.92);
  }, [state]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || state !== 'on') {
      feedbackRef.current('Камера не включена');
      return;
    }
    try {
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `video_${Date.now()}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setRecording(false);
        feedbackRef.current('Запись сохранена');
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
      feedbackRef.current('Запись пошла');
    } catch (e) {
      feedbackRef.current('Не удалось начать запись');
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [state]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      feedbackRef.current('Запись не идёт');
    }
  }, []);

  // Голосовые команды камеры
  const handleCommand = useCallback(
    (cmd: string) => {
      if (/фото|снимок/.test(cmd)) capturePhoto();
      else if (/начни запись|запиши/.test(cmd)) startRecording();
      else if (/стоп|останови/.test(cmd)) stopRecording();
      else if (/приблиз/.test(cmd)) zoomIn();
      else if (/отдал/.test(cmd)) zoomOut();
    },
    [capturePhoto, startRecording, stopRecording, zoomIn, zoomOut]
  );

  useEffect(() => stop, [stop]);

  return {
    videoRef,
    state,
    facing,
    zoom,
    recording,
    error,
    start,
    stop,
    switchCamera,
    handleCommand,
  };
}

