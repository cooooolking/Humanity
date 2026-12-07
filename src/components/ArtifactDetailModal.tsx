import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Heart,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { HumanCreation } from '../types/archive';
import {
  ERA_METADATA,
  MEDIUM_LABELS,
  exportAsHtmlCapsule,
  exportAsJsonLd,
  exportAsMarkdown,
  exportAsSvgCertificate,
  triggerFileDownload,
  validateMarginNote,
} from '../utils/archiveExport';
import { CinnabarSeal, HandTornDivider, VoiceWaveStrip } from './PaperMarks';

interface ArtifactDetailModalProps {
  creation: HumanCreation;
  isBookmarked: boolean;
  isResonated: boolean;
  defaultAuthorName: string;
  onClose: () => void;
  onToggleBookmark: (id: string) => void;
  onResonate: (id: string) => void;
  onAddMarginNote: (creationId: string, authorName: string, body: string) => Promise<void>;
}

export function ArtifactDetailModal({
  creation,
  isBookmarked,
  isResonated,
  defaultAuthorName,
  onClose,
  onToggleBookmark,
  onResonate,
  onAddMarginNote,
}: ArtifactDetailModalProps) {
  const [noteAuthor, setNoteAuthor] = useState(defaultAuthorName);
  const [noteBody, setNoteBody] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSubmittingNote, setIsSubmittingNote] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const visualSrc = creation.mediaDataUrl?.startsWith('data:image')
    ? creation.mediaDataUrl
    : creation.imageUrl;

  const audioSrc = creation.mediaDataUrl?.startsWith('data:audio')
    ? creation.mediaDataUrl
    : null;

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    }
  };

  const handleExport = (format: 'json' | 'md' | 'html' | 'svg') => {
    const baseName = `${creation.accessionNumber.toLowerCase()}-${creation.id.slice(0, 14)}`;
    if (format === 'json') {
      triggerFileDownload(`${baseName}.json`, exportAsJsonLd(creation), 'application/ld+json;charset=utf-8');
      setExportNotice('已生成 JSON-LD 永存档案文件');
    } else if (format === 'md') {
      triggerFileDownload(`${baseName}.md`, exportAsMarkdown(creation), 'text/markdown;charset=utf-8');
      setExportNotice('已生成 Markdown 纯文本手稿');
    } else if (format === 'html') {
      triggerFileDownload(`${baseName}.html`, exportAsHtmlCapsule(creation), 'text/html;charset=utf-8');
      setExportNotice('已生成独立 HTML 离线时间胶囊');
    } else {
      triggerFileDownload(`${baseName}-seal.svg`, exportAsSvgCertificate(creation), 'image/svg+xml;charset=utf-8');
      setExportNotice('已生成 SVG 纸质存证印鉴卡');
    }
    setTimeout(() => setExportNotice(null), 3000);
  };

  const handleSubmitNote = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateMarginNote(noteBody, noteAuthor);
    if (err) {
      setNoteError(err);
      return;
    }
    setNoteError(null);
    setIsSubmittingNote(true);
    try {
      await onAddMarginNote(creation.id, noteAuthor.trim(), noteBody.trim());
      setNoteBody('');
    } finally {
      setIsSubmittingNote(false);
    }
  };

  const paragraphs = creation.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 md:p-10"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-w-[1060px] mx-auto bg-white/94 backdrop-blur-xl border border-slate-900/12 rounded-[16px] shadow-[0_24px_64px_rgba(15,23,42,0.28)] overflow-hidden">
        {/* Top bar */}
        <div className="px-6 sm:px-9 py-4 border-b border-slate-900/8 flex items-center justify-between gap-4">
          <p className="text-xs font-archive-mono text-slate-500 truncate">
            {creation.accessionNumber} · {ERA_METADATA[creation.era].label} · {MEDIUM_LABELS[creation.medium]}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭阅读窗口"
            className="glass-action-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>合上纸页</span>
          </button>
        </div>

        {/* 70 / 30 Museum Accession & Reading Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 70%: Reading Folio */}
          <div className="lg:col-span-8 p-6 sm:p-9 lg:border-r border-slate-900/8 space-y-7">
            <header className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <h2
                  id="detail-title"
                  className="font-hand text-4xl sm:text-5xl text-slate-900 leading-tight"
                >
                  {creation.title}
                </h2>
                <CinnabarSeal size="sm" />
              </div>
              <p className="text-sm text-slate-500">
                署名：{creation.authorName} · 年代：{creation.eraLabel}
                {creation.location ? ` · 地点：${creation.location}` : ''}
              </p>
            </header>

            {/* Artwork / Media Display */}
            {visualSrc && (
              <figure className="space-y-2.5">
                <div className="rounded-[12px] border border-slate-900/8 bg-slate-100 overflow-hidden">
                  <img
                    src={visualSrc}
                    alt={creation.imageCaption ?? creation.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[460px] object-contain mx-auto"
                  />
                </div>
                {creation.imageCaption && (
                  <figcaption className="text-xs italic text-slate-500">
                    {creation.imageCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {!visualSrc && creation.svgSketch && (
              <div
                className="rounded-[12px] border border-slate-900/8 bg-slate-50 p-6 flex items-center justify-center"
                dangerouslySetInnerHTML={{ __html: creation.svgSketch }}
              />
            )}

            {creation.voiceRhythm && (
              <div className="space-y-3">
                <VoiceWaveStrip bars={creation.voiceRhythm} />
                {audioSrc && (
                  <audio controls src={audioSrc} className="w-full h-10">
                    您的浏览器不支持音频播放。
                  </audio>
                )}
              </div>
            )}

            {/* Main Prose Reading Column */}
            <div className="max-w-prose font-editorial space-y-5 text-[16.5px] leading-[1.95] text-slate-800">
              {paragraphs.map((para, i) => (
                <p
                  key={i}
                  className={
                    i === 0
                      ? 'first-letter:font-hand first-letter:text-4xl first-letter:mr-1.5 first-letter:float-left first-letter:leading-none first-letter:text-sky-700'
                      : ''
                  }
                >
                  {para}
                </p>
              ))}
            </div>

            {/* Interactive Resonance & Bookmark Row */}
            <div className="pt-4 border-t border-slate-900/8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onResonate(creation.id)}
                aria-pressed={isResonated}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm cursor-pointer ${
                  isResonated ? 'glass-action-danger font-medium' : 'glass-action-primary'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${isResonated ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>{isResonated ? '已产生共鸣' : '点亮共鸣'}</span>
                <span className="font-archive-mono">({creation.resonanceCount})</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(creation.id)}
                aria-pressed={isBookmarked}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm cursor-pointer ${
                  isBookmarked
                    ? 'rounded-[9px] border border-sky-500/40 bg-sky-50 text-sky-800 font-medium'
                    : 'glass-action-secondary'
                }`}
              >
                <Bookmark
                  className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>{isBookmarked ? '已收入我的珍藏' : '收入我的珍藏'}</span>
              </button>
            </div>

            <HandTornDivider />

            {/* Multi-format Archival Export Section */}
            <section aria-labelledby="export-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 id="export-heading" className="font-hand text-2xl text-slate-900">
                  多格式数字存档导出
                </h3>
                {exportNotice && (
                  <span className="text-xs text-sky-700 font-medium">{exportNotice}</span>
                )}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                不依赖单一平台存活——你可以随时将这份灵魂手迹封装为开放、可读百年的数字文件本地珍藏。
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleExport('json')}
                  className="glass-action-secondary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>JSON-LD 档案</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('md')}
                  className="glass-action-secondary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Markdown 手稿</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('html')}
                  className="glass-action-secondary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>离线 HTML 胶囊</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('svg')}
                  className="glass-action-secondary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>SVG 存证印鉴</span>
                </button>
              </div>
            </section>
          </div>

          {/* Right 30%: Cryptographic Provenance & Margin Notes */}
          <aside className="lg:col-span-4 p-6 sm:p-7 bg-slate-50/85 space-y-8">
            {/* Accession & Blockchain Proof Ledger */}
            <section aria-labelledby="proof-heading" className="space-y-4">
              <div className="flex items-center gap-2 text-sky-800">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h3 id="proof-heading" className="text-sm font-semibold">
                  区块链永久存证凭证
                </h3>
              </div>

              <dl className="divide-y divide-slate-200 text-xs">
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-slate-500">区块高度</dt>
                  <dd className="font-archive-mono text-slate-900">
                    #{String(creation.proof.blockIndex).padStart(5, '0')}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-slate-500">封印时刻</dt>
                  <dd className="font-archive-mono text-slate-900">
                    {creation.proof.timestamp.slice(0, 19).replace('T', ' ')} UTC
                  </dd>
                </div>
                <div className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">去中心化内容寻址 CID</dt>
                    <button
                      type="button"
                      onClick={() => handleCopy('cid', creation.proof.cid)}
                      aria-label="复制 CID"
                      className="inline-flex items-center gap-1 text-sky-700 hover:text-slate-950 cursor-pointer"
                    >
                      {copiedField === 'cid' ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  </div>
                  <dd className="font-archive-mono text-[11px] text-slate-700 break-all">
                    {creation.proof.cid}
                  </dd>
                </div>
                <div className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">区块哈希 SHA-256</dt>
                    <button
                      type="button"
                      onClick={() => handleCopy('hash', creation.proof.blockHash)}
                      aria-label="复制区块哈希"
                      className="inline-flex items-center gap-1 text-sky-700 hover:text-slate-950 cursor-pointer"
                    >
                      {copiedField === 'hash' ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  </div>
                  <dd className="font-archive-mono text-[11px] text-slate-700 break-all">
                    {creation.proof.blockHash}
                  </dd>
                </div>
                <div className="py-2.5 space-y-1">
                  <dt className="text-slate-500">默克尔树根 Merkle Root</dt>
                  <dd className="font-archive-mono text-[11px] text-slate-700 break-all">
                    {creation.proof.merkleRoot}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Margin Notes */}
            <section aria-labelledby="margin-notes-heading" className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h3 id="margin-notes-heading" className="font-hand text-2xl text-slate-900">
                  页边批注
                </h3>
                <span className="font-archive-mono text-xs text-slate-500">
                  {creation.marginNotes.length} 条
                </span>
              </div>

              {creation.marginNotes.length === 0 ? (
                <p className="text-xs text-slate-500 italic leading-relaxed">
                  页边尚且留白，你可以写下此刻读完后的第一句回响。
                </p>
              ) : (
                <ul className="space-y-4 divide-y divide-slate-200">
                  {creation.marginNotes.map((note) => (
                    <li key={note.id} className="pt-3 first:pt-0 space-y-1.5">
                      <p className="text-sm text-slate-800 leading-relaxed">{note.body}</p>
                      <p className="text-[11px] text-slate-500">
                        — {note.authorName} · {note.createdAt.slice(0, 10)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleSubmitNote} className="pt-3 border-t border-slate-200 space-y-3">
                <div>
                  <label htmlFor="note-author" className="block text-xs text-slate-600 mb-1">
                    批注署名
                  </label>
                  <input
                    id="note-author"
                    type="text"
                    value={noteAuthor}
                    onChange={(e) => setNoteAuthor(e.target.value)}
                    placeholder="你的名字或代号"
                    maxLength={40}
                    className="w-full px-3 py-2 text-xs rounded-[8px] bg-white border border-slate-900/12 text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label htmlFor="note-body" className="block text-xs text-slate-600 mb-1">
                    写下页边回响
                  </label>
                  <textarea
                    id="note-body"
                    rows={3}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="无需华丽辞藻，留下一句真实的回应…"
                    maxLength={500}
                    className="w-full px-3 py-2 text-xs rounded-[8px] bg-white border border-slate-900/12 text-slate-900 focus:outline-none focus:border-sky-500 resize-none"
                  />
                </div>
                {noteError && (
                  <p role="alert" className="text-xs text-rose-700">
                    {noteError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isSubmittingNote}
                  className="glass-action-primary w-full py-2 text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingNote ? '正在落笔…' : '留下页边批注'}
                </button>
              </form>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
