import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEpochBlendWeights,
  getEarthEpochId,
  resolveEarthEpochTheme,
} from './earthEpochTheme';

test('computeEpochBlendWeights sums to 1 and maps ancient, classical, and modern cleanly', () => {
  const ancient = computeEpochBlendWeights(-12000);
  assert.equal(ancient.ancient, 1);
  assert.equal(ancient.classical, 0);
  assert.equal(ancient.modern, 0);

  const classical = computeEpochBlendWeights(1000);
  assert.equal(classical.ancient, 0);
  assert.equal(classical.classical, 1);
  assert.equal(classical.modern, 0);

  const modern = computeEpochBlendWeights(2026);
  assert.equal(modern.ancient, 0);
  assert.equal(modern.classical, 0);
  assert.equal(modern.modern, 1);

  const transition = computeEpochBlendWeights(-500);
  const sum = transition.ancient + transition.classical + transition.modern;
  assert.ok(Math.abs(sum - 1) < 1e-6);
  assert.ok(transition.ancient > 0 && transition.classical > 0);
});

test('getEarthEpochId and resolveEarthEpochTheme produce distinct palettes per historical era', () => {
  assert.equal(getEarthEpochId(-30000), 'stone_bronze');
  assert.equal(getEarthEpochId(1000), 'classical_pastoral');
  assert.equal(getEarthEpochId(2026), 'modern_eco');
  assert.equal(getEarthEpochId(2150), 'future_horizon');

  const ancientTheme = resolveEarthEpochTheme(-8000);
  const classicalTheme = resolveEarthEpochTheme(1200);
  const modernTheme = resolveEarthEpochTheme(2026);

  assert.equal(ancientTheme.epochNameZh, '石器与大河纪');
  assert.equal(classicalTheme.epochNameZh, '农耕与城邦纪');
  assert.equal(modernTheme.epochNameZh, '现代蓝绿都会纪');

  assert.notEqual(ancientTheme.skyTopHex, modernTheme.skyTopHex);
  assert.notEqual(classicalTheme.skyBottomHex, ancientTheme.skyBottomHex);
  assert.match(modernTheme.rimColorHex, /^#[0-9a-f]{6}$/i);
});
