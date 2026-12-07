import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  ActiveTab,
  AppraisalVoteChoice,
  CreationDraftInput,
  DensityMode,
  HumanCreation,
  MarginNote,
} from './types/archive';
import {
  buildAmbientHistoricalSparks,
  buildCuratedSeedCreations,
} from './data/seedCreations';
import { buildExcerpt } from './utils/archiveExport';
import { GENESIS_PREVIOUS_HASH, sealCreationBlock } from './utils/blockchain';
import {
  DAILY_PUBLIC_POOL_QUOTA,
  evaluateAppraisalTransition,
  getCommentCount,
  selectDailyPublicQueueReleases,
} from './utils/appraisalPool';
import { timelinePosToYear, yearToTimelinePos } from './utils/globeSpatial';
import {
  addMarginNoteToFirestore,
  fetchNotesForCreation,
  fetchPublicCreations,
  fetchUserBookmarks,
  publishCreationToFirestore,
  recordAtomicAppraisalVote,
  recordAtomicResonance,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
  toggleBookmarkInFirestore,
} from './services/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { EarthGlobeView, type StudioPrefillContext } from './components/EarthGlobeView';
import { AppraisalPoolView } from './components/AppraisalPoolView';
import { ArchiveGallery } from './components/ArchiveGallery';
import { BlockchainLedgerView } from './components/BlockchainLedgerView';
import { CollectionView } from './components/CollectionView';
import { ArtifactDetailModal } from './components/ArtifactDetailModal';
import { CreationStudioModal } from './components/CreationStudioModal';

const STORAGE_LOCAL_CREATIONS = 'iamhuman_local_creations_v1';
const STORAGE_BOOKMARKS = 'iamhuman_bookmarks_v1';
const STORAGE_RESONANCES = 'iamhuman_resonances_v1';
const STORAGE_LOCAL_NOTES = 'iamhuman_local_notes_v1';
const STORAGE_POOL_OVERRIDES = 'iamhuman_pool_overrides_v1';

type CreationPoolOverride = Partial<
  Pick<
    HumanCreation,
    | 'title'
    | 'authorName'
    | 'era'
    | 'eraLabel'
    | 'year'
    | 'lat'
    | 'lng'
    | 'tags'
    | 'location'
    | 'content'
    | 'excerpt'
    | 'paperStyle'
    | 'proof'
    | 'poolStatus'
    | 'upvotes'
    | 'downvotes'
    | 'revisionCount'
    | 'takedownDeadlineAt'
    | 'queuedAt'
    | 'publishedAt'
  >
>;

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota failures gracefully
  }
}

function normalizeLocalCreation(item: HumanCreation): HumanCreation {
  return {
    ...item,
    year: typeof item.year === 'number' ? item.year : 2026,
    lat: typeof item.lat === 'number' ? item.lat : 32.1,
    lng: typeof item.lng === 'number' ? item.lng : 118.8,
    tags: Array.isArray(item.tags) && item.tags.length > 0 ? item.tags : ['灵魂独白'],
    poolStatus: item.poolStatus ?? 'appraisal',
    upvotes: typeof item.upvotes === 'number' ? item.upvotes : 0,
    downvotes: typeof item.downvotes === 'number' ? item.downvotes : 0,
    revisionCount: typeof item.revisionCount === 'number' ? item.revisionCount : 0,
  };
}

