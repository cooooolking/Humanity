import type {
  CreationDraftInput,
  CreationMedium,
  EraCategory,
  HumanCreation,
  ValidationErrors,
} from '../types/archive';

// Synchronized verbatim with firebase-blueprint.json schema boundaries
export const BLUEPRINT_LIMITS = {
  titleMax: 80,
  authorNameMax: 40,
  eraLabelMax: 40,
  contentMax: 6000,
  excerptMax: 240,
  locationMax: 60,
  marginNoteMax: 500,
  mediaDataUrlMax: 180000,
} as const;

export const ERA_METADATA: Record<
  EraCategory,
  { label: string; span: string; subtitle: string }
> = {
  ancient: {
    label: '远古回响',
    span: '公元前 30,000 — 公元 500',
    subtitle: '洞壁手印、泥陶指痕与岩画刻符',
  },
  manuscript: {
    label: '手稿年代',
    span: '500 — 1999',
    subtitle: '宣纸墨迹、铅字残页与私人信札',
  },
  contemporary: {
    label: '此刻心跳',
    span: '2000 — 2026',
    subtitle: '算法浪潮之下依然温热的个体独白',
  },
  future: {
    label: '致未来书',
    span: '2027 — ∞',
    subtitle: '写给百年后同行者的纸面时间胶囊',
  },
};

export const MEDIUM_LABELS: Record<CreationMedium, string> = {
  monologue: '手写独白',
  sketch: '随手涂鸦',
  voice: '声音留痕',
  artifact: '实物图文',
};

export function validateCreationDraft(input: CreationDraftInput): ValidationErrors {
  const errors: ValidationErrors = {};
  const title = input.title.trim();
  const authorName = input.authorName.trim();
  const eraLabel = input.eraLabel.trim();
  const content = input.content.trim();
  const location = (input.location ?? '').trim();

  if (!title) {
    errors.title = '请为这份创作写下标题。';
  } else if (title.length > BLUEPRINT_LIMITS.titleMax) {
    errors.title = `标题请控制在 ${BLUEPRINT_LIMITS.titleMax} 字以内。`;
  }

  if (!authorName) {
    errors.authorName = '请留下署名或代号（如“无名行人”）。';
  } else if (authorName.length > BLUEPRINT_LIMITS.authorNameMax) {
    errors.authorName = `署名请控制在 ${BLUEPRINT_LIMITS.authorNameMax} 字以内。`;
  }

  if (!eraLabel) {
    errors.eraLabel = '请注明创作年代或时刻。';
  } else if (eraLabel.length > BLUEPRINT_LIMITS.eraLabelMax) {
    errors.eraLabel = `年代标注请控制在 ${BLUEPRINT_LIMITS.eraLabelMax} 字以内。`;
  }

  if (!content) {
    errors.content = '请写下你的灵魂独白、随感或作品说明。';
  } else if (content.length > BLUEPRINT_LIMITS.contentMax) {
    errors.content = `正文请控制在 ${BLUEPRINT_LIMITS.contentMax} 字以内。`;
  }

  if (location.length > BLUEPRINT_LIMITS.locationMax) {
    errors.location = `地点记录请控制在 ${BLUEPRINT_LIMITS.locationMax} 字以内。`;
  }

  if (input.mediaDataUrl && input.mediaDataUrl.length > BLUEPRINT_LIMITS.mediaDataUrlMax) {
    errors.mediaDataUrl = '附件体积超出单页存档上限，请压缩或重绘后重试。';
  }

  if (!Array.isArray(input.tags) || input.tags.length === 0) {
    errors.tags = '请至少选择或输入 1 个分类标签，以便在地球星图上归类点亮。';
  } else if (input.tags.length > 5) {
    errors.tags = '每件创作最多添加 5 个标签。';
  }

  return errors;
}

export function validateMarginNote(body: string, authorName: string): string | null {
  const cleanBody = body.trim();
  const cleanAuthor = authorName.trim();
  if (!cleanAuthor) return '请先填写你的批注署名。';
  if (cleanAuthor.length > BLUEPRINT_LIMITS.authorNameMax) {
    return `署名不能超过 ${BLUEPRINT_LIMITS.authorNameMax} 字。`;
  }
  if (!cleanBody) return '请写下你的页边批注。';
  if (cleanBody.length > BLUEPRINT_LIMITS.marginNoteMax) {
    return `批注请控制在 ${BLUEPRINT_LIMITS.marginNoteMax} 字以内。`;
  }
  return null;
}

