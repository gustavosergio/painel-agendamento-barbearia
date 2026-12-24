import { useId, useState, type CSSProperties, type ReactNode } from 'react';

export type FaceArea = 'hair' | 'beard' | 'brow' | 'bleach';

type FaceProps = {
  selected: Record<FaceArea, boolean>;
  onToggle: (area: FaceArea) => void;
};

function Target({ label, position, pressed, onClick, children }: {
  label: string;
  position: string;
  pressed: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={'face-target face-target-' + position}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
      <span className="face-target-label">
        {pressed && <span className="face-target-check" aria-hidden="true">✓</span>}
        {label}
      </span>
    </button>
  );
}

function Trim({ active, radius, children, cropped }: {
  active: boolean;
  radius: number;
  children: ReactNode;
  cropped: ReactNode;
}) {
  // Both masks meet at the blades, in the portrait's 440-unit viewBox.
  const id = useId();
  const offset = active ? radius : -radius;
  return (
    <g className="portrait-trim">
      <defs>
        <clipPath id={id + '-before'}>
          <rect x="220" width="440" height="450" style={{ transform: 'translateX(' + offset + 'px)' }} />
        </clipPath>
        <clipPath id={id + '-after'}>
          <rect x="-220" width="440" height="450" style={{ transform: 'translateX(' + offset + 'px)' }} />
        </clipPath>
      </defs>
      <g clipPath={'url(#' + id + '-before)'}>{children}</g>
      <g clipPath={'url(#' + id + '-after)'}>{cropped}</g>
    </g>
  );
}

function Scissors({ y, radius }: { y: number; radius: number }) {
  return (
    <g transform={'translate(220 ' + y + ')'}>
      <g className="portrait-scissors" style={{ '--travel': radius + 'px' } as CSSProperties}>
        <g transform="translate(-12 0)" strokeLinejoin="round">
          {[1, -1].map(side => (
            <g key={side} transform={'scale(1 ' + side + ')'}>
              <g className="portrait-blade">
                <circle cx="-19" cy="-10" r="7" fill="none" stroke="#ffcb68" strokeWidth="4" />
                <path d="M-14 -6 L0 -3 Q18 -2 32 6 Q14 6 0 3 L-15 -2Z" fill="#fff8e9" stroke="#533829" />
              </g>
            </g>
          ))}
          <circle r="3.5" fill="#ffca69" stroke="#392515" strokeWidth="1.5" />
        </g>
      </g>
    </g>
  );
}

export function ServiceFace({ selected, onToggle }: FaceProps) {
  const [fromMustache, setFromMustache] = useState(false);
  const { hair, beard, brow, bleach } = selected;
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
        <Trim active={hair} radius={110} cropped={
          <>
            <path className="portrait-hair" d="M144 209Q134 166 144 138C150 108 177 99 211 98Q258 91 283 113Q311 135 295 209L286 172L270 151Q225 165 177 156L154 174Z" />
            <path className="portrait-strand" d="M151 152Q165 129 202 133T270 115M163 132Q179 115 208 117T250 107M278 129L293 151" />
          </>
        }>
          <path className="portrait-hair" d="M140 223c-11-18-17-46-14-70-7-21 3-38 20-44 3-22 23-35 48-28 10-15 37-14 52-5 25-8 45 1 52 16 24 7 29 28 21 45 3 28-7 57-17 83l-8 14-4-46c-1-19-10-36-24-45-23 12-52 15-80 7-22 9-35 28-37 54l-3 30Z" />
          <path className="portrait-strand" d="M144 163c17-26 37-35 61-31 30 5 55-6 75-26m-118 15c10-15 29-23 47-20 16 3 29 1 43-7m-82 80c20-11 41-11 59-11 23 0 45-9 59-23" />
        </Trim>
        <Trim active={brow} radius={74} cropped={
          <g className="portrait-brow">
            <path d="M158 225L173 216Q186 214 201 219L199 223Q185 219 174 220Z" />
            <path d="M282 225L267 216Q254 214 239 219L241 223Q255 219 266 220Z" />
          </g>
        }>
          <g className="portrait-brow">
            <path d="M154 226c14-13 34-15 51-6l-3 7c-16-6-31-5-45 3Z" />
            <path d="M286 226c-14-13-34-15-51-6l3 7c16-6 31-5 45 3Z" />
          </g>
        </Trim>
        <g fill="none" stroke="#3a2720" strokeWidth="2.5" strokeLinecap="round">
          <path d="M159 242c12-9 27-9 38-1m84 1c-12-9-27-9-38-1m-25-6-8 29c5 6 15 7 22 1" />
          <path d="M208 272c7-2 16-2 23 0" />
        </g>
        <g fill="#211814"><circle cx="179" cy="242" r="4" /><circle cx="261" cy="242" r="4" /></g>
        <Trim active={beard} radius={58} cropped={
          <path className="portrait-mustache" d="M186 293Q205 277 220 284Q235 277 254 293L247 294Q230 288 220 292Q210 288 193 294Z" />
        }>
          <path className="portrait-mustache" d="M220 282c-15-8-27 1-37 8-5 3-9 3-13 3 9 8 21 6 31 1 8-4 14-4 19 0 5-4 11-4 19 0 10 5 22 7 31-1-4 0-8 0-13-3-10-7-22-16-37-8Z" />
        </Trim>
        <Trim active={beard} radius={94} cropped={
          <>
            <path className="portrait-beard" d="M143 268Q158 326 215 329H225Q282 326 297 268Q293 327 246 358Q220 375 194 358Q147 327 143 268Z" />
            <path className="portrait-strand" d="M176 321Q220 365 264 321M203 349Q220 360 237 349" />
          </>
        }>
          <path className="portrait-beard" d="M144 258c4 16 9 32 24 46 12 11 25 14 40 15h24c15-1 28-4 40-15 15-14 20-30 24-46l8 25c-3 50-28 87-84 105-56-18-81-55-84-105Z" />
          <path d="M158 294c7 20 17 33 30 42m94-42c-7 20-17 33-30 42m-62 16c13 11 21 14 30 17 9-3 17-6 30-17" className="portrait-strand" />
        </Trim>
        <path d="M205 304c11 3 20 3 30 0" fill="none" stroke="#502c26" strokeWidth="2" strokeLinecap="round" />
        <path d="M91 431c14-16 37-29 62-36m196 36c-14-16-37-29-62-36" fill="none" stroke="#6d5542" strokeWidth="2" />
        {hair && <Scissors y={109} radius={110} />}
        {brow && <Scissors y={221} radius={74} />}
        {beard && (fromMustache
          ? <Scissors y={289} radius={58} />
          : <Scissors y={354} radius={94} />)}
      </svg>
      <Target label="Platinado" position="bleach" pressed={bleach} onClick={() => onToggle('bleach')}>
        <svg viewBox="0 0 44 44" className="face-tool" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 20h23l-3 13H11Zm1 4h21M15 33h10m-5-14L32 8l4 4-9 9m5-13 3-3 4 4-3 3" />
          <path d="M5 14h6m-3-3v6m30 10v8m-4-4h8" />
        </svg>
      </Target>
      <Target label="Cabelo" position="hair" pressed={hair} onClick={() => onToggle('hair')} />
      <Target label="Sobrancelha" position="brow" pressed={brow} onClick={() => onToggle('brow')} />
      <Target label="Bigode" position="mustache" pressed={beard} onClick={() => { setFromMustache(true); onToggle('beard'); }} />
      <Target label="Barba" position="beard" pressed={beard} onClick={() => { setFromMustache(false); onToggle('beard'); }} />
    </div>
  );
}