function ArchiveAppShell() {
  const curatedSeeds = useMemo(() => buildCuratedSeedCreations(), []);
  const ambientSparks = useMemo(() => buildAmbientHistoricalSparks(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('globe');
  const [timelinePos, setTimelinePos] = useState<number>(950); // Today 2026 CE
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [densityMode, setDensityMode] = useState<DensityMode>('balanced');
  const [focusSparkId, setFocusSparkId] = useState<string | null>(null);
  const [studioPrefill, setStudioPrefill] = useState<StudioPrefillContext | null>(null);
  const [revisingCreationId, setRevisingCreationId] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [communityCreations, setCommunityCreations] = useState<HumanCreation[]>([]);
  const [localCreations, setLocalCreations] = useState<HumanCreation[]>(() =>
    readStorageJson<HumanCreation[]>(STORAGE_LOCAL_CREATIONS, []).map(normalizeLocalCreation)
  );
  const [poolOverrides, setPoolOverrides] = useState<Record<string, CreationPoolOverride>>(
    () => readStorageJson<Record<string, CreationPoolOverride>>(STORAGE_POOL_OVERRIDES, {})
  );
  const [localNotesByCreation, setLocalNotesByCreation] = useState<
    Record<string, MarginNote[]>
  >(() => readStorageJson<Record<string, MarginNote[]>>(STORAGE_LOCAL_NOTES, {}));
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(
    () => new Set(readStorageJson<string[]>(STORAGE_BOOKMARKS, ['seed-monologue-tremor']))
  );
  const [resonatedIds, setResonatedIds] = useState<Set<string>>(
    () => new Set(readStorageJson<string[]>(STORAGE_RESONANCES, []))
  );
  const [resonanceBonus, setResonanceBonus] = useState<Record<string, number>>({});

  const [selectedCreationId, setSelectedCreationId] = useState<string | null>(null);
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4200);
  };

  useEffect(() => {
    const unsub = subscribeAuth((currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        void fetchUserBookmarks(currentUser.uid).then((ids) => {
          if (ids.length > 0) {
            setBookmarkedIds((prev) => new Set([...prev, ...ids]));
          }
        });
      }
    });

    void fetchPublicCreations().then((items) => {
      if (items.length > 0) {
        setCommunityCreations(items);
      }
    });

    return unsub;
  }, []);

  const allCreations = useMemo(() => {
    const byId = new Map<string, HumanCreation>();
    for (const seed of curatedSeeds) {
      byId.set(seed.id, seed);
    }
    for (const remote of communityCreations) {
      byId.set(remote.id, remote);
    }
    for (const local of localCreations) {
      if (!byId.has(local.id)) {
        byId.set(local.id, local);
      }
    }

    return Array.from(byId.values())
      .map((item) => {
        const override = poolOverrides[item.id];
        const merged = override ? { ...item, ...override } : item;
        const extraNotes = localNotesByCreation[item.id] ?? [];
        const existingIds = new Set(merged.marginNotes.map((n) => n.id));
        const mergedNotes = [
          ...merged.marginNotes,
          ...extraNotes.filter((n) => !existingIds.has(n.id)),
        ];
        return {
          ...merged,
          resonanceCount: merged.resonanceCount + (resonanceBonus[item.id] ?? 0),
          marginNotes: mergedNotes,
        };
      })
      .sort((a, b) => b.proof.blockIndex - a.proof.blockIndex);
  }, [
    curatedSeeds,
    communityCreations,
    localCreations,
    poolOverrides,
    localNotesByCreation,
    resonanceBonus,
  ]);

  // ONLY works that cleared Appraisal Pool + Daily 1,000 Public Queue appear on the World Earth & Public Archive
  const worldLiveCreations = useMemo(
    () => allCreations.filter((c) => c.poolStatus === 'world_live'),
    [allCreations]
  );

  // Count how many of the current creator's works are in takedown_countdown
  const pendingCreatorAlertCount = useMemo(
    () =>
      allCreations.filter(
        (c) =>
          c.poolStatus === 'takedown_countdown' &&
          (c.source === 'local' ||
            c.authorId === 'local-archivist' ||
            (user && c.authorId === user.uid))
      ).length,
    [allCreations, user]
  );

  const selectedCreation = useMemo(
    () => allCreations.find((c) => c.id === selectedCreationId) ?? null,
    [allCreations, selectedCreationId]
  );

  const revisingCreation = useMemo(
    () => allCreations.find((c) => c.id === revisingCreationId) ?? null,
    [allCreations, revisingCreationId]
  );

  useEffect(() => {
    if (!selectedCreation || selectedCreation.source !== 'community') return;
    void fetchNotesForCreation(selectedCreation.id).then((notes) => {
      if (notes.length > 0) {
        setLocalNotesByCreation((prev) => ({
          ...prev,
          [selectedCreation.id]: notes,
        }));
      }
    });
  }, [selectedCreation?.id, selectedCreation?.source]);

  const highestBlock = useMemo(() => {
    return allCreations.reduce<HumanCreation | null>((best, curr) => {
      if (!best || curr.proof.blockIndex > best.proof.blockIndex) return curr;
      return best;
    }, null);
  }, [allCreations]);

  const nextBlockIndex = (highestBlock?.proof.blockIndex ?? 0) + 1;

  const updatePoolOverride = useCallback(
    (creationId: string, patch: CreationPoolOverride) => {
      setPoolOverrides((prev) => {
        const next = {
          ...prev,
          [creationId]: {
            ...(prev[creationId] ?? {}),
            ...patch,
          },
        };
        writeStorageJson(STORAGE_POOL_OVERRIDES, next);
        return next;
      });
    },
    []
  );

  const openStudioDefault = useCallback(() => {
    setRevisingCreationId(null);
    setStudioPrefill({
      year: timelinePosToYear(timelinePos),
      lat: 32.1,
      lng: 118.8,
      tag: selectedTag !== 'all' ? selectedTag : undefined,
    });
    setIsStudioOpen(true);
  }, [timelinePos, selectedTag]);

  const openStudioWithContext = useCallback((ctx: StudioPrefillContext) => {
    setRevisingCreationId(null);
    setStudioPrefill(ctx);
    setIsStudioOpen(true);
  }, []);

  const openReviseStudio = useCallback((creation: HumanCreation) => {
    setStudioPrefill(null);
    setRevisingCreationId(creation.id);
    setIsStudioOpen(true);
  }, []);

  const handlePublishCreation = async (
    draft: CreationDraftInput,
    revisingId?: string
  ) => {
    const timestamp = new Date().toISOString();

    // Branch A: Creator Revision & Resubmission during takedown_countdown
    if (revisingId) {
      const original = allCreations.find((c) => c.id === revisingId);
      if (original) {
        const revisedProof = sealCreationBlock(
          draft,
          original.proof.blockIndex,
          original.proof.previousHash,
          timestamp
        );
        const nextRevCount = original.revisionCount + 1;
        updatePoolOverride(revisingId, {
          title: draft.title.trim(),
          authorName: draft.authorName.trim(),
          era: draft.era,
          eraLabel: draft.eraLabel.trim(),
          year: draft.year,
          lat: draft.lat,
          lng: draft.lng,
          tags: draft.tags,
          location: draft.location?.trim() || undefined,
          content: draft.content.trim(),
          excerpt: buildExcerpt(draft.content),
          paperStyle: draft.paperStyle,
          proof: revisedProof,
          poolStatus: 'appraisal',
          upvotes: 0,
          downvotes: 0,
          revisionCount: nextRevCount,
          takedownDeadlineAt: undefined,
        });

        // Record revision event in comment ledger so appraisers see what changed
        const sysNote: MarginNote = {
          id: `sys-rev-${Date.now()}`,
          creationId: revisingId,
          authorId: 'system',
          authorName: '鉴定池流转记录',
          body: `创作者已根据社区反馈完成第 ${nextRevCount} 次更正并重新提交，下架倒计时已解除，开启新一轮自由评议。`,
          createdAt: timestamp,
          isSystemEvent: true,
        };
        setLocalNotesByCreation((prev) => {
          const next = {
            ...prev,
            [revisingId]: [...(prev[revisingId] ?? []), sysNote],
          };
          writeStorageJson(STORAGE_LOCAL_NOTES, next);
          return next;
        });

        setIsStudioOpen(false);
        setRevisingCreationId(null);
        setActiveTab('appraisal');
        showNotice(`《${draft.title.trim()}》已更正并重新提交鉴定池，下架倒计时已解除`);
        return;
      }
    }

    // Branch B: New creation enters Appraisal Pool ('appraisal'), NOT World Earth directly
    const previousHash = highestBlock?.proof.blockHash ?? GENESIS_PREVIOUS_HASH;
    const proof = sealCreationBlock(draft, nextBlockIndex, previousHash, timestamp);
    const id = `hum-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const created: HumanCreation = {
      id,
      accessionNumber: `HUM-${String(nextBlockIndex).padStart(4, '0')}`,
      title: draft.title.trim(),
      authorId: user?.uid ?? 'local-archivist',
      authorName: draft.authorName.trim(),
      era: draft.era,
      eraLabel: draft.eraLabel.trim(),
      year: draft.year,
      lat: draft.lat,
      lng: draft.lng,
      tags: draft.tags,
      medium: draft.medium,
      paperStyle: draft.paperStyle,
      content: draft.content.trim(),
      excerpt: buildExcerpt(draft.content),
      location: draft.location?.trim() || undefined,
      mediaDataUrl: draft.mediaDataUrl,
      voiceRhythm: draft.voiceRhythm,
      visibility: draft.visibility,
      resonanceCount: 0,
      proof,
      createdAt: timestamp,
      source: user ? 'community' : 'local',
      marginNotes: [],
      poolStatus: 'appraisal',
      upvotes: 0,
      downvotes: 0,
      revisionCount: 0,
    };

    if (user) {
      try {
        await publishCreationToFirestore(created);
        setCommunityCreations((prev) => [created, ...prev]);
      } catch {
        const fallbackLocal: HumanCreation = { ...created, source: 'local' };
        const nextLocal = [fallbackLocal, ...localCreations];
        setLocalCreations(nextLocal);
        writeStorageJson(STORAGE_LOCAL_CREATIONS, nextLocal);
      }
    } else {
      const nextLocal = [created, ...localCreations];
      setLocalCreations(nextLocal);
      writeStorageJson(STORAGE_LOCAL_CREATIONS, nextLocal);
    }

    setIsStudioOpen(false);
    setActiveTab('appraisal');
    showNotice(
      `《${created.title}》已投入「鉴定池」等待社区自由评议，通过并完成每日千条排队后将点亮星图地球`
    );
  };

  const handleAppraisalVote = useCallback(
    (creationId: string, vote: AppraisalVoteChoice) => {
      const target = allCreations.find((c) => c.id === creationId);
      if (!target) return;

      const nextUp = target.upvotes + (vote === 'up' ? 1 : 0);
      const nextDown = target.downvotes + (vote === 'down' ? 1 : 0);
      const commentCount = getCommentCount(target);
      const nowIso = new Date().toISOString();

      const evaluation = evaluateAppraisalTransition(
        target.poolStatus,
        nextUp,
        nextDown,
        commentCount,
        nowIso,
        target.takedownDeadlineAt,
        target.queuedAt
      );

      updatePoolOverride(creationId, {
        upvotes: nextUp,
        downvotes: nextDown,
        poolStatus: evaluation.nextStatus,
        takedownDeadlineAt: evaluation.takedownDeadlineAt,
        queuedAt: evaluation.queuedAt,
      });

      if (user && target.source === 'community') {
        void recordAtomicAppraisalVote(
          creationId,
          vote,
          evaluation.nextStatus,
          evaluation.takedownDeadlineAt,
          evaluation.queuedAt
        ).catch(() => {});
      }

      if (evaluation.nextStatus !== target.poolStatus) {
        showNotice(`《${target.title}》：${evaluation.reason}`);
      }
    },
    [allCreations, updatePoolOverride, user]
  );

  const handleReleaseDailyQueue = useCallback(() => {
    const nowIso = new Date().toISOString();
    const todayDateKey = nowIso.slice(0, 10);
    const { eligibleToReleaseIds, remainingQuota } = selectDailyPublicQueueReleases(
      allCreations,
      todayDateKey,
      DAILY_PUBLIC_POOL_QUOTA
    );

    if (eligibleToReleaseIds.length === 0) {
      showNotice(`今日公共池配额（${DAILY_PUBLIC_POOL_QUOTA} 条）已无待释放作品`);
      return;
    }

    const firstReleased = allCreations.find((c) => c.id === eligibleToReleaseIds[0]);

    setPoolOverrides((prev) => {
      const next = { ...prev };
      for (const id of eligibleToReleaseIds) {
        next[id] = {
          ...(next[id] ?? {}),
          poolStatus: 'world_live',
          publishedAt: nowIso,
        };
      }
      writeStorageJson(STORAGE_POOL_OVERRIDES, next);
      return next;
    });

    if (firstReleased) {
      if (firstReleased.year > timelinePosToYear(timelinePos)) {
        setTimelinePos(yearToTimelinePos(firstReleased.year));
      }
      setSelectedTag('all');
      setFocusSparkId(firstReleased.id);
    }

    setActiveTab('globe');
    showNotice(
      `已按每日 1,000 条配额释放 ${eligibleToReleaseIds.length} 件作品登上星图地球（今日剩余配额 ${
        remainingQuota - eligibleToReleaseIds.length
      } 条）`
    );
  }, [allCreations, timelinePos]);

  const handleToggleBookmark = (creationId: string) => {
    const next = new Set(bookmarkedIds);
    const shouldAdd = !next.has(creationId);
    if (shouldAdd) next.add(creationId);
    else next.delete(creationId);
    setBookmarkedIds(next);
    writeStorageJson(STORAGE_BOOKMARKS, Array.from(next));

    if (user) {
      void toggleBookmarkInFirestore(creationId, shouldAdd).catch(() => {});
    }
  };

  const handleResonate = (creationId: string) => {
    if (resonatedIds.has(creationId)) return;
    const nextResonated = new Set(resonatedIds);
    nextResonated.add(creationId);
    setResonatedIds(nextResonated);
    writeStorageJson(STORAGE_RESONANCES, Array.from(nextResonated));

    setResonanceBonus((prev) => ({
      ...prev,
      [creationId]: (prev[creationId] ?? 0) + 1,
    }));

    const target = allCreations.find((c) => c.id === creationId);
    if (user && target?.source === 'community') {
      void recordAtomicResonance(creationId).catch(() => {});
    }
  };

  const handleAddMarginNote = async (
    creationId: string,
    authorName: string,
    body: string
  ) => {
    const nowIso = new Date().toISOString();
    const noteId = `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newNote: MarginNote = {
      id: noteId,
      creationId,
      authorId: user?.uid ?? 'local-reader',
      authorName,
      body,
      createdAt: nowIso,
    };

    const nextNotes = {
      ...localNotesByCreation,
      [creationId]: [...(localNotesByCreation[creationId] ?? []), newNote],
    };
    setLocalNotesByCreation(nextNotes);
    writeStorageJson(STORAGE_LOCAL_NOTES, nextNotes);

    // Re-evaluate governance rules (a comment can push totalInteractions > 100 into public queue!)
    const target = allCreations.find((c) => c.id === creationId);
    if (
      target &&
      (target.poolStatus === 'appraisal' || target.poolStatus === 'takedown_countdown')
    ) {
      const nextCommentCount = getCommentCount(target) + 1;
      const evaluation = evaluateAppraisalTransition(
        target.poolStatus,
        target.upvotes,
        target.downvotes,
        nextCommentCount,
        nowIso,
        target.takedownDeadlineAt,
        target.queuedAt
      );
      if (evaluation.nextStatus !== target.poolStatus) {
        updatePoolOverride(creationId, {
          poolStatus: evaluation.nextStatus,
          takedownDeadlineAt: evaluation.takedownDeadlineAt,
          queuedAt: evaluation.queuedAt,
        });
        showNotice(`《${target.title}》：${evaluation.reason}`);
      }
    }

    if (user && target?.source === 'community') {
      try {
        await addMarginNoteToFirestore(creationId, noteId, authorName, body);
      } catch {
        // Saved locally
      }
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const signedUser = await signInWithGoogle();
      showNotice(`欢迎归来，${signedUser.displayName ?? '档案守护者'}`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '登录未完成，请稍后重试。';
      setAuthError(
        msg.includes('popup-closed')
          ? '登录窗口已关闭。'
          : '无法完成 Google 登录，请检查弹窗权限。'
      );
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    showNotice('已退出云端账户，切换回本地守护模式');
  };

  const handleFocusHandled = useCallback(() => {
    setFocusSparkId(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeTab={activeTab}
        pendingAlertCount={pendingCreatorAlertCount}
        onSelectTab={setActiveTab}
        onOpenStudio={openStudioDefault}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-40 max-w-md px-4 py-2.5 text-xs font-medium ${
            activeTab === 'globe'
              ? 'top-20 left-1/2 -translate-x-1/2 glass-hud text-slate-100'
              : 'bottom-6 right-5 glass-card text-slate-900'
          }`}
        >
          {toastMessage}
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'globe' && (
          <EarthGlobeView
            creations={worldLiveCreations}
            ambientSparks={ambientSparks}
            bookmarkedIds={bookmarkedIds}
            timelinePos={timelinePos}
            onTimelinePosChange={setTimelinePos}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
            densityMode={densityMode}
            onDensityModeChange={setDensityMode}
            focusSparkId={focusSparkId}
            onFocusHandled={handleFocusHandled}
            onSelectCreation={(item) => setSelectedCreationId(item.id)}
            onToggleBookmark={handleToggleBookmark}
            onOpenStudioWithContext={openStudioWithContext}
          />
        )}

        {activeTab === 'appraisal' && (
          <AppraisalPoolView
            creations={allCreations}
            currentUserId={user?.uid ?? null}
            defaultAuthorName={user?.displayName ?? ''}
            onVote={handleAppraisalVote}
            onAddComment={handleAddMarginNote}
            onOpenRevise={openReviseStudio}
            onSelectCreation={(item) => setSelectedCreationId(item.id)}
            onReleaseDailyQueue={handleReleaseDailyQueue}
            onOpenStudio={openStudioDefault}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveGallery
            creations={worldLiveCreations}
            bookmarkedIds={bookmarkedIds}
            resonatedIds={resonatedIds}
            onSelectCreation={(item) => setSelectedCreationId(item.id)}
            onOpenStudio={openStudioDefault}
            onGoToTimeline={() => setActiveTab('globe')}
            onToggleBookmark={handleToggleBookmark}
            onResonate={handleResonate}
          />
        )}

        {activeTab === 'ledger' && (
          <BlockchainLedgerView
            creations={allCreations}
            onSelectCreation={(item) => setSelectedCreationId(item.id)}
          />
        )}

        {activeTab === 'collection' && (
          <CollectionView
            user={user}
            authError={authError}
            creations={allCreations}
            bookmarkedIds={bookmarkedIds}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSelectCreation={(item) => setSelectedCreationId(item.id)}
            onOpenRevise={openReviseStudio}
            onOpenStudio={openStudioDefault}
          />
        )}
      </main>

      {activeTab !== 'globe' && (
        <footer className="border-t border-slate-900/8 bg-white/55 backdrop-blur-sm">
          <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
            <div className="space-y-1">
              <p className="font-brand text-xl font-semibold text-slate-900">Humanity</p>
              <p>以真实地球与时间轴为坐标，永久保存人类的真实创作与精神火花。</p>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('globe')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                星图地球
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('appraisal')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                鉴定池
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('archive')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                纸页馆藏
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ledger')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                链上存证
              </button>
              <button
                type="button"
                onClick={openStudioDefault}
                className="text-sky-700 font-medium hover:underline cursor-pointer"
              >
                投递创作
              </button>
            </div>
          </div>
        </footer>
      )}

      {selectedCreation && (
        <ArtifactDetailModal
          creation={selectedCreation}
          isBookmarked={bookmarkedIds.has(selectedCreation.id)}
          isResonated={resonatedIds.has(selectedCreation.id)}
          defaultAuthorName={user?.displayName ?? ''}
          onClose={() => setSelectedCreationId(null)}
          onToggleBookmark={handleToggleBookmark}
          onResonate={handleResonate}
          onAddMarginNote={handleAddMarginNote}
        />
      )}

      {isStudioOpen && (
        <CreationStudioModal
          defaultAuthorName={user?.displayName ?? ''}
          isSignedIn={Boolean(user)}
          nextBlockIndex={nextBlockIndex}
          initialContext={studioPrefill}
          revisingCreation={revisingCreation}
          onClose={() => {
            setIsStudioOpen(false);
            setRevisingCreationId(null);
          }}
          onPublish={handlePublishCreation}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArchiveAppShell />
    </ErrorBoundary>
  );
}