export function buildExcerpt(content: string): string {
  const singleLine = content.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= 120) return singleLine;
  return `${singleLine.slice(0, 118).trim()}…`;
}

export function filterCreations(
  creations: HumanCreation[],
  options: {
    era: EraCategory | 'all';
    medium: CreationMedium | 'all';
    searchQuery: string;
  }
): HumanCreation[] {
  const q = options.searchQuery.trim().toLowerCase();
  return creations.filter((item) => {
    if (options.era !== 'all' && item.era !== options.era) return false;
    if (options.medium !== 'all' && item.medium !== options.medium) return false;
    if (q) {
      const haystack = [
        item.title,
        item.authorName,
        item.content,
        item.eraLabel,
        item.location ?? '',
        item.accessionNumber,
        item.proof.cid,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportAsJsonLd(creation: HumanCreation): string {
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    identifier: creation.accessionNumber,
    name: creation.title,
    author: {
      '@type': 'Person',
      name: creation.authorName,
    },
    temporalCoverage: creation.eraLabel,
    artMedium: MEDIUM_LABELS[creation.medium],
    locationCreated: creation.location ?? 'Earth',
    dateCreated: creation.createdAt,
    text: creation.content,
    archivalProof: {
      protocol: 'I-AM-HUMAN-SHA256-CHAIN-V1',
      blockIndex: creation.proof.blockIndex,
      previousHash: creation.proof.previousHash,
      contentHash: creation.proof.contentHash,
      merkleRoot: creation.proof.merkleRoot,
      blockHash: creation.proof.blockHash,
      cid: creation.proof.cid,
      nonce: creation.proof.nonce,
      sealedAt: creation.proof.timestamp,
    },
    marginNotes: creation.marginNotes.map((n) => ({
      author: n.authorName,
      body: n.body,
      createdAt: n.createdAt,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function exportAsMarkdown(creation: HumanCreation): string {
  const notesSection =
    creation.marginNotes.length > 0
      ? `\n\n## 页边批注\n\n${creation.marginNotes
          .map((n) => `- **${n.authorName}**（${n.createdAt.slice(0, 10)}）：${n.body}`)
          .join('\n')}`
      : '';

  return [
    '---',
    `accession: "${creation.accessionNumber}"`,
    `title: "${creation.title.replace(/"/g, '\\"')}"`,
    `author: "${creation.authorName.replace(/"/g, '\\"')}"`,
    `era: "${creation.eraLabel.replace(/"/g, '\\"')}"`,
    `medium: "${MEDIUM_LABELS[creation.medium]}"`,
    `block_index: ${creation.proof.blockIndex}`,
    `content_hash_sha256: "${creation.proof.contentHash}"`,
    `block_hash_sha256: "${creation.proof.blockHash}"`,
    `merkle_root: "${creation.proof.merkleRoot}"`,
    `cid: "${creation.proof.cid}"`,
    `sealed_at: "${creation.proof.timestamp}"`,
    '---',
    '',
    `# ${creation.title}`,
    '',
    `> 署名：${creation.authorName} · 年代：${creation.eraLabel} · 媒介：${MEDIUM_LABELS[creation.medium]}${
      creation.location ? ` · 地点：${creation.location}` : ''
    }`,
    '',
    creation.content,
    notesSection,
    '',
    '---',
    `由「Humanity · 人类文明与创作档案」以纯文本格式永久封装。`,
    `验证指纹：\`${creation.proof.blockHash}\``,
  ].join('\n');
}

export function exportAsHtmlCapsule(creation: HumanCreation): string {
  const safeTitle = escapeXml(creation.title);
  const safeAuthor = escapeXml(creation.authorName);
  const safeEra = escapeXml(creation.eraLabel);
  const safeMedium = escapeXml(MEDIUM_LABELS[creation.medium]);
  const safeBody = escapeXml(creation.content).replace(/\n/g, '<br />');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle} — Humanity · 离线时间胶囊</title>
<style>
  body { background:#EEF2F7; color:#0F172A; font-family: Georgia, "Songti SC", serif; margin:0; padding:48px 20px; line-height:1.85; }
  main { max-width:720px; margin:0 auto; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:12px; padding:44px 40px; }
  .kicker { font-size:12px; color:#64748B; letter-spacing:0.12em; margin-bottom:14px; }
  h1 { font-size:32px; font-weight:600; margin:0 0 12px; line-height:1.3; }
  .meta { font-size:13px; color:#475569; padding-bottom:20px; border-bottom:1px solid #E2E8F0; margin-bottom:28px; }
  article { font-size:17px; white-space:normal; }
  footer { margin-top:40px; padding-top:20px; border-top:1px solid #E2E8F0; font-family:monospace; font-size:12px; color:#475569; word-break:break-all; }
  .seal { display:inline-block; border:1px solid #0F172A; color:#0F172A; padding:3px 10px; border-radius:6px; font-weight:600; letter-spacing:0.08em; margin-bottom:12px; }
</style>
</head>
<body>
  <main>
    <div class="kicker">HUMANITY · 人类文明与创作档案 · 藏品号 ${escapeXml(creation.accessionNumber)}</div>
    <h1>${safeTitle}</h1>
    <div class="meta">${safeAuthor} · ${safeEra} · ${safeMedium}</div>
    <article>${safeBody}</article>
    <footer>
      <div class="seal">HUMANITY · 链上存证</div><br />
      Block #${creation.proof.blockIndex} · Sealed ${escapeXml(creation.proof.timestamp)}<br />
      CID: ${escapeXml(creation.proof.cid)}<br />
      Content SHA-256: ${escapeXml(creation.proof.contentHash)}<br />
      Block SHA-256: ${escapeXml(creation.proof.blockHash)}
    </footer>
  </main>
</body>
</html>`;
}

export function exportAsSvgCertificate(creation: HumanCreation): string {
  const safeTitle = escapeXml(creation.title.slice(0, 28));
  const safeAuthor = escapeXml(creation.authorName);
  const safeEra = escapeXml(creation.eraLabel);
  const safeExcerpt = escapeXml(creation.excerpt.slice(0, 44));
  const safeExcerpt2 = escapeXml(creation.excerpt.slice(44, 88));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="520" viewBox="0 0 840 520">
  <rect width="840" height="520" fill="#EEF2F7"/>
  <rect x="24" y="24" width="792" height="472" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <rect x="34" y="34" width="772" height="452" rx="8" fill="none" stroke="#E2E8F0" stroke-width="1"/>
  <text x="64" y="84" font-family="Georgia, serif" font-size="13" fill="#64748B" letter-spacing="3">HUMANITY · 人类文明与创作档案 · 永久存证印鉴</text>
  <text x="64" y="148" font-family="Georgia, Songti SC, serif" font-size="34" font-weight="600" fill="#0F172A">${safeTitle}</text>
  <text x="64" y="186" font-family="Georgia, Songti SC, serif" font-size="15" fill="#475569">署名：${safeAuthor}　·　年代：${safeEra}　·　藏品号：${escapeXml(creation.accessionNumber)}</text>
  <line x1="64" y1="210" x2="776" y2="210" stroke="#E2E8F0" stroke-width="1"/>
  <text x="64" y="256" font-family="Georgia, Songti SC, serif" font-size="17" fill="#1E293B">${safeExcerpt}</text>
  <text x="64" y="286" font-family="Georgia, Songti SC, serif" font-size="17" fill="#1E293B">${safeExcerpt2}</text>
  <rect x="652" y="330" width="96" height="96" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.5" rx="8"/>
  <text x="700" y="374" text-anchor="middle" font-family="monospace" font-size="16" font-weight="600" letter-spacing="2" fill="#0F172A">HUM</text>
  <text x="700" y="400" text-anchor="middle" font-family="monospace" font-size="14" font-weight="600" letter-spacing="2" fill="#475569">ANITY</text>
  <text x="64" y="362" font-family="monospace" font-size="12" fill="#475569">BLOCK #${creation.proof.blockIndex} · SEALED ${escapeXml(creation.proof.timestamp)}</text>
  <text x="64" y="388" font-family="monospace" font-size="11.5" fill="#64748B">CID: ${escapeXml(creation.proof.cid)}</text>
  <text x="64" y="414" font-family="monospace" font-size="11.5" fill="#64748B">SHA-256: ${escapeXml(creation.proof.blockHash.slice(0, 48))}...</text>
  <text x="64" y="440" font-family="monospace" font-size="11.5" fill="#64748B">MERKLE:  ${escapeXml(creation.proof.merkleRoot.slice(0, 48))}...</text>
</svg>`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
