import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type PointerEvent } from 'react';
import {
  Eraser,
  Globe2,
  ImagePlus,
  Mic,
  PenTool,
  Plus,
  RotateCcw,
  Square,
  Tag,
  Type,
  X,
} from 'lucide-react';
import type {
  ArchiveVisibility,
  CreationDraftInput,
  CreationMedium,
  EraCategory,
  HumanCreation,
  PaperStyle,
  ValidationErrors,
} from '../types/archive';
import { BLUEPRINT_LIMITS, validateCreationDraft } from '../utils/archiveExport';
import {
  DEFAULT_TAG_PALETTE,
  WORLD_REGION_PRESETS,
  formatYearDisplay,
  getTagColor,
  inferEraFromYear,
} from '../utils/globeSpatial';
import type { StudioPrefillContext } from './EarthGlobeView';
import { CinnabarSeal, VoiceWaveStrip } from './PaperMarks';

interface CreationStudioModalProps {
  defaultAuthorName: string;
  isSignedIn: boolean;
  nextBlockIndex: number;
  initialContext?: StudioPrefillContext | null;
  revisingCreation?: HumanCreation | null;
  onClose: () => void;
  onPublish: (draft: CreationDraftInput, revisingId?: string) => Promise<void>;
}

const MEDIUM_OPTIONS: { id: CreationMedium; label: string; hint: string }[] = [
  { id: 'monologue', label: '手写独白', hint: '随感、诗行或给陌生人的信' },
  { id: 'sketch', label: '随手涂鸦', hint: '直接在纸面用炭笔或朱砂勾勒' },
  { id: 'voice', label: '声音留痕', hint: '录下此刻环境声、哼唱或节拍' },
  { id: 'artifact', label: '实物图文', hint: '上传手稿照片、旧物或随拍' },
];

const ERA_OPTIONS: {
  id: EraCategory;
  label: string;
  defaultYear: number;
  defaultInscription: string;
}[] = [
  { id: 'ancient', label: '远古回响', defaultYear: -12000, defaultInscription: '约公元前 12,000 年' },
  { id: 'manuscript', label: '手稿年代', defaultYear: 1680, defaultInscription: '公元 1680 年' },
  { id: 'contemporary', label: '此刻心跳', defaultYear: 2026, defaultInscription: '2026 年' },
  { id: 'future', label: '致未来书', defaultYear: 2120, defaultInscription: '致 2120 年的同行者' },
];

const PAPER_OPTIONS: { id: PaperStyle; label: string; swatch: string }[] = [
  { id: 'xuan', label: '宣纸白', swatch: 'bg-[#FAF7F0]' },
  { id: 'kraft', label: '原色牛皮', swatch: 'bg-[#EFE6D4]' },
  { id: 'stone', label: '苍石纸', swatch: 'bg-[#ECE7DE]' },
];

const BRUSH_COLORS = [
  { id: '#1E1B18', label: '柳炭黑' },
  { id: '#9A3412', label: '朱砂红' },
  { id: '#575049', label: '铅灰笔' },
];

const PRESET_TAGS = Object.keys(DEFAULT_TAG_PALETTE);

interface StrokePoint {
  x: number;
  y: number;
}
interface Stroke {
  color: string;
  width: number;
  points: StrokePoint[];
}

