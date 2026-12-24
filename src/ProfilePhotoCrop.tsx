import { useEffect, useRef, useState, type ReactNode } from 'react';

const settings = [
  { key: 'zoom', label: 'Zoom', min: 100, max: 300, initial: 100 },
  { key: 'horizontal', label: 'Posição horizontal', min: 0, max: 100, initial: 50 },
  { key: 'vertical', label: 'Posição vertical', min: 0, max: 100, initial: 50 },
] as const;
const initialCrop = { zoom: 100, horizontal: 50, vertical: 50 };

export function ProfilePhotoCrop({ photo, fallback, busy, onSave, onDiscard }: {
  photo: File | HTMLCanvasElement;
  fallback: ReactNode;
  busy: boolean;
  onSave: (jpeg: string) => Promise<void>;
  onDiscard: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<ImageBitmap | HTMLCanvasElement | null>(null);
  const [crop, setCrop] = useState(initialCrop);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!(photo instanceof File)) {
      setSource(photo);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 10 * 1024 * 1024) {
      setError('Escolha uma imagem JPG, PNG ou WebP de até 10 MB.');
      return;
    }
    let cancelled = false;
    let image: ImageBitmap | undefined;
    void createImageBitmap(photo).then((bitmap) => {
      if (cancelled) {
        bitmap.close();
        return;
      }
      image = bitmap;
      setSource(bitmap);
    }).catch(() => { if (!cancelled) setError('Não foi possível abrir esta foto.'); });
    return () => { cancelled = true; image?.close(); };
  }, [photo]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!source || !context) return;
    const size = Math.min(source.width, source.height) * 100 / crop.zoom;
    const x = (source.width - size) * crop.horizontal / 100;
    const y = (source.height - size) * crop.vertical / 100;
    context.fillStyle = '#211c17';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(source, x, y, size, size, 0, 0, 256, 256);
  }, [source, crop]);

  return <div className="grid gap-3">
    <span className="admin-avatar admin-avatar-large relative">
      {fallback}
      <canvas ref={canvas} width={256} height={256} role="img" aria-label="Prévia do enquadramento"
        hidden={!source} className="absolute inset-0 h-full w-full" />
    </span>
    {photo instanceof File && <p className="admin-muted break-all">{photo.name}</p>}
    {error && <p role="alert" className="admin-alert">{error}</p>}
    {!source && !error && <p role="status">Preparando prévia…</p>}
    {source && <fieldset className="grid max-w-md gap-3">
      <legend className="mb-2 font-semibold">Ajustar enquadramento</legend>
      {settings.map(({ key, label, min, max }) => {
        const locked = key !== 'zoom' && crop.zoom === 100 &&
          (key === 'horizontal' ? source.width <= source.height : source.height <= source.width);
        return <label key={key} className="admin-crop-control">
          {label}
          <input type="range" min={min} max={max} value={crop[key]} disabled={locked || busy}
            aria-valuetext={crop[key] + '%'}
            onChange={(event) => setCrop({ ...crop, [key]: event.currentTarget.valueAsNumber })} />
        </label>;
      })}
      <button className="justify-self-start underline" type="button" disabled={busy} onClick={() => setCrop(initialCrop)}>
        Centralizar e restaurar zoom
      </button>
    </fieldset>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="admin-primary" disabled={!source || busy}
        onClick={() => { if (canvas.current) void onSave(canvas.current.toDataURL('image/jpeg', 0.85)); }}>
        Salvar foto
      </button>
      <button type="button" className="rounded-lg border border-[#9e8053] px-3 py-2 text-sm" disabled={busy}
        onClick={onDiscard}>{photo instanceof File ? 'Limpar seleção' : 'Descartar foto'}</button>
    </div>
  </div>;
}
