import { useState } from 'react';
import { Bookmark, Heart, Search, ShieldCheck, X } from 'lucide-react';
import type { CreationMedium, EraCategory, HumanCreation } from '../types/archive';
import { ERA_METADATA, MEDIUM_LABELS, filterCreations } from '../utils/archiveExport';
import { formatShortHash } from '../utils/blockchain';
import { CinnabarSeal, HandTornDivider, VoiceWaveStrip } from './PaperMarks';

interface ArchiveGalleryProps {
  creations: HumanCreation[];
  bookmarkedIds: Set<string>;
  resonatedIds: Set<string>;
  onSelectCreation: (creation: HumanCreation) => void;
  onOpenStudio: () => void;
  onGoToTimeline: () => void;
  onToggleBookmark: (id: string) => void;
  onResonate: (id: string) => void;
}

const ERA_FILTERS: { id: EraCategory | 'all'; label: string }[] = [
  { id: 'all', label: '全部年代' },
  { id: 'ancient', label: '远古回响' },
  { id: 'manuscript', label: '手稿年代' },
  { id: 'contemporary', label: '此刻心跳' },
  { id: 'future', label: '致未来书' },
];

const MEDIUM_FILTERS: { id: CreationMedium | 'all'; label: string }[] = [
  { id: 'all', label: '全部媒介' },
  { id: 'monologue', label: '手写独白' },
  { id: 'sketch', label: '随手涂鸦' },
  { id: 'voice', label: '声音留痕' },
  { id: 'artifact', label: '实物图文' },
];

const TILT_CLASSES = [
  'organic-tilt-1',
  'organic-tilt-2',
  'organic-tilt-3',
  'organic-tilt-4',
];

function getPaperClass(style: HumanCreation['paperStyle']): string {
  if (style === 'kraft') return 'paper-sheet-kraft';
  if (style === 'stone') return 'paper-sheet-stone';
  return 'paper-sheet-xuan';
}

