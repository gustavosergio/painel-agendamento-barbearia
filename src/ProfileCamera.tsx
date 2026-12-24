import { useEffect, useRef, useState } from 'react';

export function ProfileCamera({ onPhoto }: { onPhoto: (photo: string) => void }) {
  const stream = useRef<MediaStream | null>(null);
  const request = useRef(0);
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    request.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (active && video.current) video.current.srcObject = stream.current;
  }, [active]);

  async function open() {
    const attempt = ++request.current;
    setError('');
    setPending(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Unavailable');
      const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (request.current !== attempt) {
        camera.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = camera;
      setActive(true);
    } catch (reason) {
      if (request.current !== attempt) return;
      setError(reason instanceof DOMException && reason.name === 'NotAllowedError'
        ? 'Permissão de câmera negada. Você pode liberar o acesso nas configurações do navegador.'
        : 'Não foi possível abrir a câmera. Você também pode escolher uma foto do aparelho.');
    } finally {
      if (request.current === attempt) setPending(false);
    }
  }

  function close() {
    request.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setActive(false);
    setPending(false);
  }

  function capture() {
    const preview = video.current;
    if (!preview?.videoWidth || !preview.videoHeight) {
      setError('Aguarde a imagem da câmera aparecer antes de tirar a foto.');
      return;
    }
    const size = Math.min(preview.videoWidth, preview.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) {
      setError('Não foi possível capturar a foto.');
      return;
    }
    context.drawImage(preview, (preview.videoWidth - size) / 2, (preview.videoHeight - size) / 2, size, size, 0, 0, 256, 256);
    onPhoto(canvas.toDataURL('image/jpeg', 0.85));
    setError('');
    close();
  }

  return <div className="grid gap-3">
    {active && <video ref={video} autoPlay muted playsInline aria-label="Prévia da câmera" className="aspect-square w-full max-w-64 rounded-xl bg-black object-cover" />}
    {pending && <p role="status">Aguardando a permissão do navegador…</p>}
    {error && <p role="alert" className="admin-alert">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {!active && !pending && <button type="button" className="rounded-lg border border-[#9e8053] px-3 py-2 text-sm" onClick={() => void open()}>Abrir câmera</button>}
      {active && <button type="button" className="admin-primary" onClick={capture}>Tirar foto</button>}
      {(active || pending) && <button type="button" className="rounded-lg border border-[#9e8053] px-3 py-2 text-sm" onClick={close}>Fechar câmera</button>}
    </div>
  </div>;
}
