import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  exportAsHtmlCapsule,
  exportAsJsonLd,
  exportAsMarkdown,
  exportAsSvgCertificate,
  filterCreations,
  validateCreationDraft,
  validateMarginNote,
} from './archiveExport';
import { GENESIS_PREVIOUS_HASH, sealCreationBlock } from './blockchain';
import type { HumanCreation } from '../types/archive';

const sampleProof = sealCreationBlock(
  {
    title: '夜雨中的纸船',
    authorName: '沈南',
    era: 'contemporary',
    eraLabel: '2026 年冬',
    medium: 'monologue',
    content: '在没有网络的夜晚，我用旧报纸折了一只船。',
  },
  1,
  GENESIS_PREVIOUS_HASH,
  '2026-12-06T03:00:00.000Z'
);

const sampleCreation: HumanCreation = {
  id: 'sample-1',
  accessionNumber: 'HUM-0001',
  title: '夜雨中的纸船',
  authorId: 'u1',
  authorName: '沈南',
  era: 'contemporary',
  eraLabel: '2026 年冬',
  year: 2026,
  lat: 30.27,
  lng: 120.15,
  tags: ['灵魂独白'],
  medium: 'monologue',
  paperStyle: 'xuan',
  content: '在没有网络的夜晚，我用旧报纸折了一只船。',
  excerpt: '在没有网络的夜晚，我用旧报纸折了一只船。',
  location: '杭州 · 旧书屋',
  visibility: 'public',
  resonanceCount: 3,
  proof: sampleProof,
  createdAt: '2026-12-06T03:00:00.000Z',
  source: 'curated',
  poolStatus: 'world_live',
  upvotes: 12,
  downvotes: 1,
  revisionCount: 0,
  marginNotes: [
    {
      id: 'n1',
      creationId: 'sample-1',
      authorId: 'u2',
      authorName: '阿川',
      body: '雨声里的折纸，比所有完美像素都更真实。',
      createdAt: '2026-12-06T03:10:00.000Z',
    },
  ],
};

test('validateCreationDraft blocks empty fields and enforces blueprint limits', () => {
  const emptyErrors = validateCreationDraft({
    title: '   ',
    authorName: '',
    era: 'contemporary',
    eraLabel: '',
    year: 2026,
    lat: 30.27,
    lng: 120.15,
    tags: [],
    medium: 'monologue',
    paperStyle: 'xuan',
    content: '',
    visibility: 'public',
  });
  assert.ok(emptyErrors.title);
  assert.ok(emptyErrors.authorName);
  assert.ok(emptyErrors.eraLabel);
  assert.ok(emptyErrors.content);
  assert.ok(emptyErrors.tags);

  const overflowErrors = validateCreationDraft({
    title: '字'.repeat(BLUEPRINT_LIMITS.titleMax + 1),
    authorName: '名'.repeat(BLUEPRINT_LIMITS.authorNameMax + 1),
    era: 'future',
    eraLabel: '2150 年',
    year: 2150,
    lat: 32.1,
    lng: 118.8,
    tags: ['致未来书'],
    medium: 'monologue',
    paperStyle: 'kraft',
    content: '有效正文',
    visibility: 'public',
  });
  assert.ok(overflowErrors.title);
  assert.ok(overflowErrors.authorName);
  assert.equal(overflowErrors.content, undefined);
  assert.equal(overflowErrors.tags, undefined);
});

test('validateMarginNote checks empty and max length bounds', () => {
  assert.ok(validateMarginNote('', '读者'));
  assert.ok(validateMarginNote('有效内容', ''));
  assert.ok(validateMarginNote('x'.repeat(BLUEPRINT_LIMITS.marginNoteMax + 1), '读者'));
  assert.equal(validateMarginNote('真实的笔触。', '读者'), null);
});

test('filterCreations filters accurately by era, medium, and search text', () => {
  const items: HumanCreation[] = [
    sampleCreation,
    {
      ...sampleCreation,
      id: 'sample-2',
      title: '红赭石掌印',
      era: 'ancient',
      medium: 'artifact',
    },
  ];
  assert.equal(filterCreations(items, { era: 'ancient', medium: 'all', searchQuery: '' }).length, 1);
  assert.equal(filterCreations(items, { era: 'all', medium: 'monologue', searchQuery: '' }).length, 1);
  assert.equal(filterCreations(items, { era: 'all', medium: 'all', searchQuery: '纸船' }).length, 1);
  assert.equal(filterCreations(items, { era: 'all', medium: 'all', searchQuery: '不存在' }).length, 0);
});

test('multi-format archival exporters generate valid JSON-LD, Markdown, HTML, and SVG', () => {
  const jsonLd = JSON.parse(exportAsJsonLd(sampleCreation));
  assert.equal(jsonLd['@type'], 'CreativeWork');
  assert.equal(jsonLd.archivalProof.blockHash, sampleCreation.proof.blockHash);

  const md = exportAsMarkdown(sampleCreation);
  assert.ok(md.includes('block_hash_sha256'));
  assert.ok(md.includes('夜雨中的纸船'));

  const html = exportAsHtmlCapsule(sampleCreation);
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes(sampleCreation.proof.cid));

  const svg = exportAsSvgCertificate(sampleCreation);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('HUMANITY'));
});
