import type { HumanCreation, PoolStatus } from '../types/archive';

/**
 * Pure domain governance rules for the 「我是人」 Appraisal Pool (鉴定池) and Public Queue (公共池排队).
 *
 * Rules:
 * 1. Newly created works enter 'appraisal' instead of displaying directly on the World Earth.
 * 2. Community members freely comment, upvote (点赞), or downvote (点踩).
 *    Total interactions = upvotes + downvotes + commentCount.
 * 3. If totalInteractions <= 100 AND downvotes > 5 * upvotes -> enters 'takedown_countdown' (24h window).
 *    Creator is notified and can revise & resubmit back into 'appraisal'.
 * 4. During the appraisal/countdown period:
 *    - If totalInteractions > 100 -> immediately enters 'queued_public'.
 *    - If vote balance clears the 50:50 threshold (downvotes < upvotes, i.e., downvote share < 50%):
 *        * From 'takedown_countdown' -> immediately rescued into 'queued_public'.
 *        * From 'appraisal' once minimum quorum (>= 6 votes) is met -> enters 'queued_public'.
 * 5. Public Queue releases at most DAILY_PUBLIC_POOL_QUOTA (1,000) items per day into 'world_live'.
 */

export const INTERACTION_AUTO_QUEUE_LIMIT = 100;
export const TAKEDOWN_DOWNVOTE_MULTIPLIER = 5;
export const MIN_VOTES_FOR_APPROVAL_QUEUE = 6;
export const TAKEDOWN_COUNTDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DAILY_PUBLIC_POOL_QUOTA = 1000;

export interface AppraisalMetrics {
  upvotes: number;
  downvotes: number;
  commentCount: number;
  totalVotes: number;
  totalInteractions: number;
  upvoteSharePct: number;
  downvoteSharePct: number;
  takedownThresholdDownvotes: number; // downvotes needed (> 5 * upvotes) to trigger countdown
  isOverFiveToOne: boolean;
  isBetterThanFiftyFifty: boolean;
}

export function getCommentCount(creation: Pick<HumanCreation, 'marginNotes'>): number {
  return creation.marginNotes.filter((n) => !n.isSystemEvent).length;
}

export function computeAppraisalMetrics(
  upvotes: number,
  downvotes: number,
  commentCount: number
): AppraisalMetrics {
  const safeUp = Math.max(0, Math.floor(upvotes));
  const safeDown = Math.max(0, Math.floor(downvotes));
  const safeComments = Math.max(0, Math.floor(commentCount));
  const totalVotes = safeUp + safeDown;
  const totalInteractions = totalVotes + safeComments;

  const upvoteSharePct =
    totalVotes === 0 ? 50 : Math.round((safeUp / totalVotes) * 100);
  const downvoteSharePct = totalVotes === 0 ? 50 : 100 - upvoteSharePct;

  const takedownThresholdDownvotes = safeUp * TAKEDOWN_DOWNVOTE_MULTIPLIER + 1;
  const isOverFiveToOne =
    totalInteractions <= INTERACTION_AUTO_QUEUE_LIMIT &&
    safeDown > safeUp * TAKEDOWN_DOWNVOTE_MULTIPLIER;

  // Better than 50:50 (downvotes < upvotes, i.e., downvote ratio strictly < 50%)
  const isBetterThanFiftyFifty = totalVotes > 0 && safeDown < safeUp;

  return {
    upvotes: safeUp,
    downvotes: safeDown,
    commentCount: safeComments,
    totalVotes,
    totalInteractions,
    upvoteSharePct,
    downvoteSharePct,
    takedownThresholdDownvotes,
    isOverFiveToOne,
    isBetterThanFiftyFifty,
  };
}

export interface AppraisalEvaluation {
  nextStatus: PoolStatus;
  takedownDeadlineAt?: string;
  queuedAt?: string;
  reason: string;
}

