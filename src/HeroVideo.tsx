import { useEffect, useRef, useState } from 'react';

const motionPreference = '(prefers-reduced-motion: reduce)';
const defaultSources = [
  { src: '/videos/hero-v1.webm', type: 'video/webm' },
  { src: '/videos/hero-v1.mp4', type: 'video/mp4' }
];

export function HeroVideo({ poster = '/videos/hero-poster.jpg', sources = defaultSources }: {
  poster?: string;
  sources?: { src: string; type: string }[];
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(() => matchMedia(motionPreference).matches);
  const [hasFrame, setHasFrame] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const media = matchMedia(motionPreference);
    function update(event: MediaQueryListEvent) {
      setReduced(event.matches);
      if (event.matches) setHasFrame(false);
    }
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  function togglePlayback() {
    const element = video.current;
    if (!element) return;
    if (element.paused) void element.play().catch(() => setPlaying(false));
    else element.pause();
  }

  return (
    <figure className="hero-film">
      <img src={poster} alt="Fachada de vidro da TF Barber Truck no Terraço Rosarinho | Posto Formula" width={480} height={854} fetchPriority="high" />
      {!reduced && sources.length > 0 && (
        <video
          ref={video}
          className={hasFrame ? 'hero-film-video is-ready' : 'hero-film-video'}
          aria-hidden="true"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster}
          onPlaying={() => { setHasFrame(true); setPlaying(true); }}
          onPause={() => setPlaying(false)}
          onError={() => { setHasFrame(false); setPlaying(false); }}
        >
          {sources.map(({ src, type }) => <source key={src} src={src} type={type} />)}
        </video>
      )}
      {!reduced && hasFrame && (
        <button
          className="hero-film-control"
          type="button"
          aria-label={playing ? 'Pausar vídeo' : 'Reproduzir vídeo'}
          onClick={togglePlayback}
        >
          <span className={playing ? 'hero-film-icon is-pause' : 'hero-film-icon is-play'} aria-hidden="true" />
        </button>
      )}
    </figure>
  );
}
