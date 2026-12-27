# Fursat Café — Security Specification (Payload-First TDD)

## 1. Data Invariants

1. **Identity & Ownership**: Every user profile (`/users/{userId}`) belongs strictly to `userId == request.auth.uid`. Every order (`/orders/{orderId}`) belongs strictly to its creator (`userId == request.auth.uid`). No user may spoof another user's `userId` on create or mutate `userId` on update.
2. **PII Isolation**: Email addresses, phone numbers, and delivery addresses are stored only in `/users/{userId}` and `/orders/{orderId}`. Non-owners cannot `get` or `list` another user's profile or orders.
3. **Verified Identity for Writes**: All client writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Admin Bootstrap & Privilege Integrity**: Admin privileges come only from a verified admin email (`rnmaurya669@gmail.com` with `email_verified == true`) or a read-only `/admins/{uid}` document. Users cannot self-assign `role` or `isAdmin` fields on `/users/{userId}` or write to `/admins`.
5. **Order Pricing & Total Integrity**: On creation, `subtotal >= 0`, `deliveryFee >= 0`, `total == subtotal + deliveryFee`, `status == 'placed'`, and `createdAt == request.time`, `updatedAt == request.time`.
6. **Atomic Parent-Child Orders**: Order line items (`/orders/{orderId}/items/{itemId}`) must reference an existing (or same-batch `existsAfter`/`getAfter`) parent `/orders/{orderId}` owned by `request.auth.uid`.
7. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, customers cannot reopen or modify it. Only admins may correct statuses if needed.
8. **Strict Schema & Bounds**: Every document write validates required + allowed keys (`hasAll` + `hasOnly`), exact primitive types, and explicit `.size()` bounds on every string. Every single-document path ID matches `^[a-zA-Z0-9_-]{1,128}$`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Shadow Field Injection on User Profile**: Creating `/users/u1` with `{ displayName, email, createdAt, updatedAt, isAdmin: true }` → MUST FAIL (`hasOnly` rejects `isAdmin`).
2. **Profile Cross-User Read (PII Leak)**: User B attempting `get /users/u1` → MUST FAIL (`isOwner || isAdmin`).
3. **Unverified Admin Email Spoof**: User with `{ email: "rnmaurya669@gmail.com", email_verified: false }` attempting `list /orders` → MUST FAIL (`email_verified == true` required).
4. **Self-Promote via `/admins` Write**: User A writing `/admins/u1` → MUST FAIL (`allow read, write: if false`).
5. **Order Identity Spoof**: User A creating `/orders/ord1` with `userId: "userB"` → MUST FAIL (`incoming().userId == request.auth.uid`).
6. **Status Shortcutting on Create**: User A creating `/orders/ord1` with `status: "delivered"` → MUST FAIL (`incoming().status == 'placed'`).
7. **Total Tampering**: User A creating `/orders/ord1` with `subtotal: 300, deliveryFee: 30, total: 1` → MUST FAIL (`total == subtotal + deliveryFee`).
8. **Forged Timestamp**: User A creating `/orders/ord1` with a past client `createdAt` timestamp → MUST FAIL (`createdAt == request.time`).
9. **Blanket Order List Scraping**: User A querying `/orders` without `where('userId', '==', 'userA')` → MUST FAIL (`resource.data.userId == request.auth.uid || isAdmin()`).
10. **Terminal State Reopen**: User A updating a `cancelled` order back to `placed` → MUST FAIL (only `placed -> cancelled` permitted for customers).
11. **Orphaned Order Line Item**: User A creating `/orders/missingOrder/items/i1` without a valid parent order owned by User A → MUST FAIL (`existsAfter` + `getAfter` ownership check).
12. **Path/Value Poisoning**: Creating `/orders/invalid$id!{1500chars}` or updating `note` to a 5,000-character string or wrong type (`note: 12345`) → MUST FAIL (`isValidId` + `isValidOrder` type/size validation).
