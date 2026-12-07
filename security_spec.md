# Security Specification — 我是人 (I Am Human)

## 1. Data Invariants
1. **Identity Integrity**: Every `Creation`, `MarginNote`, `Resonance`, and `Bookmark` must bind `authorId`/`userId` strictly to `request.auth.uid` with verified email (`request.auth.token.email_verified == true`).
2. **Cryptographic Immutability**: Once a `Creation` is sealed on creation, its `authorId`, `createdAt`, `blockIndex`, `previousHash`, `contentHash`, `merkleRoot`, `blockHash`, and `cid` are immutable forever.
3. **Master Gate Relational Sync**: `MarginNote` and `Resonance` subcollection writes require the parent `/creations/{creationId}` document to exist and be `visibility == 'public'` (or owned by the caller).
4. **Atomicity Guarantee**: Incrementing `creations/{creationId}.resonanceCount` requires a synchronous atomic write of `creations/{creationId}/resonances/{uid}` verified via `existsAfter(...)`, incrementing by strictly `+1`.
5. **PII Isolation & Private Bookmarks**: Zero PII (email/phone) is stored in public collections. `users/{userId}/bookmarks/{creationId}` is strictly private to `userId == request.auth.uid`.
6. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `savedAt` timestamps must strictly equal `request.time`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Creation**: Authenticated user A writes `creations/c1` with `authorId: "userB"`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Authenticated user writes `creations/c1` including ghost field `isVerified: true`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `creations/c1`. Expected: `PERMISSION_DENIED`.
4. **Client Timestamp Forgery**: Creation payload sets `createdAt` to a past timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
5. **Path ID Poisoning**: Document ID contains spaces or exceeds 128 chars (`creations/../../evil id`). Expected: `PERMISSION_DENIED`.
6. **Hash Tampering on Update**: Author attempts to alter `blockHash` or `contentHash` on an existing creation. Expected: `PERMISSION_DENIED`.
7. **Non-Atomic Resonance Inflation**: User updates `resonanceCount` by `+10` without creating their `/resonances/{uid}` document. Expected: `PERMISSION_DENIED`.
8. **Orphan Margin Note**: User creates a note under non-existent `/creations/missing-id/notes/n1`. Expected: `PERMISSION_DENIED`.
9. **Private Creation Leak**: Non-owner reads or lists a creation where `visibility == 'private'`. Expected: `PERMISSION_DENIED`.
10. **Cross-User Bookmark Access**: User A reads or writes `/users/userB/bookmarks/c1`. Expected: `PERMISSION_DENIED`.
11. **Oversized Content DoS**: Creation payload sends a 10,000-character `content` string (> 6,000 limit) or 100-character `title` (> 80 limit). Expected: `PERMISSION_DENIED`.
12. **Value Poisoning on Update**: Author updates allowed field `title` to a boolean `true` instead of a string. Expected: `PERMISSION_DENIED`.
