import type { EraCategory, HumanCreation } from '../types/archive';
import { ERA_METADATA, MEDIUM_LABELS } from '../utils/archiveExport';
import { formatShortHash } from '../utils/blockchain';
import { HandTornDivider } from './PaperMarks';

interface TimelineViewProps {
  creations: HumanCreation[];
  onSelectCreation: (creation: HumanCreation) => void;
  onOpenStudio: () => void;
}

const ORDERED_ERAS: EraCategory[] = ['ancient', 'manuscript', 'contemporary', 'future'];

export function TimelineView({
  creations,
  onSelectCreation,
  onOpenStudio,
}: TimelineViewProps) {
  return (
    <div className="max-w-[1040px] mx-auto px-5 md:px-8 pt-10 pb-20 space-y-12">
      <header className="space-y-4 max-w-2xl">
        <p className="text-xs tracking-[0.18em] text-[#736A60]">
          编年陈列 · 跨越三万年的精神微光
        </p>
        <h1 className="font-hand text-5xl text-[#1E1B18] leading-tight">
          人类创作的时间长河
        </h1>
        <p className="text-[15.5px] leading-[1.85] text-[#433D37]">
          从洞穴壁上吹绘的红赭石，到失控晕开的生宣废纸，再到今天写给 2150 年陌生人的信件。沿着时间的褶皱慢慢往下走，你会发现每一代人都在做同一件事——证明自己曾真实感受过这个世界。
        </p>
      </header>

      <HandTornDivider />

      <div className="space-y-14">
        {ORDERED_ERAS.map((eraKey, chapterIdx) => {
          const meta = ERA_METADATA[eraKey];
          const items = creations.filter((c) => c.era === eraKey);

          return (
            <section
              key={eraKey}
              aria-labelledby={`era-chapter-${eraKey}`}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10"
            >
              {/* Chapter Index Column */}
              <div className="md:col-span-4 space-y-2 md:sticky md:top-24 self-start">
                <p className="font-archive-mono text-xs text-[#9A3412]">
                  0{chapterIdx + 1}. {meta.span}
                </p>
                <h2
                  id={`era-chapter-${eraKey}`}
                  className="font-hand text-3xl text-[#1E1B18]"
                >
                  {meta.label}
                </h2>
                <p className="text-xs text-[#6B6258] leading-relaxed">{meta.subtitle}</p>
              </div>

              {/* Chronological Entries */}
              <div className="md:col-span-8 space-y-5">
                {items.length === 0 ? (
                  <div className="paper-sheet-xuan border border-[#D6CEBE] p-6 space-y-3">
                    <p className="text-sm text-[#575049]">这一时期目前尚无记录。</p>
                    <button
                      type="button"
                      onClick={onOpenStudio}
                      className="text-xs text-[#9A3412] underline cursor-pointer"
                    >
                      为这一年代落笔留痕
                    </button>
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectCreation(item)}
                      className="w-full text-left paper-sheet-xuan border border-[#D6CEBE] p-6 hover:border-[#9A3412] transition-colors flex flex-col sm:flex-row gap-5 cursor-pointer"
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-32 h-36 sm:h-28 object-cover border border-[#D6CEBE] shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#736A60]">
                          <span>
                            {item.eraLabel} · {MEDIUM_LABELS[item.medium]}
                          </span>
                          <span className="font-archive-mono">
                            {item.accessionNumber} · {formatShortHash(item.proof.blockHash, 6, 4)}
                          </span>
                        </div>
                        <h3 className="font-hand text-2xl text-[#1E1B18]">{item.title}</h3>
                        <p className="text-sm text-[#433D37] leading-relaxed line-clamp-2">
                          {item.excerpt}
                        </p>
                        <p className="text-xs text-[#736A60] pt-1">
                          署名：{item.authorName}
                          {item.location ? ` · ${item.location}` : ''}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
