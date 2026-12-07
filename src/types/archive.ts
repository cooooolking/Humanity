export type EraCategory = 'ancient' | 'manuscript' | 'contemporary' | 'future';

export type CreationMedium = 'monologue' | 'sketch' | 'voice' | 'artifact';

export type PaperStyle = 'xuan' | 'kraft' | 'stone';

export type ArchiveVisibility = 'public' | 'private';

export type DensityMode = 'balanced' | 'dense' | 'focused';

/**
 * Lifecycle status of a human creation under the community appraisal governance rules:
 * - appraisal: newly submitted, open in the Appraisal Pool for free comments / upvotes / downvotes
 * - takedown_countdown: <= 100 interactions AND downvotes > 5 * upvotes; creator notified to revise
 * - queued_public: cleared appraisal (>100 interactions OR <50% downvote share), queued for 1000/day release
 * - world_live: released into the 3D Earth globe & public archive gallery
 * - removed: countdown expired without creator revision or community rescue
 */
export type PoolStatus =
  | 'appraisal'
  | 'takedown_countdown'
  | 'queued_public'
  | 'world_live'
  | 'removed';

export type AppraisalVoteChoice = 'up' | 'down';

export interface MarginNote {
  id: string;
  creationId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  isSystemEvent?: boolean;
}

export interface BlockchainProof {
  blockIndex: number;
  previousHash: string;
  contentHash: string;
  merkleRoot: string;
  blockHash: string;
  cid: string;
  timestamp: string;
  nonce: number;
}

export interface HumanCreation {
  id: string;
  accessionNumber: string;
  title: string;
  authorId: string;
  authorName: string;
  era: EraCategory;
  eraLabel: string;
  year: number;
  lat: number;
  lng: number;
  tags: string[];
  medium: CreationMedium;
  paperStyle: PaperStyle;
  content: string;
  excerpt: string;
  location?: string;
  imageUrl?: string;
  imageCaption?: string;
  mediaDataUrl?: string;
  svgSketch?: string;
  voiceRhythm?: number[];
  visibility: ArchiveVisibility;
  resonanceCount: number;
  proof: BlockchainProof;
  createdAt: string;
  source: 'curated' | 'community' | 'local';
  marginNotes: MarginNote[];
  // Appraisal Pool & Public Queue Governance fields
  poolStatus: PoolStatus;
  upvotes: number;
  downvotes: number;
  revisionCount: number;
  takedownDeadlineAt?: string;
  queuedAt?: string;
  publishedAt?: string;
}

export interface AmbientSpark {
  id: string;
  title: string;
  authorName: string;
  year: number;
  era: EraCategory;
  eraLabel: string;
  lat: number;
  lng: number;
  location: string;
  tags: string[];
  medium: CreationMedium;
  excerpt: string;
  isAmbient: true;
}

export type GlobeSparkItem =
  | (HumanCreation & { isAmbient?: false })
  | AmbientSpark;

export interface CreationDraftInput {
  title: string;
  authorName: string;
  era: EraCategory;
  eraLabel: string;
  year: number;
  lat: number;
  lng: number;
  tags: string[];
  medium: CreationMedium;
  paperStyle: PaperStyle;
  content: string;
  location?: string;
  mediaDataUrl?: string;
  voiceRhythm?: number[];
  visibility: ArchiveVisibility;
}

export interface ValidationErrors {
  title?: string;
  authorName?: string;
  eraLabel?: string;
  content?: string;
  location?: string;
  mediaDataUrl?: string;
  tags?: string;
}

export type ActiveTab = 'globe' | 'appraisal' | 'archive' | 'ledger' | 'collection';
