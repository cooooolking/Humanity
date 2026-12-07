import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENESIS_PREVIOUS_HASH,
  computeMerkleRoot,
  deriveContentCid,
  sealCreationBlock,
  sha256Hex,
  verifyCreationChain,
} from './blockchain';
import type { HumanCreation } from '../types/archive';

test('sha256Hex matches standard FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(sha256Hex('我是人').length, 64);
});

test('computeMerkleRoot is deterministic and sensitive to leaf mutations', () => {
  const rootA = computeMerkleRoot(['leaf-1', 'leaf-2', 'leaf-3']);
  const rootB = computeMerkleRoot(['leaf-1', 'leaf-2', 'leaf-3']);
  const rootMutated = computeMerkleRoot(['leaf-1', 'leaf-2', 'leaf-3!']);
  assert.equal(rootA, rootB);
  assert.notEqual(rootA, rootMutated);
  assert.equal(rootA.length, 64);
});

test('deriveContentCid returns a valid lowercase base32 CIDv1-style identifier', () => {
  const digest = sha256Hex('human spark');
  const cid = deriveContentCid(digest);
  assert.ok(cid.startsWith('bafkrei'));
  assert.match(cid, /^[a-z0-9]+$/);
});

test('sealCreationBlock and verifyCreationChain verify intact chains and detect tampering', () => {
  const proof1 = sealCreationBlock(
    {
      title: '第一道炭痕',
      authorName: '无名氏',
      era: 'ancient',
      eraLabel: '约公元前 30,000 年',
      medium: 'artifact',
      content: '洞壁上的红赭石手印，证明我曾在此呼吸。',
    },
    1,
    GENESIS_PREVIOUS_HASH,
    '2026-01-01T00:00:00.000Z'
  );

  const proof2 = sealCreationBlock(
    {
      title: '凌晨三点的纸屑',
      authorName: '林晚',
      era: 'contemporary',
      eraLabel: '2026 年春',
      medium: 'monologue',
      content: '机器可以写出工整的句子，但颤抖的笔迹属于活着的人。',
    },
    2,
    proof1.blockHash,
    '2026-03-14T19:00:00.000Z'
  );

  const chain: HumanCreation[] = [
    {
      id: 'c1',
      accessionNumber: 'HUM-0001',
      title: '第一道炭痕',
      authorId: 'curated',
      authorName: '无名氏',
      era: 'ancient',
      eraLabel: '约公元前 30,000 年',
      year: -30000,
      lat: -4.9,
      lng: 119.6,
      tags: ['原始涂鸦'],
      medium: 'artifact',
      paperStyle: 'kraft',
      content: '洞壁上的红赭石手印，证明我曾在此呼吸。',
      excerpt: '洞壁上的红赭石手印',
      visibility: 'public',
      resonanceCount: 12,
      proof: proof1,
      createdAt: '2026-01-01T00:00:00.000Z',
      source: 'curated',
      poolStatus: 'world_live',
      upvotes: 10,
      downvotes: 0,
      revisionCount: 0,
      marginNotes: [],
    },
    {
      id: 'c2',
      accessionNumber: 'HUM-0002',
      title: '凌晨三点的纸屑',
      authorId: 'u1',
      authorName: '林晚',
      era: 'contemporary',
      eraLabel: '2026 年春',
      year: 2026,
      lat: 31.23,
      lng: 121.47,
      tags: ['灵魂独白'],
      medium: 'monologue',
      paperStyle: 'xuan',
      content: '机器可以写出工整的句子，但颤抖的笔迹属于活着的人。',
      excerpt: '颤抖的笔迹属于活着的人',
      visibility: 'public',
      resonanceCount: 4,
      proof: proof2,
      createdAt: '2026-03-14T19:00:00.000Z',
      source: 'community',
      poolStatus: 'appraisal',
      upvotes: 2,
      downvotes: 1,
      revisionCount: 0,
      marginNotes: [],
    },
  ];

  const okReport = verifyCreationChain(chain);
  assert.equal(okReport.isValid, true);
  assert.equal(okReport.validBlocks, 2);

  // Tamper with block 1's content by 1 character
  const tamperedChain: HumanCreation[] = [
    { ...chain[0], content: `${chain[0].content}。` },
    chain[1],
  ];
  const badReport = verifyCreationChain(tamperedChain);
  assert.equal(badReport.isValid, false);
  assert.equal(badReport.details[0].contentMatches, false);
  assert.equal(badReport.details[0].valid, false);
});
