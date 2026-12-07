import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Edit3,
  MessageSquare,
  Send,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { AppraisalVoteChoice, HumanCreation } from '../types/archive';
import {
  DAILY_PUBLIC_POOL_QUOTA,
  INTERACTION_AUTO_QUEUE_LIMIT,
  MIN_VOTES_FOR_APPROVAL_QUEUE,
  POOL_STATUS_LABELS,
  computeAppraisalMetrics,
  formatCountdownRemaining,
  getCommentCount,
  selectDailyPublicQueueReleases,
} from '../utils/appraisalPool';
import { ERA_METADATA, MEDIUM_LABELS, validateMarginNote } from '../utils/archiveExport';
import { HandTornDivider } from './PaperMarks';

type PoolFilterTab = 'appraisal' | 'takedown_countdown' | 'queued_public' | 'all';

interface AppraisalPoolViewProps {
  creations: HumanCreation[];
  currentUserId: string | null;
  defaultAuthorName: string;
  onVote: (creationId: string, vote: AppraisalVoteChoice) => void;
  onAddComment: (creationId: string, authorName: string, body: string) => Promise<void>;
  onOpenRevise: (creation: HumanCreation) => void;
  onSelectCreation: (creation: HumanCreation) => void;
  onReleaseDailyQueue: () => void;
  onOpenStudio: () => void;
}

function getPaperClass(style: HumanCreation['paperStyle']): string {
  if (style === 'kraft') return 'paper-sheet-kraft';
  if (style === 'stone') return 'paper-sheet-stone';
  return 'paper-sheet-xuan';
}

