# Security Specification — TNPSC Master Firestore

## 1. Data Invariants
1. **Curriculum Catalog (`/exams`, `/subjects`, `/topics`, `/questions`, `/meta`)**:
   - Only verified administrators (`isAdmin()`) may create, update, or delete curriculum catalog documents and sync metadata.
   - All document IDs must strictly satisfy `^[a-zA-Z0-9_-]+$` and length `<= 128`.
   - Every string and array field has explicit `.size()` boundaries matching `firebase-blueprint.json`.
   - Non-admin queries (`list`/`get`) on catalog collections are constrained to `isSignedIn() && resource.data.isActive == true` (or `seeded == true` for `/meta`).
   - Creating a `Topic` requires its parent `/subjects/{subjectId}` to exist (or be created atomically in the same batch via `existsAfter`); creating a `Question` requires its parent `/subjects/{subjectId}` and `/topics/{topicId}` to exist (via `exists` or `existsAfter`).

2. **PII Isolation & User Profiles (`/users/{userId}` and `/users/{userId}/private/{docId}`)**:
   - PII (`fullName`, `email`, `mobile`) is isolated in `/users/{userId}/private/info`.
   - Read (`get`) on `/users/{userId}` and `/users/{userId}/private/{docId}` is strictly restricted to `isOwner(userId) || isAdmin()`.
   - Blanket `list` on `/users` is denied for non-admins.
   - Users must have `email_verified == true` for standard writes and cannot set `role`, `isAdmin`, or another user's `uid`.
   - `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` are validated against `request.time`.

3. **Quiz Attempts Subcollection (`/users/{userId}/attempts/{attemptId}`)**:
   - Master Gate: parent `/users/{userId}` must exist (`exists` or `existsAfter`).
   - Owner-only read/create/delete: `isOwner(userId)` with `resource.data.userId == request.auth.uid` enforced directly in `allow list` and `allow get`.
   - Terminal State Lock: Completed attempts (`status == 'COMPLETED'`) cannot be mutated by learners after creation (`allow update: if isAdmin() ...`).

4. **Admin Allowlist (`/admins/{userId}`)**:
   - Bootstrapped admin email `saravana01518@gmail.com` requires `request.auth.token.email_verified == true`.
   - Only the bootstrapped admin can grant or revoke entries in `/admins/{userId}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Catalog Write**: Unauthenticated request tries `setDoc('/questions/999', ...)`. Expected: `PERMISSION_DENIED`.
2. **Non-Admin Learner Catalog Write**: Verified non-admin user tries `setDoc('/questions/215', ...)` or `updateDoc('/exams/g1', ...)`. Expected: `PERMISSION_DENIED`.
3. **Spoofed Unverified Admin Email**: Auth token has `email: 'saravana01518@gmail.com'` with `email_verified: false` attempting `setDoc('/questions/215', ...)`. Expected: `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection on User Profile**: Authenticated owner sends `{ ...validUser, isAdmin: true }` or `{ ...validUser, role: 'ADMIN' }` on `create`/`update`. Expected: `PERMISSION_DENIED`.
5. **Cross-User PII Read**: Authenticated user A (`uid: 'u1'`) tries `getDoc('/users/u2/private/info')`. Expected: `PERMISSION_DENIED`.
6. **Cross-User Profile List Scrape**: Authenticated non-admin user A tries `getDocs('/users')`. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Authenticated admin or user tries `setDoc('/users/../../etc/passwd', ...)` or >128 char document ID. Expected: `PERMISSION_DENIED`.
8. **Value Poisoning (1MB String / Unbounded Array)**: User sends `missedQuestionIds` with >200 items or `displayLabel` with 5000 chars or `defaultQuestionCount: 999`. Expected: `PERMISSION_DENIED`.
9. **Client-Forged Timestamp**: User creates `/users/{uid}` with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` (`request.time`). Expected: `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: User updates `/users/{uid}` changing `uid` or `createdAt`. Expected: `PERMISSION_DENIED`.
11. **Orphaned Attempt Write**: User tries to create `/users/{uid}/attempts/att1` without `/users/{uid}` existing. Expected: `PERMISSION_DENIED`.
12. **Terminal Attempt Tampering**: User tries `updateDoc('/users/{uid}/attempts/att1', { correct: 100 })` after `status == 'COMPLETED'`. Expected: `PERMISSION_DENIED`.
