export function HandTornDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`w-full h-px bg-gradient-to-r from-transparent via-slate-900/14 to-transparent ${className}`}
    />
  );
}

export function CinnabarSeal({
  textTop = 'HUM',
  textBottom = 'ANITY',
  size = 'md',
}: {
  textTop?: string;
  textBottom?: string;
  size?: 'sm' | 'md';
}) {
  const dim =
    size === 'sm'
      ? 'w-10 h-10 text-[9px] leading-tight'
      : 'w-12 h-12 text-[10px] leading-tight';
  return (
    <div
      aria-hidden="true"
      className={`cinnabar-seal inline-flex flex-col items-center justify-center font-archive-mono tracking-[0.14em] font-medium select-none shrink-0 rounded-[8px] ${dim}`}
    >
      <span>{textTop}</span>
      <span>{textBottom}</span>
    </div>
  );
}

export function VoiceWaveStrip({ bars }: { bars: number[] }) {
  return (
    <div
      className="flex items-end gap-1.5 h-16 px-4 py-3 glass-tray"
      aria-label="声音波形轮廓"
    >
      {bars.map((val, index) => (
        <span
          key={index}
          className="flex-1 bg-slate-500/70 rounded-[2px]"
          style={{ height: `${Math.max(12, Math.min(100, val))}%` }}
        />
      ))}
    </div>
  );
}