export function evaluateAppraisalTransition(
  currentStatus: PoolStatus,
  upvotes: number,
  downvotes: number,
  commentCount: number,
  nowIso: string,
  existingTakedownDeadlineAt?: string,
  existingQueuedAt?: string
): AppraisalEvaluation {
  // Already live in the world or permanently removed
  if (currentStatus === 'world_live' || currentStatus === 'removed') {
    return {
      nextStatus: currentStatus,
      takedownDeadlineAt: existingTakedownDeadlineAt,
      queuedAt: existingQueuedAt,
      reason: currentStatus === 'world_live' ? '已进入世界星图' : '已下架归档',
    };
  }

  // Already queued for daily 1,000 release
  if (currentStatus === 'queued_public') {
    return {
      nextStatus: 'queued_public',
      queuedAt: existingQueuedAt ?? nowIso,
      reason: '已在公共池排队等待每日释放',
    };
  }

  const metrics = computeAppraisalMetrics(upvotes, downvotes, commentCount);
  const nowMs = Date.parse(nowIso);

  // Rule 1: Over 100 total interactions -> immediately enters public queue
  if (metrics.totalInteractions > INTERACTION_AUTO_QUEUE_LIMIT) {
    return {
      nextStatus: 'queued_public',
      queuedAt: existingQueuedAt ?? nowIso,
      reason: `社区互动已超过 ${INTERACTION_AUTO_QUEUE_LIMIT} 条，自动进入公共池排队`,
    };
  }

  // Rule 2: Within 100 interactions AND downvotes > 5 * upvotes -> takedown countdown
  if (metrics.isOverFiveToOne) {
    const deadlineMs = existingTakedownDeadlineAt
      ? Date.parse(existingTakedownDeadlineAt)
      : nowMs + TAKEDOWN_COUNTDOWN_MS;

    if (currentStatus === 'takedown_countdown' && existingTakedownDeadlineAt && nowMs >= deadlineMs) {
      return {
        nextStatus: 'removed',
        takedownDeadlineAt: existingTakedownDeadlineAt,
        reason: '下架倒计时结束且未完成更正或扭转比例，作品已下架',
      };
    }

    return {
      nextStatus: 'takedown_countdown',
      takedownDeadlineAt: existingTakedownDeadlineAt ?? new Date(deadlineMs).toISOString(),
      reason: `100 条互动内点踩（${metrics.downvotes}）超过点赞（${metrics.upvotes}）的 5 倍，已进入下架倒计时`,
    };
  }

  // Rule 3: Rescued during takedown countdown OR cleared 50:50 approval quorum in appraisal
  if (currentStatus === 'takedown_countdown') {
    if (metrics.isBetterThanFiftyFifty) {
      return {
        nextStatus: 'queued_public',
        queuedAt: existingQueuedAt ?? nowIso,
        reason: '倒计时期间赞踩比例扭转至优于 50:50，已脱离下架并进入公共池排队',
      };
    }
    if (existingTakedownDeadlineAt && nowMs >= Date.parse(existingTakedownDeadlineAt)) {
      return {
        nextStatus: 'removed',
        takedownDeadlineAt: existingTakedownDeadlineAt,
        reason: '下架倒计时已到期',
      };
    }
    return {
      nextStatus: 'takedown_countdown',
      takedownDeadlineAt: existingTakedownDeadlineAt,
      reason: '仍处于下架倒计时，等待创作者更正重提或社区赞踩比例扭转至 50:50 以上',
    };
  }

  // In 'appraisal': passes to public queue when downvote share < 50% (upvotes > downvotes) with quorum
  if (metrics.totalVotes >= MIN_VOTES_FOR_APPROVAL_QUEUE && metrics.isBetterThanFiftyFifty) {
    return {
      nextStatus: 'queued_public',
      queuedAt: existingQueuedAt ?? nowIso,
      reason: `社区评议达标且点踩占比（${metrics.downvoteSharePct}%）低于 50%，已进入公共池排队`,
    };
  }

  return {
    nextStatus: 'appraisal',
    reason: '正在鉴定池接受社区自由评议',
  };
}

/**
 * Computes which queued items can be released into 'world_live' under the fixed 1,000/day quota.
 * Queue order is deterministic FIFO by queuedAt (earliest queued first).
 */
export function selectDailyPublicQueueReleases(
  creations: HumanCreation[],
  todayDateKey: string, // YYYY-MM-DD
  dailyQuota = DAILY_PUBLIC_POOL_QUOTA
): {
  releasedTodayCount: number;
  remainingQuota: number;
  queuedOrdered: HumanCreation[];
  eligibleToReleaseIds: string[];
} {
  const releasedTodayCount = creations.filter(
    (c) =>
      c.poolStatus === 'world_live' &&
      c.publishedAt &&
      c.publishedAt.slice(0, 10) === todayDateKey
  ).length;

  const remainingQuota = Math.max(0, dailyQuota - releasedTodayCount);

  const queuedOrdered = creations
    .filter((c) => c.poolStatus === 'queued_public')
    .sort((a, b) => {
      const ta = Date.parse(a.queuedAt ?? a.createdAt);
      const tb = Date.parse(b.queuedAt ?? b.createdAt);
      return ta - tb;
    });

  const eligibleToReleaseIds = queuedOrdered
    .slice(0, remainingQuota)
    .map((c) => c.id);

  return {
    releasedTodayCount,
    remainingQuota,
    queuedOrdered,
    eligibleToReleaseIds,
  };
}

export function formatCountdownRemaining(deadlineIso: string | undefined, nowMs: number): string {
  if (!deadlineIso) return '24:00:00';
  const diff = Math.max(0, Date.parse(deadlineIso) - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const POOL_STATUS_LABELS: Record<PoolStatus, string> = {
  appraisal: '鉴定池评议中',
  takedown_countdown: '下架倒计时',
  queued_public: '公共池排队中',
  world_live: '已入世界星图',
  removed: '已下架归档',
};
