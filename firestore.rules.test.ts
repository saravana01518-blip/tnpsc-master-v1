/**
 * Security Rules Verification Spec (Phase 0 TDD)
 * Maps each of the "Dirty Dozen" adversarial payloads to expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  actor: { uid: string | null; email?: string; emailVerified?: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Unauthenticated user cannot create a question',
    actor: { uid: null },
    operation: 'create',
    path: 'questions/999',
    payload: { id: 999, code: 'X', en: 'Test', ta: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    title: 'Non-admin learner cannot write to syllabus subjects',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'create',
    path: 'subjects/hacked',
    payload: { id: 'hacked', en: 'Hacked', ta: 'Hacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    title: 'Admin email with email_verified=false is denied',
    actor: { uid: 'spoof-1', email: 'saravana01518@gmail.com', emailVerified: false },
    operation: 'create',
    path: 'exams/g9',
    payload: { id: 'g9', num: 'IX', en: 'Spoof', ta: 'Spoof', order: 9, isActive: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'User cannot inject ghost RBAC field role/isAdmin on profile create',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'create',
    path: 'users/learner-1',
    payload: { uid: 'learner-1', displayLabel: 'Learner', isAdmin: true, role: 'ADMIN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'User cannot read another user PII document',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'get',
    path: 'users/learner-2/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    title: 'Non-admin cannot blanket-list /users collection',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    title: 'Invalid path document ID poisoning is rejected',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'create',
    path: `users/${'a'.repeat(129)}`,
    payload: { uid: 'learner-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    title: 'Out-of-bounds defaultQuestionCount (>200) or oversized displayLabel rejected',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'update',
    path: 'users/learner-1',
    payload: { defaultQuestionCount: 9999, displayLabel: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    title: 'Backdated client createdAt timestamp rejected (must equal request.time)',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'create',
    path: 'users/learner-1',
    payload: { uid: 'learner-1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    title: 'Immutable uid or createdAt cannot be modified on update',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'update',
    path: 'users/learner-1',
    payload: { uid: 'learner-2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    title: 'Orphaned attempt write without parent /users/{uid} rejected',
    actor: { uid: 'orphan-user', email: 'orphan@example.com', emailVerified: true },
    operation: 'create',
    path: 'users/orphan-user/attempts/ses-1',
    payload: { sessionId: 'ses-1', userId: 'orphan-user', status: 'COMPLETED' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    title: 'Completed quiz attempt cannot be altered by learner after submission',
    actor: { uid: 'learner-1', email: 'learner@example.com', emailVerified: true },
    operation: 'update',
    path: 'users/learner-1/attempts/ses-1',
    payload: { correct: 100, accuracyPct: 100 },
    expected: 'PERMISSION_DENIED',
  },
];
