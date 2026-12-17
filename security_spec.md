# Security Specification — Danf Group (`eldanafgroup.ai.studio`)

## 1. Data Invariants
1. **Verified Owner Authority**: Only the verified Google account `ya780917@gmail.com` (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'ya780917@gmail.com'`) can mutate showroom inventory (`/fleetUnits/{unitId}`), read customer inquiries (`/inquiries/{inquiryId}`), change inquiry statuses, or delete inquiries.
2. **PII Isolation**: Customer inquiries contain phone numbers and emails and MUST never be readable (`get` or `list`) by unauthenticated visitors or non-owner Google users.
3. **Immutable Audit & Strict Keys**: Public inquiry creation MUST have `status == 'new'`, `createdAt == request.time`, `updatedAt == request.time`, and only allowlisted fields (`hasAll` + `hasOnly`). Owner inquiry updates MUST preserve `createdAt` and only touch `status` and `updatedAt`.
4. **Path Hardening & Size Bounds**: Every document ID must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string/number field is bounded to prevent resource exhaustion.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated or non-owner user attempts to create/update/delete `/fleetUnits/unit-1`.
2. Unverified email claim (`email: 'ya780917@gmail.com'`, `email_verified: false`) attempts owner read/write.
3. Unauthenticated visitor attempts `get` or `list` on `/inquiries`.
4. Non-owner authenticated user (`other@gmail.com`) attempts `get` or `list` on `/inquiries`.
5. Public visitor submits inquiry with `status: 'confirmed'` instead of `'new'`.
6. Public visitor submits inquiry with ghost shadow field (`isAdmin: true` or `extra: 'x'`).
7. Public visitor submits inquiry with forged client timestamp (`createdAt: new Date(0)` instead of `request.time`).
8. Public visitor submits inquiry with oversized message (`message.length > 500`) or empty/too-short name (`name: 'A'`).
9. Owner inquiry update attempting to alter customer `phone` or `createdAt`.
10. Owner inquiry update with invalid status (`status: 'hacked'`).
11. Fleet unit write with invalid path ID (`unit$bad` or `> 128` chars) or `id != unitId`.
12. Fleet unit write with oversized image string (`> 350000` chars) or negative price (`price: -10`).