export function CreationStudioModal({
  defaultAuthorName,
  isSignedIn,
  nextBlockIndex,
  initialContext,
  revisingCreation,
  onClose,
  onPublish,
}: CreationStudioModalProps) {
  const isRevising = Boolean(revisingCreation);
  const initialYear = revisingCreation?.year ?? initialContext?.year ?? 2026;
  const initialEra = revisingCreation?.era ?? inferEraFromYear(initialYear);

  const [medium, setMedium] = useState<CreationMedium>(
    revisingCreation?.medium ?? 'monologue'
  );
  const [era, setEra] = useState<EraCategory>(initialEra);
  const [year, setYear] = useState<number>(initialYear);
  const [eraLabel, setEraLabel] = useState(
    revisingCreation?.eraLabel ?? formatYearDisplay(initialYear).fullZh
  );
  const [lat, setLat] = useState<number>(
    Number((revisingCreation?.lat ?? initialContext?.lat ?? 32.1).toFixed(2))
  );
  const [lng, setLng] = useState<number>(
    Number((revisingCreation?.lng ?? initialContext?.lng ?? 118.8).toFixed(2))
  );
  const [tags, setTags] = useState<string[]>(
    revisingCreation?.tags?.length
      ? revisingCreation.tags
      : initialContext?.tag
      ? [initialContext.tag]
      : ['灵魂独白']
  );
  const [customTagInput, setCustomTagInput] = useState('');
  const [paperStyle, setPaperStyle] = useState<PaperStyle>(
    revisingCreation?.paperStyle ?? 'xuan'
  );
  const [title, setTitle] = useState(revisingCreation?.title ?? '');
  const [authorName, setAuthorName] = useState(
    revisingCreation?.authorName ?? defaultAuthorName
  );
  const [location, setLocation] = useState(
    revisingCreation?.location ?? initialContext?.location ?? ''
  );
  const [content, setContent] = useState(revisingCreation?.content ?? '');
  const [visibility, setVisibility] = useState<ArchiveVisibility>(
    revisingCreation?.visibility ?? 'public'
  );
  const [mediaDataUrl, setMediaDataUrl] = useState<string | undefined>(
    revisingCreation?.mediaDataUrl
  );
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSealing, setIsSealing] = useState(false);

  // Sketch canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [brushColor, setBrushColor] = useState('#1E1B18');
  const [brushWidth, setBrushWidth] = useState(3.2);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [voiceNoteStatus, setVoiceNoteStatus] = useState<string>(
    '点击录制声音，或下方轻敲节奏生成心音波形'
  );
  const [voiceRhythm, setVoiceRhythm] = useState<number[]>([
    24, 38, 52, 40, 68, 82, 46, 30, 58, 72, 44, 28, 36, 62, 50, 26,
  ]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (medium !== 'sketch') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg =
      paperStyle === 'kraft' ? '#EFE6D4' : paperStyle === 'stone' ? '#ECE7DE' : '#FAF7F0';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(87, 80, 73, 0.06)';
    for (let i = 0; i < 120; i++) {
      const gx = (i * 73) % canvas.width;
      const gy = (i * 137) % canvas.height;
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }

    const drawStroke = (stroke: Stroke) => {
      if (stroke.points.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
    };

    strokes.forEach(drawStroke);
  }, [medium, strokes, paperStyle]);

  const handleToggleTag = (tag: string) => {
    setErrors((prev) => ({ ...prev, tags: undefined }));
    setTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= 5) return prev;
      return [...prev, tag];
    });
  };

  const handleAddCustomTag = () => {
    const clean = customTagInput.trim().slice(0, 14);
    if (!clean) return;
    setErrors((prev) => ({ ...prev, tags: undefined }));
    setTags((prev) => {
      if (prev.includes(clean) || prev.length >= 5) return prev;
      return [...prev, clean];
    });
    setCustomTagInput('');
  };

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    activeStrokeRef.current = {
      color: brushColor,
      width: brushWidth,
      points: [pt],
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const current = activeStrokeRef.current;
    if (!current || !canvasRef.current) return;
    const pt = getCanvasPoint(e);
    const prev = current.points[current.points.length - 1];
    current.points.push(pt);

    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.strokeStyle = current.color;
      ctx.lineWidth = current.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
  };

  const handlePointerUp = () => {
    const finished = activeStrokeRef.current;
    if (finished && finished.points.length > 0) {
      setStrokes((prev) => [...prev, finished]);
    }
    activeStrokeRef.current = null;
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 820;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const offscreen = document.createElement('canvas');
        offscreen.width = Math.round(img.width * scale);
        offscreen.height = Math.round(img.height * scale);
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, offscreen.width, offscreen.height);
          const compressed = offscreen.toDataURL('image/jpeg', 0.72);
          if (compressed.length <= BLUEPRINT_LIMITS.mediaDataUrlMax) {
            setMediaDataUrl(compressed);
            setErrors((prev) => ({ ...prev, mediaDataUrl: undefined }));
          } else {
            const smaller = offscreen.toDataURL('image/jpeg', 0.45);
            setMediaDataUrl(smaller);
          }
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleToggleVoiceRecord = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceNoteStatus(
        '当前浏览器不支持麦克风直录，可使用下方「敲击心音节奏」记录波动与文字转录。'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result ?? '');
          if (result.length <= BLUEPRINT_LIMITS.mediaDataUrlMax) {
            setMediaDataUrl(result);
            setVoiceNoteStatus('声音已捕获，随手写下这段声音的文字注释即可封存。');
          } else {
            setVoiceNoteStatus('录音时长较长，已保留波形轮廓与文字转录用于链上存档。');
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setVoiceNoteStatus('正在收音中… 再次点击即可停止');
    } catch {
      setVoiceNoteStatus('未获取麦克风权限，可点击「敲击心音节奏」记录节拍并写下声音独白。');
    }
  };

  const handleTapRhythm = () => {
    setVoiceRhythm((prev) => {
      const nextHeight = 26 + ((prev[prev.length - 1] * 37 + Date.now()) % 68);
      return [...prev.slice(1), nextHeight];
    });
    setVoiceNoteStatus('已记录一次节拍波动，继续敲击或在下方写下声音故事。');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    let finalMediaDataUrl = mediaDataUrl;
    if (medium === 'sketch' && strokes.length > 0 && canvasRef.current) {
      finalMediaDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.78);
    }

    const clampedYear = Math.max(-35000, Math.min(2500, Math.round(year)));
    const clampedLat = Math.max(-85, Math.min(85, Number(lat) || 0));
    const clampedLng = Math.max(-180, Math.min(180, Number(lng) || 0));

    const draft: CreationDraftInput = {
      title,
      authorName,
      era,
      eraLabel,
      year: clampedYear,
      lat: clampedLat,
      lng: clampedLng,
      tags,
      medium,
      paperStyle,
      content,
      location: location.trim() || undefined,
      mediaDataUrl: finalMediaDataUrl,
      voiceRhythm: medium === 'voice' ? voiceRhythm : undefined,
      visibility,
    };

    const validationErrors = validateCreationDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSealing(true);
    try {
      await onPublish(draft, revisingCreation?.id);
    } finally {
      setIsSealing(false);
    }
  };

  const paperClass =
    paperStyle === 'kraft'
      ? 'paper-sheet-kraft'
      : paperStyle === 'stone'
      ? 'paper-sheet-stone'
      : 'paper-sheet-xuan';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-heading"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm overflow-y-auto p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`max-w-[920px] mx-auto ${paperClass} glass-card overflow-hidden`}>
        {/* Studio Header */}
        <div className="px-6 sm:px-7 py-4 border-b border-slate-900/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <CinnabarSeal
              textTop={isRevising ? 'REV' : 'HUM'}
              textBottom={isRevising ? 'ISE' : 'ANITY'}
              size="sm"
            />
            <div>
              <h2 id="studio-heading" className="font-hand text-3xl text-slate-900 leading-none">
                {isRevising ? '更正作品并重新提交鉴定' : '落笔创作并投入鉴定池'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {isRevising
                  ? `重新修订后将清除本次下架倒计时，进入第 ${(revisingCreation?.revisionCount ?? 0) + 1} 轮社区鉴定`
                  : `封印为区块 #${String(nextBlockIndex).padStart(5, '0')} · 先入鉴定池接受评议，通过后排入每日 1,000 条公共队列登上星图地球`}
                {!isRevising && isSignedIn ? '（云端同步）' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭创作室"
            className="glass-action-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>收起</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-7 space-y-4">
          {isRevising && revisingCreation && revisingCreation.marginNotes.length > 0 && (
            <div className="p-3.5 rounded-[10px] border border-rose-500/30 bg-rose-50/75 space-y-1.5">
              <p className="text-xs font-semibold text-rose-800">
                社区评议参考（触发倒计时原因：赞 {revisingCreation.upvotes} / 踩 {revisingCreation.downvotes}）
              </p>
              <div className="space-y-1 max-h-28 overflow-y-auto text-xs text-slate-600">
                {revisingCreation.marginNotes.slice(-3).map((note) => (
                  <p key={note.id}>
                    <span className="font-medium text-slate-900">{note.authorName}：</span>
                    {note.body}
                  </p>
                ))}
              </div>
            </div>
          )}
          {/* Medium Selector */}
          <div className="space-y-2">
            <span className="block text-xs text-[#575049]">选择记录媒介</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {MEDIUM_OPTIONS.map((opt) => {
                const active = medium === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMedium(opt.id)}
                    aria-pressed={active}
                    className={`p-3 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#9A3412] bg-[#9A3412]/10 text-[#1E1B18]'
                        : 'border-[#D6CEBE] bg-[#FAF7F0]/70 text-[#575049] hover:border-[#8C7F6E]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      {opt.id === 'monologue' && <Type className="w-3.5 h-3.5" aria-hidden="true" />}
                      {opt.id === 'sketch' && <PenTool className="w-3.5 h-3.5" aria-hidden="true" />}
                      {opt.id === 'voice' && <Mic className="w-3.5 h-3.5" aria-hidden="true" />}
                      {opt.id === 'artifact' && <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </div>
                    <p className="text-[11px] text-[#736A60] mt-1 leading-snug">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Signature */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-8">
              <label htmlFor="creation-title" className="block text-xs text-[#575049] mb-1.5">
                作品标题 <span className="text-[#9A3412]">*</span>
              </label>
              <input
                id="creation-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="例如：深夜听见雨声时的三行涂写"
                maxLength={BLUEPRINT_LIMITS.titleMax}
                aria-invalid={Boolean(errors.title)}
                className="w-full px-3.5 py-2 text-base font-hand tracking-wide bg-[#FAF7F0]/90 border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-[#9A3412]">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="creation-author" className="block text-xs text-[#575049] mb-1.5">
                创作者署名 <span className="text-[#9A3412]">*</span>
              </label>
              <input
                id="creation-author"
                type="text"
                value={authorName}
                onChange={(e) => {
                  setAuthorName(e.target.value);
                  if (errors.authorName) setErrors((prev) => ({ ...prev, authorName: undefined }));
                }}
                placeholder="你的名字或无名代号"
                maxLength={BLUEPRINT_LIMITS.authorNameMax}
                aria-invalid={Boolean(errors.authorName)}
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F0]/90 border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
              {errors.authorName && (
                <p role="alert" className="mt-1 text-xs text-[#9A3412]">
                  {errors.authorName}
                </p>
              )}
            </div>
          </div>

          {/* Era, Exact Year & Year Inscription */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label htmlFor="creation-era" className="block text-xs text-[#575049] mb-1.5">
                选择历史时期
              </label>
              <select
                id="creation-era"
                value={era}
                onChange={(e) => {
                  const next = e.target.value as EraCategory;
                  setEra(next);
                  const found = ERA_OPTIONS.find((o) => o.id === next);
                  if (found) {
                    setYear(found.defaultYear);
                    setEraLabel(found.defaultInscription);
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F0]/90 border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              >
                {ERA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="creation-year" className="block text-xs text-[#575049] mb-1.5">
                时间轴年份（负数为公元前）
              </label>
              <input
                id="creation-year"
                type="number"
                min={-30000}
                max={2150}
                value={year}
                onChange={(e) => {
                  const nextY = Number(e.target.value);
                  setYear(nextY);
                  if (!Number.isNaN(nextY)) {
                    setEra(inferEraFromYear(nextY));
                    setEraLabel(formatYearDisplay(nextY).fullZh);
                  }
                }}
                className="w-full px-3 py-2 text-sm font-archive-mono bg-[#FAF7F0]/90 border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="creation-era-label" className="block text-xs text-[#575049] mb-1.5">
                年代题款 <span className="text-[#9A3412]">*</span>
              </label>
              <input
                id="creation-era-label"
                type="text"
                value={eraLabel}
                onChange={(e) => {
                  setEraLabel(e.target.value);
                  if (errors.eraLabel) setErrors((prev) => ({ ...prev, eraLabel: undefined }));
                }}
                placeholder="公元 2026 年冬"
                maxLength={BLUEPRINT_LIMITS.eraLabelMax}
                aria-invalid={Boolean(errors.eraLabel)}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F0]/90 border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
              {errors.eraLabel && (
                <p role="alert" className="mt-1 text-xs text-[#9A3412]">
                  {errors.eraLabel}
                </p>
              )}
            </div>
          </div>

          {/* Tag Categories (Forms filters on the Earth) */}
          <div className="p-3.5 border border-[#D6CEBE] bg-[#FAF7F0]/60 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E1B18]">
                <Tag className="w-3.5 h-3.5 text-[#9A3412]" aria-hidden="true" />
                <span>分类标签（将同步形成地球星图标签分类，最多 5 个）</span>
              </span>
              <span className="font-archive-mono text-[11px] text-[#736A60]">
                {tags.length} / 5
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {Array.from(new Set([...PRESET_TAGS, ...tags])).map((tag) => {
                const active = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleToggleTag(tag)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1E1B18] bg-[#1E1B18] text-[#FAF7F0]'
                        : 'border-[#CBBFA8] bg-[#FAF7F0] text-[#575049] hover:border-[#9A3412]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: getTagColor(tag) }}
                      className="w-1.5 h-1.5 rounded-full"
                    />
                    <span>{tag}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <label htmlFor="custom-tag-input" className="sr-only">
                新增自定义分类标签
              </label>
              <input
                id="custom-tag-input"
                type="text"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="输入新标签（如：夜行日记 / 家书 / 建筑草图）"
                maxLength={14}
                className="flex-1 px-3 py-1.5 text-xs bg-[#FAF7F0] border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#9A3412] text-[#9A3412] hover:bg-[#9A3412] hover:text-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>添加标签</span>
              </button>
            </div>
            {errors.tags && (
              <p role="alert" className="text-xs text-[#9A3412]">
                {errors.tags}
              </p>
            )}
          </div>

          {/* Earth Coordinates & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 border border-[#D6CEBE] bg-[#FAF7F0]/55">
            <div className="sm:col-span-5">
              <label htmlFor="creation-region-preset" className="flex items-center gap-1.5 text-xs text-[#575049] mb-1.5">
                <Globe2 className="w-3.5 h-3.5 text-[#9A3412]" aria-hidden="true" />
                <span>地球光点落位区域</span>
              </label>
              <select
                id="creation-region-preset"
                defaultValue=""
                onChange={(e) => {
                  const chosen = WORLD_REGION_PRESETS[Number(e.target.value)];
                  if (chosen) {
                    setLat(chosen.lat);
                    setLng(chosen.lng);
                    if (!location.trim()) setLocation(chosen.label);
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-[#FAF7F0] border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              >
                <option value="">快速选择地球坐标区…</option>
                {WORLD_REGION_PRESETS.map((preset, idx) => (
                  <option key={preset.label} value={idx}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="creation-location" className="block text-xs text-[#575049] mb-1.5">
                地点名称
              </label>
              <input
                id="creation-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="如：敦煌 / 窗台"
                maxLength={BLUEPRINT_LIMITS.locationMax}
                className="w-full px-2.5 py-2 text-xs bg-[#FAF7F0] border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="creation-lat" className="block text-xs text-[#575049] mb-1.5">
                纬度 Lat
              </label>
              <input
                id="creation-lat"
                type="number"
                step="0.1"
                min={-85}
                max={85}
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="w-full px-2 py-2 text-xs font-archive-mono bg-[#FAF7F0] border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="creation-lng" className="block text-xs text-[#575049] mb-1.5">
                经度 Lng
              </label>
              <input
                id="creation-lng"
                type="number"
                step="0.1"
                min={-180}
                max={180}
                value={lng}
                onChange={(e) => setLng(Number(e.target.value))}
                className="w-full px-2 py-2 text-xs font-archive-mono bg-[#FAF7F0] border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
              />
            </div>
          </div>

          {/* Paper Texture Picker & Visibility */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[#D6CEBE] py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[#575049]">纸张质地：</span>
              {PAPER_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPaperStyle(p.id)}
                  aria-pressed={paperStyle === p.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border transition-colors cursor-pointer ${
                    paperStyle === p.id
                      ? 'border-[#9A3412] text-[#9A3412] font-medium'
                      : 'border-[#D6CEBE] text-[#575049]'
                  }`}
                >
                  <span className={`w-3 h-3 border border-[#B5A894] ${p.swatch}`} aria-hidden="true" />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="text-[#575049]">可见性：</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="visibility"
                  checked={visibility === 'public'}
                  onChange={() => setVisibility('public')}
                  className="accent-[#9A3412]"
                />
                <span>公开点亮</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="visibility"
                  checked={visibility === 'private'}
                  onChange={() => setVisibility('private')}
                  className="accent-[#9A3412]"
                />
                <span>仅我珍藏</span>
              </label>
            </div>
          </div>

          {/* Medium-specific interactive canvas / audio / upload */}
          {medium === 'sketch' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {BRUSH_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setBrushColor(c.id)}
                      aria-pressed={brushColor === c.id}
                      className={`px-2.5 py-1 text-xs border cursor-pointer ${
                        brushColor === c.id
                          ? 'border-[#1E1B18] bg-[#1E1B18] text-[#FAF7F0]'
                          : 'border-[#D6CEBE] text-[#575049]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-2 text-xs text-[#575049] ml-2">
                    <span>笔触</span>
                    <input
                      type="range"
                      min={1.5}
                      max={8}
                      step={0.5}
                      value={brushWidth}
                      onChange={(e) => setBrushWidth(Number(e.target.value))}
                      className="w-20 accent-[#9A3412]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    disabled={strokes.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#575049] hover:text-[#1E1B18] disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>撤销一笔</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrokes([])}
                    disabled={strokes.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#575049] hover:text-[#9A3412] disabled:opacity-40 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>清空画纸</span>
                  </button>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={760}
                height={300}
                data-testid="sketch-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="w-full h-[220px] sm:h-[250px] border border-[#CBBFA8] touch-none cursor-crosshair block"
              />
            </div>
          )}

          {medium === 'voice' && (
            <div className="space-y-3 p-4 border border-[#D6CEBE] bg-[#FAF7F0]/60">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleVoiceRecord}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${
                    isRecording
                      ? 'bg-[#9A3412] text-[#FAF7F0]'
                      : 'bg-[#1E1B18] text-[#FAF7F0] hover:bg-[#9A3412]'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>停止收音</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>开始麦克风录音</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleTapRhythm}
                  className="px-3.5 py-2 text-xs border border-[#CBBFA8] text-[#1E1B18] hover:border-[#9A3412] cursor-pointer"
                >
                  敲击心音节奏
                </button>
              </div>
              <p className="text-xs text-[#6B6258]">{voiceNoteStatus}</p>
              <VoiceWaveStrip bars={voiceRhythm} />
            </div>
          )}

          {medium === 'artifact' && (
            <div className="space-y-3 p-4 border border-dashed border-[#B5A894] bg-[#FAF7F0]/60">
              <label className="flex flex-col items-center justify-center gap-2 py-3 cursor-pointer">
                <ImagePlus className="w-6 h-6 text-[#736A60]" aria-hidden="true" />
                <span className="text-sm text-[#1E1B18]">
                  选择手稿照片、旧物扫描或素描图片（自动压缩封装）
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
              {mediaDataUrl && mediaDataUrl.startsWith('data:image') && (
                <div className="flex items-center justify-between gap-4 border-t border-[#D6CEBE] pt-3">
                  <img
                    src={mediaDataUrl}
                    alt="已上传的实物预览"
                    className="h-24 w-auto border border-[#D6CEBE]"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaDataUrl(undefined)}
                    className="text-xs text-[#9A3412] hover:underline cursor-pointer"
                  >
                    移除图片
                  </button>
                </div>
              )}
              {errors.mediaDataUrl && (
                <p role="alert" className="text-xs text-[#9A3412]">
                  {errors.mediaDataUrl}
                </p>
              )}
            </div>
          )}

          {/* Main Handwritten Monologue / Description Textarea */}
          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label htmlFor="creation-content" className="block text-xs text-[#575049]">
                {medium === 'monologue' ? '灵魂独白正文' : '伴随文字 / 创作心境'}{' '}
                <span className="text-[#9A3412]">*</span>
              </label>
              <span className="font-archive-mono text-[11px] text-[#736A60]">
                {content.length} / {BLUEPRINT_LIMITS.contentMax}
              </span>
            </div>
            <textarea
              id="creation-content"
              rows={4}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (errors.content) setErrors((prev) => ({ ...prev, content: undefined }));
              }}
              placeholder="不必刻意修饰，也不必追求完美。写下你此刻真实看见的、害怕的、热爱的，或想留给未来人类的一句话……"
              maxLength={BLUEPRINT_LIMITS.contentMax}
              aria-invalid={Boolean(errors.content)}
              className="w-full px-4 py-2.5 text-[15px] paper-lined bg-[#FAF7F0]/85 border border-[#CBBFA8] text-[#1E1B18] focus:outline-none focus:border-[#9A3412]"
            />
            {errors.content && (
              <p role="alert" className="mt-1 text-xs text-[#9A3412]">
                {errors.content}
              </p>
            )}
          </div>

          {/* Submit Footer */}
          <div className="pt-3 border-t border-slate-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500 leading-relaxed">
              {isRevising
                ? '更正后将重新生成 SHA-256 哈希存证并重回鉴定池，接受新一轮社区评议。'
                : '封印后将先进入「鉴定池」接受社区自由评议；通过后排入每日 1,000 条公共队列登上星图地球。'}
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="glass-action-secondary px-4 py-2 text-sm font-medium cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={isSealing}
                className="glass-action-primary px-6 py-2 text-sm font-medium disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {isSealing
                  ? '正在计算哈希…'
                  : isRevising
                  ? '更正并重新提交鉴定'
                  : '封印并投入鉴定池'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
