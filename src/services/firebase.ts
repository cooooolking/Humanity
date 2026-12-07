import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { HumanCreation, MarginNote } from '../types/archive';
import { BLUEPRINT_LIMITS } from '../utils/archiveExport';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function fetchPublicCreations(): Promise<HumanCreation[]> {
  const path = 'creations';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      orderBy('blockIndex', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      const blockIndex = Number(data.blockIndex ?? 1);
      const createdAt = toIsoString(data.createdAt);
      return {
        id: docSnap.id,
        accessionNumber: `HUM-${String(blockIndex).padStart(4, '0')}`,
        title: String(data.title ?? ''),
        authorId: String(data.authorId ?? ''),
        authorName: String(data.authorName ?? '无名氏'),
        era: data.era ?? 'contemporary',
        eraLabel: String(data.eraLabel ?? '2026'),
        year: typeof data.year === 'number' ? data.year : 2026,
        lat: typeof data.lat === 'number' ? data.lat : 32.1,
        lng: typeof data.lng === 'number' ? data.lng : 118.8,
        tags:
          Array.isArray(data.tags) && data.tags.length > 0
            ? data.tags.map((t: unknown) => String(t)).slice(0, 5)
            : ['灵魂独白'],
        medium: data.medium ?? 'monologue',
        paperStyle: data.paperStyle ?? 'xuan',
        content: String(data.content ?? ''),
        excerpt: String(data.excerpt ?? ''),
        location: data.location ? String(data.location) : undefined,
        mediaDataUrl: data.mediaDataUrl ? String(data.mediaDataUrl) : undefined,
        visibility: data.visibility === 'private' ? 'private' : 'public',
        resonanceCount: Number(data.resonanceCount ?? 0),
        poolStatus:
          data.poolStatus === 'appraisal' ||
          data.poolStatus === 'takedown_countdown' ||
          data.poolStatus === 'queued_public' ||
          data.poolStatus === 'world_live' ||
          data.poolStatus === 'removed'
            ? data.poolStatus
            : 'appraisal',
        upvotes: Number(data.upvotes ?? 0),
        downvotes: Number(data.downvotes ?? 0),
        revisionCount: Number(data.revisionCount ?? 0),
        takedownDeadlineAt: data.takedownDeadlineAt
          ? String(data.takedownDeadlineAt)
          : undefined,
        queuedAt: data.queuedAt ? String(data.queuedAt) : undefined,
        publishedAt: data.publishedAt ? String(data.publishedAt) : undefined,
        proof: {
          blockIndex,
          previousHash: String(data.previousHash ?? ''),
          contentHash: String(data.contentHash ?? ''),
          merkleRoot: String(data.merkleRoot ?? ''),
          blockHash: String(data.blockHash ?? ''),
          cid: String(data.cid ?? ''),
          timestamp: createdAt,
          nonce: 0,
        },
        createdAt,
        source: 'community',
        marginNotes: [],
      };
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED') || msg.includes('index')) {
      console.warn('Public creations query skipped:', msg);
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishCreationToFirestore(creation: HumanCreation): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('请先登录后再同步到公共区块链档案库。');
  const path = `creations/${creation.id}`;

  const payload: Record<string, unknown> = {
    title: creation.title.trim().slice(0, BLUEPRINT_LIMITS.titleMax),
    authorId: user.uid,
    authorName: creation.authorName.trim().slice(0, BLUEPRINT_LIMITS.authorNameMax),
    era: creation.era,
    eraLabel: creation.eraLabel.trim().slice(0, BLUEPRINT_LIMITS.eraLabelMax),
    year: creation.year,
    lat: creation.lat,
    lng: creation.lng,
    tags: creation.tags.slice(0, 5),
    medium: creation.medium,
    paperStyle: creation.paperStyle,
    content: creation.content.trim().slice(0, BLUEPRINT_LIMITS.contentMax),
    excerpt: creation.excerpt.trim().slice(0, BLUEPRINT_LIMITS.excerptMax),
    visibility: creation.visibility,
    resonanceCount: 0,
    poolStatus: 'appraisal',
    upvotes: 0,
    downvotes: 0,
    revisionCount: 0,
    blockIndex: creation.proof.blockIndex,
    previousHash: creation.proof.previousHash,
    contentHash: creation.proof.contentHash,
    merkleRoot: creation.proof.merkleRoot,
    blockHash: creation.proof.blockHash,
    cid: creation.proof.cid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (creation.location?.trim()) {
    payload.location = creation.location.trim().slice(0, BLUEPRINT_LIMITS.locationMax);
  }
  if (creation.mediaDataUrl && creation.mediaDataUrl.length <= BLUEPRINT_LIMITS.mediaDataUrlMax) {
    payload.mediaDataUrl = creation.mediaDataUrl;
  }

  try {
    await setDoc(doc(db, 'creations', creation.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordAtomicAppraisalVote(
  creationId: string,
  vote: 'up' | 'down',
  nextStatus: HumanCreation['poolStatus'],
  nextDeadline?: string,
  nextQueuedAt?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `creations/${creationId}/votes/${user.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'creations', creationId, 'votes', user.uid), {
      userId: user.uid,
      creationId,
      vote,
      createdAt: serverTimestamp(),
    });
    const updatePayload: Record<string, unknown> = {
      poolStatus: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (vote === 'up') updatePayload.upvotes = increment(1);
    else updatePayload.downvotes = increment(1);
    if (nextDeadline) updatePayload.takedownDeadlineAt = nextDeadline;
    if (nextQueuedAt) updatePayload.queuedAt = nextQueuedAt;

    batch.update(doc(db, 'creations', creationId), updatePayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addMarginNoteToFirestore(
  creationId: string,
  noteId: string,
  authorName: string,
  body: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `creations/${creationId}/notes/${noteId}`;
  try {
    await setDoc(doc(db, 'creations', creationId, 'notes', noteId), {
      creationId,
      authorId: user.uid,
      authorName: authorName.trim().slice(0, BLUEPRINT_LIMITS.authorNameMax),
      body: body.trim().slice(0, BLUEPRINT_LIMITS.marginNoteMax),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchNotesForCreation(creationId: string): Promise<MarginNote[]> {
  const path = `creations/${creationId}/notes`;
  try {
    const q = query(collection(db, 'creations', creationId, 'notes'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        creationId: String(data.creationId ?? creationId),
        authorId: String(data.authorId ?? ''),
        authorName: String(data.authorName ?? '读者'),
        body: String(data.body ?? ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function recordAtomicResonance(creationId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `creations/${creationId}/resonances/${user.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'creations', creationId, 'resonances', user.uid), {
      userId: user.uid,
      creationId,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'creations', creationId), {
      resonanceCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleBookmarkInFirestore(
  creationId: string,
  shouldBookmark: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/bookmarks/${creationId}`;
  const ref = doc(db, 'users', user.uid, 'bookmarks', creationId);
  try {
    if (shouldBookmark) {
      await setDoc(ref, {
        userId: user.uid,
        creationId,
        savedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, shouldBookmark ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function fetchUserBookmarks(userId: string): Promise<string[]> {
  const path = `users/${userId}/bookmarks`;
  try {
    const q = query(
      collection(db, 'users', userId, 'bookmarks'),
      where('userId', '==', userId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().creationId ?? d.id));
  } catch {
    return [];
  }
}
