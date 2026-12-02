/**
 * Dirty Dozen security rule verification vectors for /users/{userId}/transactions/{transactionId}.
 * Mirrors the exact invariants enforced in firestore.rules and firebase-blueprint.json.
 */

export interface DirtyDozenCase {
  name: string;
  authUid: string | null;
  emailVerified: boolean;
  pathUserId: string;
  pathTransactionId: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    name: '01. Unauthenticated create',
    authUid: null,
    emailVerified: false,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '02. Unverified email create',
    authUid: 'user_1',
    emailVerified: false,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '03. Cross-user list scraping',
    authUid: 'attacker_uid',
    emailVerified: true,
    pathUserId: 'victim_uid',
    pathTransactionId: 'tx_1',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '04. UID spoofing in payload',
    authUid: 'attacker_uid',
    emailVerified: true,
    pathUserId: 'attacker_uid',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'victim_uid', type: 'expense', amount: 15000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '05. Shadow field injection',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'user_1', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '06. Negative or zero amount',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'user_1', amount: -1000 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '07. Type poisoning (string amount)',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'user_1', amount: '50000' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '08. Invalid date format',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'user_1', date: '29/11/2026' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '09. Oversized title (Denial of Wallet)',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'user_1', title: 'A'.repeat(200) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '10. Path ID poisoning',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx$bad!id',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '11. Client-forged createdAt timestamp',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'create',
    payload: { userId: 'user_1', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '12. Immutable source or userId mutation on update',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'tx_1',
    operation: 'update',
    payload: { source: 'manual', userId: 'other_user' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const CUSTOM_CATEGORY_DENY_CASES: DirtyDozenCase[] = [
  {
    name: 'C1. Unauthenticated custom category create',
    authUid: null,
    emailVerified: false,
    pathUserId: 'user_1',
    pathTransactionId: 'cat_1',
    operation: 'create',
    payload: { name: 'Investasi', colorKey: 'emerald' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: 'C2. Invalid colorKey value poisoning',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'cat_1',
    operation: 'create',
    payload: { userId: 'user_1', name: 'Investasi', colorKey: 'neon_pink' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: 'C3. Oversized custom category name (>60 chars)',
    authUid: 'user_1',
    emailVerified: true,
    pathUserId: 'user_1',
    pathTransactionId: 'cat_1',
    operation: 'create',
    payload: { userId: 'user_1', name: 'K'.repeat(80), colorKey: 'sky' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

