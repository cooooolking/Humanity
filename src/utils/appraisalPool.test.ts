import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_PUBLIC_POOL_QUOTA,
  INTERACTION_AUTO_QUEUE_LIMIT,
  computeAppraisalMetrics,
  evaluateAppraisalTransition,
  formatCountdownRemaining,
  selectDailyPublicQueueReleases,
} from './appraisalPool';
import type { HumanCreation } from '../types/archive';

const NOW = '2026-12-06T12:00:00.000Z';

test('takedown countdown triggers when <= 100 interactions and downvotes > 5 * upvotes', () => {
  // 1 upvote, 5 downvotes -> 5 is NOT > 5 -> remains in appraisal
  const borderline = evaluateAppraisalTransition('appraisal', 1, 5, 2, NOW);
  assert.equal(borderline.nextStatus, 'appraisal');

  // 1 upvote, 6 downvotes -> 6 > 5*1 -> enters takedown_countdown
  const triggered = evaluateAppraisalTransition('appraisal', 1, 6, 2, NOW);
  assert.equal(triggered.nextStatus, 'takedown_countdown');
  assert.ok(triggered.takedownDeadlineAt);

  // 0 upvotes, 1 downvote -> 1 > 5*0 -> enters takedown_countdown
  const zeroUp = evaluateAppraisalTransition('appraisal', 0, 1, 0, NOW);
  assert.equal(zeroUp.nextStatus, 'takedown_countdown');
});

test('over 100 total interactions automatically enters queued_public regardless of vote ratio', () => {
  // 10 upvotes + 75 downvotes + 16 comments = 101 interactions (> 100)
  const res = evaluateAppraisalTransition('appraisal', 10, 75, 16, NOW);
  assert.equal(res.nextStatus, 'queued_public');
  assert.ok(res.queuedAt);

  // Even from takedown_countdown, crossing > 100 total interactions moves into queued_public
  const fromCountdown = evaluateAppraisalTransition(
    'takedown_countdown',
    12,
    70,
    19,
    NOW,
    '2026-12-07T12:00:00.000Z'
  );
  assert.equal(fromCountdown.nextStatus, 'queued_public');
});

test('50:50 approval rule rescues countdown items and promotes appraisal items into public queue', () => {
  // Exact 50:50 in countdown stays in countdown
  const tie = evaluateAppraisalTransition(
    'takedown_countdown',
    6,
    6,
    2,
    NOW,
    '2026-12-07T12:00:00.000Z'
  );
  assert.equal(tie.nextStatus, 'takedown_countdown');

  // Downvote ratio drops below 50% (7 up vs 6 down) -> rescued to queued_public
  const rescued = evaluateAppraisalTransition(
    'takedown_countdown',
    7,
    6,
    2,
    NOW,
    '2026-12-07T12:00:00.000Z'
  );
  assert.equal(rescued.nextStatus, 'queued_public');

  // Appraisal item reaching quorum (>=6 votes) with <50% downvotes enters queued_public
  const passed = evaluateAppraisalTransition('appraisal', 4, 2, 1, NOW);
  assert.equal(passed.nextStatus, 'queued_public');

  // Appraisal item below quorum (2 up, 1 down) stays in appraisal so more people can interact
  const early = evaluateAppraisalTransition('appraisal', 2, 1, 0, NOW);
  assert.equal(early.nextStatus, 'appraisal');
});

test('expired takedown countdown without revision transitions to removed', () => {
  const expired = evaluateAppraisalTransition(
    'takedown_countdown',
    1,
    8,
    3,
    '2026-12-08T00:00:00.000Z',
    '2026-12-07T12:00:00.000Z'
  );
  assert.equal(expired.nextStatus, 'removed');
});

test('selectDailyPublicQueueReleases enforces 1000/day fixed quota in FIFO order', () => {
  const makeStub = (
    id: string,
    poolStatus: HumanCreation['poolStatus'],
    queuedAt?: string,
    publishedAt?: string
  ): HumanCreation =>
    ({
      id,
      poolStatus,
      queuedAt,
      publishedAt,
      createdAt: queuedAt ?? NOW,
    }) as HumanCreation;

  const items: HumanCreation[] = [
    makeStub('live-today-1', 'world_live', undefined, '2026-12-06T01:00:00.000Z'),
    makeStub('q-late', 'queued_public', '2026-12-06T09:00:00.000Z'),
    makeStub('q-first', 'queued_public', '2026-12-06T03:00:00.000Z'),
    makeStub('q-mid', 'queued_public', '2026-12-06T06:00:00.000Z'),
  ];

  // With custom small cap of 3 (1 already released today -> remaining 2)
  const capped = selectDailyPublicQueueReleases(items, '2026-12-06', 3);
  assert.equal(capped.releasedTodayCount, 1);
  assert.equal(capped.remainingQuota, 2);
  assert.deepEqual(capped.eligibleToReleaseIds, ['q-first', 'q-mid']);

  // Default daily quota is fixed at 1,000
  const defaultRun = selectDailyPublicQueueReleases(items, '2026-12-06');
  assert.equal(defaultRun.remainingQuota, DAILY_PUBLIC_POOL_QUOTA - 1);
  assert.equal(defaultRun.eligibleToReleaseIds.length, 3);
});

test('metrics and countdown formatting produce exact figures', () => {
  const m = computeAppraisalMetrics(2, 11, 5);
  assert.equal(m.totalInteractions, 18);
  assert.equal(m.isOverFiveToOne, true);
  assert.equal(m.takedownThresholdDownvotes, 11);
  assert.equal(INTERACTION_AUTO_QUEUE_LIMIT, 100);

  const formatted = formatCountdownRemaining(
    '2026-12-06T14:30:15.000Z',
    Date.parse('2026-12-06T12:00:00.000Z')
  );
  assert.equal(formatted, '02:30:15');
});