export function ArchiveGallery({
  creations,
  bookmarkedIds,
  resonatedIds,
  onSelectCreation,
  onOpenStudio,
  onGoToTimeline,
  onToggleBookmark,
  onResonate,
}: ArchiveGalleryProps) {
  const [selectedEra, setSelectedEra] = useState<EraCategory | 'all'>('all');
  const [selectedMedium, setSelectedMedium] = useState<CreationMedium | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const leadCreation =
    creations.find((c) => c.id === 'seed-cave-handprints') ?? creations[0];

  const filtered = filterCreations(creations, {
    era: selectedEra,
    medium: selectedMedium,
    searchQuery,
  });

  const latestHeight = creations.reduce(
    (max, item) => Math.max(max, item.proof.blockIndex),
    0
  );

  const hasActiveFilter =
    selectedEra !== 'all' || selectedMedium !== 'all' || searchQuery.trim().length > 0;

  return (
    <div id="top" className="max-w-[1200px] mx-auto px-5 md:px-8 pt-8 pb-20">
      {/* Exhibition Hero — 2-column balanced asymmetric split */}
      <section aria-labelledby="hero-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between py-2 space-y-6">
          <div className="space-y-5">
            <p className="font-archive-mono text-xs tracking-[0.16em] text-slate-500 uppercase">
              HUMANITY ARCHIVE · 30,000 BCE — ∞
            </p>
            <h1
              id="hero-heading"
              className="font-hand text-5xl sm:text-6xl leading-[1.15] text-slate-900"
            >
              粗糙，
              <br />
              却滚烫地活着
            </h1>
            <p className="text-[15.5px] leading-[1.85] text-slate-600 max-w-prose">
              这里收藏人类在漫长历史长河与未来中留下的真实痕迹——洞壁手印、失手的墨迹、凌晨三点颤抖的独白，以及写给百年后的涂鸦。每一份真挚表达都可封装为开放数字档案，并刻入可验证的去中心化哈希链中。
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenStudio}
              className="glass-action-primary px-6 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              留下一份手迹
            </button>
            <button
              type="button"
              onClick={onGoToTimeline}
              className="glass-action-secondary px-5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              回到星图地球
            </button>
          </div>
        </div>

        {/* Right Lead Exhibition Frame */}
        {leadCreation && (
          <div className="lg:col-span-7 flex">
            <button
              type="button"
              onClick={() => onSelectCreation(leadCreation)}
              aria-label={`阅读馆藏序言：${leadCreation.title}`}
              className="group relative w-full text-left overflow-hidden rounded-[16px] border border-slate-900/12 shadow-[0_14px_36px_rgba(15,23,42,0.10)] bg-slate-900 min-h-[300px] lg:min-h-[380px] cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-4"
            >
              {leadCreation.imageUrl && !failedImages[leadCreation.id] ? (
                <img
                  src={leadCreation.imageUrl}
                  alt={leadCreation.imageCaption ?? leadCreation.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [leadCreation.id]: true }))
                  }
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-10 bg-slate-800 text-white">
                  <span className="font-hand text-3xl">{leadCreation.title}</span>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
              />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 flex items-end justify-between gap-4">
                <div className="space-y-1.5 max-w-xl">
                  <p className="text-xs text-slate-200/85 font-archive-mono">
                    {leadCreation.accessionNumber} · {leadCreation.eraLabel} · {leadCreation.authorName}
                  </p>
                  <h2 className="font-hand text-3xl sm:text-4xl text-white leading-tight">
                    {leadCreation.title}
                  </h2>
                  <p className="text-sm text-slate-200/90 line-clamp-2 leading-relaxed">
                    {leadCreation.excerpt}
                  </p>
                </div>
                <div className="hidden sm:block shrink-0">
                  <CinnabarSeal size="sm" />
                </div>
              </div>
            </button>
          </div>
        )}
      </section>

      {/* Full-Width Factual Archival Strip (frosted glass ledger) */}
      <section
        aria-label="档案馆存证概览"
        className="mt-10 glass-card p-6 grid grid-cols-2 lg:grid-cols-4 gap-6"
      >
        <div>
          <p className="text-xs font-medium text-slate-500">已收录人类手迹</p>
          <p className="mt-1 font-archive-mono text-2xl font-semibold text-slate-900">
            {creations.length} <span className="font-sans text-sm font-normal text-slate-500">件藏品</span>
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">当前存证链高度</p>
          <p className="mt-1 font-archive-mono text-2xl font-semibold text-slate-900">
            #{String(latestHeight).padStart(5, '0')}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">记录时间跨度</p>
          <p className="mt-1 font-archive-mono text-xl sm:text-2xl font-semibold text-slate-900">
            30,000 BCE — 2150+
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">开放永存导出格式</p>
          <p className="mt-1 font-archive-mono text-sm sm:text-[15px] font-semibold text-slate-900 pt-1 whitespace-nowrap">
            JSON-LD · MD · HTML · SVG
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section aria-label="筛选与检索档案" className="mt-10 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-hand text-3xl text-slate-900">精神火花陈列室</h2>
            <p className="text-sm text-slate-500 mt-1">
              按时代或媒介翻阅每一份人类记录，点击即可沉浸阅读、批注或下载永存格式。
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <label htmlFor="archive-search" className="sr-only">
              检索馆藏手迹
            </label>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              id="archive-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="检索标题、署名、地点或 CID…"
              className="w-full pl-10 pr-9 py-2 text-sm rounded-[10px] bg-white/80 border border-slate-900/10 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索词"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          {/* Era Filter Group */}
          <div role="group" aria-label="按时代筛选" className="flex flex-wrap items-center gap-1.5">
            {ERA_FILTERS.map((era) => {
              const active = selectedEra === era.id;
              return (
                <button
                  key={era.id}
                  type="button"
                  onClick={() => setSelectedEra(era.id)}
                  aria-pressed={active}
                  className={`px-3.5 py-1.5 text-xs rounded-[8px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 font-medium'
                      : 'bg-white/70 text-slate-600 border-slate-900/10 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  {era.label}
                </button>
              );
            })}
          </div>

          {/* Medium Filter Group */}
          <div role="group" aria-label="按媒介筛选" className="flex flex-wrap items-center gap-1.5">
            {MEDIUM_FILTERS.map((m) => {
              const active = selectedMedium === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMedium(m.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs rounded-[8px] transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'border-sky-600/40 bg-sky-50 text-sky-800 font-medium'
                      : 'border-slate-900/10 bg-white/50 text-slate-600 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <HandTornDivider className="my-8" />

      {/* Exhibition Glass Grid */}
      {filtered.length === 0 ? (
        <div className="glass-card p-12 text-center space-y-4">
          <p className="font-hand text-3xl text-slate-900">纸页尚且空白</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            当前筛选条件下还没有找到匹配的馆藏手迹。你可以重置筛选，或者成为第一个写下这份印记的人。
          </p>
          <div className="flex items-center justify-center gap-4 pt-2">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSelectedEra('all');
                  setSelectedMedium('all');
                  setSearchQuery('');
                }}
                className="glass-action-secondary px-4 py-2 text-sm cursor-pointer"
              >
                重置筛选
              </button>
            )}
            <button
              type="button"
              onClick={onOpenStudio}
              className="glass-action-primary px-4 py-2 text-sm cursor-pointer"
            >
              开始创作
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="archive-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start"
        >
          {filtered.map((item, idx) => {
            const isBookmarked = bookmarkedIds.has(item.id);
            const isResonated = resonatedIds.has(item.id);
            const tiltClass = TILT_CLASSES[idx % TILT_CLASSES.length];
            const paperClass = getPaperClass(item.paperStyle);
            const visualSrc = item.mediaDataUrl?.startsWith('data:image')
              ? item.mediaDataUrl
              : item.imageUrl;

            return (
              <article
                key={item.id}
                className={`deckle-card ${paperClass} ${tiltClass} flex flex-col overflow-hidden`}
              >
                {/* Clickable main body */}
                <button
                  type="button"
                  onClick={() => onSelectCreation(item)}
                  aria-label={`展开阅读《${item.title}》`}
                  className="text-left p-6 flex-1 flex flex-col gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-2"
                >
                  {/* Unboxed quiet metadata line */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {ERA_METADATA[item.era].label} · {MEDIUM_LABELS[item.medium]}
                    </span>
                    <span className="font-archive-mono shrink-0">
                      #{String(item.proof.blockIndex).padStart(4, '0')}
                    </span>
                  </div>

                  {/* Visual Slot */}
                  {visualSrc && !failedImages[item.id] && (
                    <div className="w-full aspect-[4/3] overflow-hidden rounded-[10px] border border-slate-900/8 bg-slate-100">
                      <img
                        src={visualSrc}
                        alt={item.imageCaption ?? item.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {!visualSrc && item.svgSketch && (
                    <div
                      className="w-full aspect-[16/10] rounded-[10px] border border-slate-900/8 bg-slate-50 flex items-center justify-center p-3"
                      dangerouslySetInnerHTML={{ __html: item.svgSketch }}
                    />
                  )}

                  {!visualSrc && !item.svgSketch && item.voiceRhythm && (
                    <VoiceWaveStrip bars={item.voiceRhythm} />
                  )}

                  <div className="space-y-2.5">
                    <h3 className="font-hand text-[1.65rem] leading-[1.25] text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-[1.75] line-clamp-4">
                      {item.excerpt}
                    </p>
                  </div>

                  <div className="mt-auto pt-3 border-t border-slate-900/8 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">
                      {item.authorName} · {item.eraLabel}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 font-archive-mono text-sky-700 shrink-0"
                      title={`SHA-256: ${item.proof.blockHash}`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {formatShortHash(item.proof.blockHash, 6, 4)}
                    </span>
                  </div>
                </button>

                {/* Quiet bottom action strip */}
                <div className="px-6 py-3 border-t border-slate-900/8 bg-white/40 flex items-center justify-between text-xs text-slate-500">
                  <button
                    type="button"
                    onClick={() => onResonate(item.id)}
                    aria-label={`为《${item.title}》共鸣，当前 ${item.resonanceCount} 次`}
                    aria-pressed={isResonated}
                    className={`inline-flex items-center gap-1.5 py-1 pr-2 transition-colors cursor-pointer ${
                      isResonated
                        ? 'text-rose-600 font-medium'
                        : 'text-slate-500 hover:text-rose-600'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${isResonated ? 'fill-rose-600' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="font-archive-mono">{item.resonanceCount}</span>
                    <span>共鸣</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(item.id)}
                    aria-label={`${isBookmarked ? '取消珍藏' : '珍藏'}《${item.title}》`}
                    aria-pressed={isBookmarked}
                    className={`inline-flex items-center gap-1.5 py-1 pl-2 transition-colors cursor-pointer ${
                      isBookmarked
                        ? 'text-sky-700 font-medium'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-sky-700' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isBookmarked ? '已珍藏' : '珍藏'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
