import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTagCounts,
  clusterSparksForZoom,
  filterSparksByTimelineAndTag,
  formatYearDisplay,
  latLngToXYZ,
  timelinePosToYear,
  yearToTimelinePos,
} from './globeSpatial';
import type { AmbientSpark } from '../types/archive';

const sampleSparks: AmbientSpark[] = [
  {
    id: 's1',
    title: '洞穴红手印',
    authorName: '先祖',
    year: -30000,
    era: 'ancient',
    eraLabel: '约公元前 30,000 年',
    lat: -4.9,
    lng: 119.6,
    location: '苏拉威西',
    tags: ['原始涂鸦'],
    medium: 'artifact',
    excerpt: '岩壁手印',
    isAmbient: true,
  },
  {
    id: 's2',
    title: '近邻炭痕',
    authorName: '先祖二',
    year: -28000,
    era: 'ancient',
    eraLabel: '约公元前 28,000 年',
    lat: -5.1,
    lng: 119.8,
    location: '苏拉威西',
    tags: ['原始涂鸦'],
    medium: 'artifact',
    excerpt: '岩壁野猪',
    isAmbient: true,
  },
  {
    id: 's3',
    title: '当代独白',
    authorName: '林晚',
    year: 2026,
    era: 'contemporary',
    eraLabel: '2026 年',
    lat: 32.06,
    lng: 118.79,
    location: '南京',
    tags: ['灵魂独白'],
    medium: 'monologue',
    excerpt: '写给完美时代',
    isAmbient: true,
  },
];

test('timelinePosToYear and yearToTimelinePos map monotonically from 30,000 BCE to 2150 CE', () => {
  assert.equal(timelinePosToYear(0), -30000);
  assert.equal(timelinePosToYear(950), 2026);
  assert.equal(timelinePosToYear(1000), 2150);

  let prev = -Infinity;
  for (let p = 0; p <= 1000; p += 50) {
    const y = timelinePosToYear(p);
    assert.ok(y >= prev, `Expected monotonic year at pos ${p}`);
    prev = y;
  }

  assert.equal(yearToTimelinePos(-30000), 0);
  assert.equal(yearToTimelinePos(2026), 950);
  assert.equal(yearToTimelinePos(2150), 1000);
});

test('formatYearDisplay formats BCE, CE, and future years cleanly', () => {
  assert.equal(formatYearDisplay(-30000).suffix, 'BCE');
  assert.equal(formatYearDisplay(1894).suffix, 'CE');
  assert.equal(formatYearDisplay(2150).suffix, 'FUTURE');
});

test('latLngToXYZ places coordinates accurately on the target sphere radius', () => {
  const [x, y, z] = latLngToXYZ(32.06, 118.79, 2.0);
  const dist = Math.sqrt(x * x + y * y + z * z);
  assert.ok(Math.abs(dist - 2.0) < 1e-6);

  // North pole should be (0, radius, 0)
  const [nx, ny, nz] = latLngToXYZ(90, 0, 2.0);
  assert.ok(Math.abs(nx) < 1e-6);
  assert.ok(Math.abs(ny - 2.0) < 1e-6);
  assert.ok(Math.abs(nz) < 1e-6);
});

test('filterSparksByTimelineAndTag filters chronologically and by tag', () => {
  assert.equal(filterSparksByTimelineAndTag(sampleSparks, -10000, 'all').length, 2);
  assert.equal(filterSparksByTimelineAndTag(sampleSparks, 2026, 'all').length, 3);
  assert.equal(filterSparksByTimelineAndTag(sampleSparks, 2026, '灵魂独白').length, 1);
  assert.equal(filterSparksByTimelineAndTag(sampleSparks, -10000, '灵魂独白').length, 0);
});

test('clusterSparksForZoom merges nearby points at far zoom and splits them when zoomed in', () => {
  const farClusters = clusterSparksForZoom(sampleSparks, 5.2, 'balanced');
  // s1 and s2 are 0.2 deg apart so they cluster together when zoomed out
  assert.equal(farClusters.length, 2);
  const sulawesiCluster = farClusters.find((c) => c.count === 2);
  assert.ok(sulawesiCluster);

  const focusedClusters = clusterSparksForZoom(sampleSparks, 5.2, 'focused');
  assert.ok(focusedClusters.length <= farClusters.length);
});

test('buildTagCounts aggregates active tags at current timeline year', () => {
  const countsAncient = buildTagCounts(sampleSparks, -10000);
  assert.equal(countsAncient.length, 1);
  assert.equal(countsAncient[0].tag, '原始涂鸦');
  assert.equal(countsAncient[0].count, 2);

  const countsNow = buildTagCounts(sampleSparks, 2026);
  assert.equal(countsNow.length, 2);
});
