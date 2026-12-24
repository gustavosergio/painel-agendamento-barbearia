import type { ReactNode } from 'react';

export type FaceArea = 'hair' | 'beard' | 'brow' | 'bleach' | 'maintenance';

type FaceProps = {
  selected: Record<FaceArea, boolean>;
  showMaintenance: boolean;
  onToggle: (area: FaceArea) => void;
};

function Target({ label, position, pressed, disabled, onClick, children }: {
  label: string;
  position: string;
  pressed: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={'face-target face-target-' + position}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      <span className="face-target-label">{label}</span>
    </button>
  );
}

export function ServiceFace({ selected, showMaintenance, onToggle }: FaceProps) {
  const { hair, beard, brow, bleach, maintenance } = selected;
  return (
    <div className="face-canvas" aria-label="Áreas do rosto e modos de serviço" role="group">
      <svg
        className="face-illustration"
        viewBox="0 0 440 450"
        aria-hidden="true"
        data-hair={hair}
        data-beard={beard}
        data-brow={brow}
        data-bleach={bleach}
      >
        <defs>
          <linearGradient id="portrait-skin" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#ae7956" />
            <stop offset="1" stopColor="#68442f" />
          </linearGradient>
          <linearGradient id="portrait-cape" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#42372d" />
            <stop offset="1" stopColor="#1b1815" />
          </linearGradient>
        </defs>
        <circle cx="220" cy="231" r="175" fill="#241d17" stroke="#6a4d32" />
        <circle cx="220" cy="231" r="162" fill="none" stroke="#4e3926" strokeDasharray="1 7" />
        <path d="M49 431c18-44 61-57 132-69h78c71 12 114 25 132 69Z" fill="url(#portrait-cape)" stroke="#7c604a" strokeWidth="2" />
        <path d="M182 333h76l9 49c-15 17-31 23-47 23s-32-6-47-23Z" fill="#765039" stroke="#a57757" strokeWidth="2" />
        <path d="M143 227c-17-11-32 0-27 25 3 15 14 27 29 29m152-54c17-11 32 0 27 25-3 15-14 27-29 29" fill="#8a5b41" stroke="#bc8863" strokeWidth="2" />
        <path d="M145 165c3-40 28-67 75-67s72 27 75 67l4 83c0 38-11 75-37 98-16 15-28 21-42 21s-26-6-42-21c-26-23-37-60-37-98Z" fill="url(#portrait-skin)" stroke="#b9835e" strokeWidth="2" />
        <path className="portrait-hair" d="M140 223c-11-18-17-46-14-70-7-21 3-38 20-44 3-22 23-35 48-28 10-15 37-14 52-5 25-8 45 1 52 16 24 7 29 28 21 45 3 28-7 57-17 83l-8 14-4-46c-1-19-10-36-24-45-23 12-52 15-80 7-22 9-35 28-37 54l-3 30Z" />
        <path className="portrait-strand" d="M144 163c17-26 37-35 61-31 30 5 55-6 75-26m-118 15c10-15 29-23 47-20 16 3 29 1 43-7m-82 80c20-11 41-11 59-11 23 0 45-9 59-23" />
        <g className="portrait-brow">
          <path d="M154 226c14-13 34-15 51-6l-3 7c-16-6-31-5-45 3Z" />
          <path d="M286 226c-14-13-34-15-51-6l3 7c16-6 31-5 45 3Z" />
        </g>
        <g fill="none" stroke="#3a2720" strokeWidth="2.5" strokeLinecap="round">
          <path d="M159 242c12-9 27-9 38-1m84 1c-12-9-27-9-38-1m-25-6-8 29c5 6 15 7 22 1" />
          <path d="M208 272c7-2 16-2 23 0" />
        </g>
        <g fill="#211814"><circle cx="179" cy="242" r="4" /><circle cx="261" cy="242" r="4" /></g>
        <path className="portrait-mustache" d="M220 282c-15-8-27 1-37 8-5 3-9 3-13 3 9 8 21 6 31 1 8-4 14-4 19 0 5-4 11-4 19 0 10 5 22 7 31-1-4 0-8 0-13-3-10-7-22-16-37-8Z" />
        <path className="portrait-beard" d="M144 258c4 16 9 32 24 46 12 11 25 14 40 15h24c15-1 28-4 40-15 15-14 20-30 24-46l8 25c-3 50-28 87-84 105-56-18-81-55-84-105Z" />
        <path d="M158 294c7 20 17 33 30 42m94-42c-7 20-17 33-30 42m-62 16c13 11 21 14 30 17 9-3 17-6 30-17" className="portrait-strand" />
        <path d="M205 304c11 3 20 3 30 0" fill="none" stroke="#502c26" strokeWidth="2" strokeLinecap="round" />
        <path d="M91 431c14-16 37-29 62-36m196 36c-14-16-37-29-62-36" fill="none" stroke="#6d5542" strokeWidth="2" />
      </svg>
      <Target label="Platinado" position="bleach" pressed={bleach} disabled={maintenance} onClick={() => onToggle('bleach')}>
        <svg viewBox="0 0 44 44" className="face-tool" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 20h23l-3 13H11Zm1 4h21M15 33h10m-5-14L32 8l4 4-9 9m5-13 3-3 4 4-3 3" />
          <path d="M5 14h6m-3-3v6m30 10v8m-4-4h8" />
        </svg>
      </Target>
      {showMaintenance && <Target label="Manutenção" position="maintenance" pressed={maintenance} onClick={() => onToggle('maintenance')}>
        <svg viewBox="0 0 44 44" className="face-tool" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 11v6m5-8v8m5-9v9m5-8v8m5-6v6M10 17h24v5H10Zm3 5 3 13h12l3-13m-12 5h6m-5 8v4m4-4v4" />
        </svg>
      </Target>}
      <Target label="Cabelo" position="hair" pressed={hair} onClick={() => onToggle('hair')} />
      <Target label="Sobrancelha" position="brow" pressed={brow} disabled={maintenance} onClick={() => onToggle('brow')} />
      <Target label="Bigode" position="mustache" pressed={beard} onClick={() => onToggle('beard')} />
      <Target label="Barba" position="beard" pressed={beard} onClick={() => onToggle('beard')} />
    </div>
  );
}