export function AppraisalPoolView({
  creations,
  currentUserId,
  defaultAuthorName,
  onVote,
  onAddComment,
  onOpenRevise,
  onSelectCreation,
  onReleaseDailyQueue,
  onOpenStudio,
}: AppraisalPoolViewProps) {
  const [filterTab, setFilterTab] = useState<PoolFilterTab>('all');
  const [expandedCommentsId, setExpandedCommentsId] = useState<string | null>(null);
  const [commentAuthor, setCommentAuthor] = useState(defaultAuthorName || '鉴定同行者');
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick countdown timers once per second
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayDateKey = new Date(nowMs).toISOString().slice(0, 10);

  const poolItems = useMemo(
    () =>
      creations.filter(
        (c) =>
          c.poolStatus === 'appraisal' ||
          c.poolStatus === 'takedown_countdown' ||
          c.poolStatus === 'queued_public'
      ),
    [creations]
  );

  const appraisalItems = useMemo(
    () => poolItems.filter((c) => c.poolStatus === 'appraisal'),
    [poolItems]
  );
  const countdownItems = useMemo(
    () => poolItems.filter((c) => c.poolStatus === 'takedown_countdown'),
    [poolItems]
  );

  const queueSummary = useMemo(
    () => selectDailyPublicQueueReleases(creations, todayDateKey, DAILY_PUBLIC_POOL_QUOTA),
    [creations, todayDateKey]
  );

  const queueRankMap = useMemo(() => {
    const map = new Map<string, number>();
    queueSummary.queuedOrdered.forEach((item, idx) => {
      map.set(item.id, idx + 1);
    });
    return map;
  }, [queueSummary.queuedOrdered]);

  const isAuthoredByMe = (item: HumanCreation): boolean => {
    if (item.source === 'local' || item.authorId === 'local-archivist') return true;
    return Boolean(currentUserId && item.authorId === currentUserId);
  };

  // Creator revision alerts for any of the user's own works in takedown_countdown
  const myCountdownAlerts = useMemo(
    () => countdownItems.filter(isAuthoredByMe),
    [countdownItems, currentUserId]
  );

  const visibleItems = useMemo(() => {
    if (filterTab === 'appraisal') return appraisalItems;
    if (filterTab === 'takedown_countdown') return countdownItems;
    if (filterTab === 'queued_public') return queueSummary.queuedOrdered;
    return poolItems;
  }, [filterTab, appraisalItems, countdownItems, queueSummary.queuedOrdered, poolItems]);

  const handleSubmitComment = async (e: FormEvent, creationId: string) => {
    e.preventDefault();
    const err = validateMarginNote(commentBody, commentAuthor);
    if (err) {
      setCommentError(err);
      return;
    }
    setCommentError(null);
    await onAddComment(creationId, commentAuthor.trim(), commentBody.trim());
    setCommentBody('');
  };

  return (
    <div
      data-testid="appraisal-pool-view"
      className="max-w-[1160px] mx-auto px-5 md:px-8 pt-10 pb-20 space-y-8"
    >
      {/* Editorial Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <p className="font-archive-mono text-xs tracking-[0.16em] text-slate-500 uppercase">
            HUMANITY GOVERNANCE · 社区自由评议与每日千条入世机制
          </p>
          <h1 className="font-hand text-4xl sm:text-5xl text-slate-900 leading-tight">
            社区鉴定池
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 leading-[1.8]">
            所有新落笔的创作都会先进入鉴定池，而非直接登上星图地球。社区里的每个人都可以凭准确度、审美或真实感受自由评论、点赞或点踩。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {queueSummary.eligibleToReleaseIds.length > 0 && (
            <button
              type="button"
              onClick={onReleaseDailyQueue}
              className="glass-action-approve inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              <span>
                执行今日配额释放（{queueSummary.eligibleToReleaseIds.length} 条入世）
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStudio}
            className="glass-action-primary px-4 py-2 text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            + 投递新创作入池
          </button>
        </div>
      </header>

      {/* Transparent Rules & Live Metrics Strip (frosted glass data tray) */}
      <section
        aria-label="鉴定池流转规则与实时数据"
        className="glass-card p-6 grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <div>
          <p className="text-xs font-medium text-slate-500">鉴定池自由评议中</p>
          <p className="mt-1 font-archive-mono text-2xl font-semibold text-slate-900">
            {appraisalItems.length}{' '}
            <span className="font-sans text-sm font-normal text-slate-500">件待鉴作品</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            互动超过 {INTERACTION_AUTO_QUEUE_LIMIT} 条，或评议满 {MIN_VOTES_FOR_APPROVAL_QUEUE}{' '}
            票且踩占比低于 50% 即进入公共池排队。
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-rose-700">下架倒计时（等待更正）</p>
          <p className="mt-1 font-archive-mono text-2xl font-semibold text-rose-700">
            {countdownItems.length}{' '}
            <span className="font-sans text-sm font-normal text-slate-500">件触发预警</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            100 条互动内若「踩 &gt; 5 × 赞」即触发 24 小时倒计时，创作者收到通知可更正并重提。
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-sky-700">公共池排队（固定 1,000 条 / 日）</p>
          <p className="mt-1 font-archive-mono text-2xl font-semibold text-sky-700">
            {queueSummary.queuedOrdered.length}{' '}
            <span className="font-sans text-sm font-normal text-slate-500">
              件候场 · 今日余 {queueSummary.remainingQuota.toLocaleString('en-US')} /{' '}
              {DAILY_PUBLIC_POOL_QUOTA.toLocaleString('en-US')}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            按入队时间先后顺序每日定额释放至星图地球与纸页馆藏，避免信息洪流淹没真实表达。
          </p>
        </div>
      </section>

      {/* Creator Notification Banner when author's work is in takedown_countdown */}
      {myCountdownAlerts.length > 0 && (
        <section
          role="alert"
          data-testid="creator-takedown-notice"
          className="rounded-[14px] border border-rose-500/30 bg-rose-50/80 backdrop-blur-md p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 flex-1">
              <h2 className="text-sm font-semibold text-rose-900">
                创作者消息通知：你有 {myCountdownAlerts.length} 件作品已进入下架倒计时
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                在 100 条互动以内点踩超过点赞的 5 倍会触发下架倒计时。你可以阅读下方社区自由评议后更正内容并重新提交；倒计时期间若赞踩比例扭转至优于 50:50 或互动超过 100 条，也将自动转入公共池排队。
              </p>
            </div>
          </div>

          <div className="space-y-2 pl-8">
            {myCountdownAlerts.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-t border-rose-900/10"
              >
                <div className="text-xs text-slate-800 space-y-0.5">
                  <p className="font-semibold">
                    《{item.title}》 · 赞 {item.upvotes} / 踩 {item.downvotes}
                  </p>
                  <p className="font-archive-mono text-[11px] font-medium text-rose-700">
                    下架剩余时间：{formatCountdownRemaining(item.takedownDeadlineAt, nowMs)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenRevise(item)}
                  className="glass-action-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>更正并重新提交</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pool Sub-Tab Filter */}
      <div
        role="tablist"
        aria-label="鉴定池状态筛选"
        className="flex flex-wrap items-center gap-2 border-b border-slate-900/10 pb-3.5"
      >
        {(
          [
            { id: 'all', label: `全部流转 (${poolItems.length})` },
            { id: 'appraisal', label: `鉴定中 (${appraisalItems.length})` },
            { id: 'takedown_countdown', label: `下架倒计时 (${countdownItems.length})` },
            {
              id: 'queued_public',
              label: `公共池排队 (${queueSummary.queuedOrdered.length})`,
            },
          ] as { id: PoolFilterTab; label: string }[]
        ).map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilterTab(tab.id)}
              className={`px-3.5 py-1.5 text-xs rounded-[9px] border whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 font-medium'
                  : 'bg-white/70 text-slate-600 border-slate-900/10 hover:bg-white hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Appraisal Pool Cards */}
      {visibleItems.length === 0 ? (
        <div className="glass-card p-12 text-center space-y-4">
          <p className="font-hand text-3xl text-slate-900">当前分区暂无待流转手迹</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            所有新创作的手迹都会首先落入此池，经过社区同行者的真实反馈与考验后进入世界星图。
          </p>
          <button
            type="button"
            onClick={onOpenStudio}
            className="glass-action-primary px-5 py-2.5 text-sm font-medium cursor-pointer"
          >
            投递一份新创作
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleItems.map((item) => {
            const commentCount = getCommentCount(item);
            const metrics = computeAppraisalMetrics(item.upvotes, item.downvotes, commentCount);
            const isCommentsOpen = expandedCommentsId === item.id;
            const mine = isAuthoredByMe(item);
            const queueRank = queueRankMap.get(item.id);
            const interactionPct = Math.min(
              100,
              Math.round((metrics.totalInteractions / INTERACTION_AUTO_QUEUE_LIMIT) * 100)
            );

            return (
              <article
                key={item.id}
                data-testid={`pool-card-${item.id}`}
                data-pool-status={item.poolStatus}
                className={`glass-card ${
                  item.poolStatus === 'takedown_countdown'
                    ? 'border-rose-500/35'
                    : item.poolStatus === 'queued_public'
                    ? 'border-sky-500/35'
                    : ''
                } p-6 sm:p-7 space-y-5`}
              >
                {/* Top Metadata & Live Governance Status */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-b border-slate-900/8 pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-slate-500">
                    <span className="font-archive-mono font-medium text-slate-800">
                      {item.accessionNumber}
                    </span>
                    <span>·</span>
                    <span>
                      {ERA_METADATA[item.era].label}（{item.eraLabel}）
                    </span>
                    <span>·</span>
                    <span>{MEDIUM_LABELS[item.medium]}</span>
                    {item.location && (
                      <>
                        <span>·</span>
                        <span>{item.location}</span>
                      </>
                    )}
                    {item.revisionCount > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-sky-700 font-medium">
                          第 {item.revisionCount} 次更正重提
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 font-archive-mono">
                    {item.poolStatus === 'takedown_countdown' ? (
                      <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          下架倒计时 {formatCountdownRemaining(item.takedownDeadlineAt, nowMs)}
                        </span>
                      </span>
                    ) : item.poolStatus === 'queued_public' ? (
                      <span className="text-sky-700 font-medium">
                        公共池排队 #{String(queueRank ?? 1).padStart(3, '0')} /{' '}
                        {DAILY_PUBLIC_POOL_QUOTA}
                      </span>
                    ) : (
                      <span className="text-slate-600 font-medium">
                        {POOL_STATUS_LABELS[item.poolStatus]}
                      </span>
                    )}
                  </div>
                </div>

                {/* Main Content */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-hand text-3xl text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                    <span className="text-xs text-slate-500">
                      署名：{item.authorName} · 标签：{item.tags.join(' / ')}
                    </span>
                  </div>
                  <p className="font-editorial text-[15px] text-slate-700 leading-[1.85] whitespace-pre-line">
                    {item.content}
                  </p>
                </div>

                {/* Transparent Dual Progress Gauges inside recessed glass tray */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 glass-tray p-4">
                  {/* Interaction threshold meter */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">互动总量（赞 + 踩 + 评）</span>
                      <span className="font-archive-mono font-semibold text-slate-900">
                        {metrics.totalInteractions} / {INTERACTION_AUTO_QUEUE_LIMIT}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${interactionPct}%` }}
                        className="h-full bg-sky-600 transition-all duration-300"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      超过 100 条互动自动进入公共池排队（当前 {metrics.commentCount} 条评议）
                    </p>
                  </div>

                  {/* Vote balance & 5:1 takedown meter */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">
                        赞踩天平（赞 {metrics.upvoteSharePct}% : 踩 {metrics.downvoteSharePct}%）
                      </span>
                      <span className="font-archive-mono font-semibold text-slate-900">
                        赞 {metrics.upvotes} · 踩 {metrics.downvotes}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full flex overflow-hidden">
                      <div
                        style={{ width: `${metrics.upvoteSharePct}%` }}
                        className="h-full bg-emerald-500 transition-all duration-300"
                      />
                      <div
                        style={{ width: `${metrics.downvoteSharePct}%` }}
                        className="h-full bg-rose-500 transition-all duration-300"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {item.poolStatus === 'takedown_countdown'
                        ? '已触发踩 > 5×赞预警：赞票超过踩票（踩占比 < 50%）或创作者更正即可脱离下架'
                        : item.poolStatus === 'queued_public'
                        ? '已通过鉴定门槛，正等待每日 1,000 条配额释放登上星图地球'
                        : `100 互动内点踩达 ${metrics.takedownThresholdDownvotes} 触发下架倒计时；满 ${MIN_VOTES_FOR_APPROVAL_QUEUE} 票且赞 > 踩进入队列`}
                    </p>
                  </div>
                </div>

                {/* Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {item.poolStatus !== 'queued_public' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onVote(item.id, 'up')}
                          className="glass-action-approve inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>点赞</span>
                          <span className="font-archive-mono font-semibold">{item.upvotes}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onVote(item.id, 'down')}
                          className="glass-action-danger inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>点踩</span>
                          <span className="font-archive-mono font-semibold">{item.downvotes}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCommentsId(isCommentsOpen ? null : item.id)
                      }
                      aria-expanded={isCommentsOpen}
                      className="glass-action-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>自由评议 ({metrics.commentCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectCreation(item)}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-950 underline underline-offset-4 cursor-pointer"
                    >
                      展开原稿与存证
                    </button>
                  </div>

                  {item.poolStatus === 'takedown_countdown' && mine && (
                    <button
                      type="button"
                      onClick={() => onOpenRevise(item)}
                      className="glass-action-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>更正并重新提交</span>
                    </button>
                  )}
                </div>

                {/* Inline Community Free Comment Drawer */}
                {isCommentsOpen && (
                  <div className="pt-4 border-t border-slate-900/10 space-y-4">
                    <div className="space-y-2.5">
                      {item.marginNotes.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          尚无评议。你可以基于史料准确度、真实感、审美或任何个人感受写下第一条评议。
                        </p>
                      ) : (
                        item.marginNotes.map((note) => (
                          <div
                            key={note.id}
                            className={`pl-3 border-l-2 py-1 text-xs space-y-0.5 ${
                              note.isSystemEvent
                                ? 'border-sky-600 text-sky-900'
                                : 'border-slate-300 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 text-[11px] text-slate-500">
                              <span className="font-medium text-slate-900">
                                {note.authorName}
                              </span>
                              <span className="font-archive-mono">
                                {note.createdAt.slice(0, 10)}
                              </span>
                            </div>
                            <p className="leading-relaxed">{note.body}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={(e) => void handleSubmitComment(e, item.id)}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2"
                    >
                      <div className="sm:col-span-3">
                        <label htmlFor={`comment-author-${item.id}`} className="sr-only">
                          评议署名
                        </label>
                        <input
                          id={`comment-author-${item.id}`}
                          type="text"
                          value={commentAuthor}
                          onChange={(e) => setCommentAuthor(e.target.value)}
                          placeholder="你的署名"
                          className="w-full px-3 py-2 text-xs rounded-[8px] bg-white/80 border border-slate-900/12 text-slate-900 focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="sm:col-span-7">
                        <label htmlFor={`comment-body-${item.id}`} className="sr-only">
                          写下自由评议
                        </label>
                        <input
                          id={`comment-body-${item.id}`}
                          type="text"
                          value={commentBody}
                          onChange={(e) => {
                            setCommentBody(e.target.value);
                            if (commentError) setCommentError(null);
                          }}
                          placeholder="基于准确度、审美或感受写下你的自由评议…"
                          className="w-full px-3 py-2 text-xs rounded-[8px] bg-white/80 border border-slate-900/12 text-slate-900 focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          className="glass-action-primary w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium cursor-pointer"
                        >
                          <Send className="w-3 h-3" aria-hidden="true" />
                          <span>发表评议</span>
                        </button>
                      </div>
                      {commentError && (
                        <p role="alert" className="sm:col-span-12 text-xs text-rose-700">
                          {commentError}
                        </p>
                      )}
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <HandTornDivider />
    </div>
  );
}
