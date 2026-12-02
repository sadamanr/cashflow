# Security Specification & Dirty Dozen Payloads

## 1. Data Invariants
1. A transaction under `/users/{userId}/transactions/{transactionId}` can only be read, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Both `userId` and `transactionId` path parameters must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.
3. Every transaction document must have `data.userId == userId`, positive numeric `amount` (`> 0` and `<= 100000000000`), valid `type` (`'expense' | 'income'`), valid `source` (`'manual' | 'ai_image' | 'ai_text'`), bounded `title` (`1..140`), bounded `category` (`1..60`), strict `YYYY-MM-DD` `date`, and optional bounded `notes` (`<= 500`).
4. `createdAt` and `updatedAt` must match `request.time` on creation; `createdAt`, `userId`, and `source` are immutable on updates while `updatedAt` must equal `request.time`.
5. No unknown/shadow keys are permitted (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).
6. Custom categories under `/users/{userId}/categories/{categoryId}` are strictly owned by the verified user, require `name` (`1..60`), a valid `colorKey` from the curated palette allowlist, and `request.time` timestamps.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating a transaction with `auth == null`.
2. **Unverified Email**: Creating a transaction where `email_verified == false`.
3. **Cross-User Read/List**: Reading or listing `/users/victimUid/transactions` or `/users/victimUid/categories` as `attackerUid`.
4. **UID Spoofing on Create**: Writing `/users/attackerUid/transactions/tx1` with `userId: "victimUid"`.
5. **Shadow Field Injection**: Creating a transaction or category with extra field `isAdmin: true`.
6. **Negative / Zero Amount**: Creating a transaction with `amount: -50000` or `amount: 0`.
7. **Type Poisoning**: Creating a transaction with `amount: "50000"` (string instead of number).
8. **Date Format Poisoning**: Creating a transaction with `date: "29/11/2026"` or oversized string.
9. **Oversized Title / Category Name (Denial of Wallet)**: Creating a transaction with a 50KB `title` or a custom category with >60 chars `name`.
10. **Path ID Poisoning**: Creating a document with `transactionId` or `categoryId` containing invalid characters (`tx$1` or >128 chars).
11. **Client Timestamp Forgery**: Creating a transaction or category with a client-supplied `createdAt` different from `request.time`.
12. **Immutable Field Mutation on Update**: Updating `userId`, `createdAt`, or `source` on an existing transaction or category.
