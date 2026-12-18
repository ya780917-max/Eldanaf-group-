# Security Summary

**Reviewed Files**: 15 (`server.ts`, `firestore.rules`, `src/App.tsx`, `src/main.tsx`, `src/firebase.ts`, `src/services/firestoreData.ts`, `src/components/OwnerAuthForm.tsx`, `src/components/OwnerDashboard.tsx`, `src/components/StorefrontSections.tsx`, `src/components/ShowroomGallerySection.tsx`, `src/components/QrCodeModal.tsx`, `src/components/Header.tsx`, `src/components/ErrorBoundary.tsx`, `.env.example`, `package.json`)  
**Issues Resolved**: 11  
**Dependency Audit**: `bun audit` checked 453 packages and found 0 vulnerabilities.

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Workspace & Source Path Exposure | `server.ts` | 1219 | Vite development middleware served root workspace files (`server.ts`, `package.json`, `firestore.rules`, and `.data/*.json` files if created) directly over HTTP `200`. | High | Fixed | Added an early blocklist middleware before Vite and static serving that returns HTTP `404` for `/.data`, `/.env*`, `/.git`, `/.aistudio`, `server.ts`, `firestore.rules`, `package.json`, `bun.lock`, and internal docs. |
| Session Revocation on Sign-Out & Password Change | `server.ts`, `src/App.tsx` | 237, 504, 161 | Signing out only cleared the Bearer token from browser state, and changing credentials left older 12-hour tokens valid until expiry. | Medium | Fixed | Added server-side token revocation (`POST /api/auth/logout` with bounded `jti` store) and persisted `tokenVersion` incremented on credential changes so old tokens are rejected immediately. |
| Missing Production HTTPS Redirect & HSTS | `server.ts` | 334 | Responses did not enforce HTTPS redirection in production or emit `Strict-Transport-Security` over TLS proxy connections. | Medium | Fixed | Added production `http -> https` `301` redirect for non-local hosts and `Strict-Transport-Security: max-age=31536000; includeSubDomains` header when TLS is active. |
| Rate-Limit IP Spoofing & Oversized Non-Upload Payloads | `server.ts` | 331, 355 | `trust proxy` accepted arbitrary `X-Forwarded-For` hops (allowing rate-limit bypass) and applied a 4 MB JSON limit globally to all endpoints. | Medium | Fixed | Restricted `trust proxy` to `1` trusted edge hop, added `Retry-After` headers on `429` responses, and narrowed the `4mb` JSON limit to `/api/upload-image` while capping all other API routes at `100kb`. |
| Unprotected Flood / Quota Drain Risk | `server.ts` | 575, 1020 | Public endpoints (`POST /api/inquiries`, `GET /api/showroom-gallery`, `GET /api/showroom-photo`) lacked per-IP rate limiting. | High | Fixed | Added bounded-memory per-IP rate limiters (`checkInquiryRateLimit` and `checkMapsRateLimit`) returning HTTP `429`. |
| Credential-Update Brute-Force & Dead OTP Endpoints | `server.ts`, `.env.example` | 510, 1 | `POST /api/auth/change-credentials` had no rate limit on `currentPassword` verification, and legacy unused OTP endpoints/env docs remained. | Medium | Fixed | Removed unused OTP handlers/env keys and enforced `checkAuthRateLimit` plus strict input length caps before hashing. |
| Missing Security Response Headers | `server.ts` | 350 | Express left `X-Powered-By` enabled and lacked `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and a safe error handler. | Medium | Fixed | Disabled `x-powered-by`, added protective HTTP headers, and added a global error handler that omits internal stack traces. |
| Unbounded Numeric & ID Inputs on Fleet/Inquiry Routes | `server.ts` | 665, 815 | `PATCH /api/fleet-overrides/:id`, `POST /api/fleet-overrides/clear`, and `PATCH`/`DELETE /api/inquiries/:id` lacked strict ID patterns or finite numeric bounds. | Medium | Fixed | Enforced allowlist ID regexes, control-character sanitization, array caps, and `Number.isFinite` range validation. |
| Internal Auth Configuration Leak to Anonymous Callers | `server.ts` | 396 | `GET /api/auth/status` exposed credential storage `source` to unauthenticated callers. | Low | Fixed | Restricted `source` reporting in `/api/auth/status` so unauthenticated callers always receive `'none'`. |
| Private Network URL Acceptance on Stored Image / QR URLs | `server.ts` | 80, 360 | External `https://` image URLs and QR URL inputs did not filter private/loopback hostnames. | Low | Fixed | Added `isPrivateOrLoopbackHost` filter blocking loopback, link-local, and private network hostnames. |
| Oversized Password CPU Exhaustion & Placeholder Exposure | `server.ts`, `src/components/OwnerAuthForm.tsx` | 465, 162 | Multi-megabyte password strings could reach `scryptSync`, and the phone input placeholder previously showed a sample number close to the owner's format. | Medium | Fixed | Enforced upfront length caps (`phone <= 32`, `password <= 128`) before password hashing and set phone placeholders to `010XXXXXXXX`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example` | Google Maps API key (`VITE_GOOGLE_MAPS_API_KEY`) and owner credentials (`ADMIN_PHONE` / `ADMIN_PASSWORD`) are read strictly on the server via `process.env` and never bundled into client JavaScript. |
| Password Hashing | `server.ts` | Owner-claimed passwords are hashed with `crypto.scryptSync` + 16-byte random salt (`crypto.randomBytes`) and compared with `crypto.timingSafeEqual`. |
| Session Tokens & Memory Storage | `server.ts`, `src/App.tsx` | Owner Bearer tokens are HMAC-SHA256 signed with 12-hour expiry, versioned against credential changes, revocable via `/api/auth/logout`, and held strictly in React state memory (never `localStorage` or `sessionStorage`). |
| Workspace File Isolation | `server.ts` | `.data/`, `.env*`, `server.ts`, `firestore.rules`, and `package.json` return HTTP `404` before reaching Vite or static serving. |
| Image Upload & File Confinement | `server.ts` | Uploaded vehicle photos verify MIME prefix and raw binary magic bytes (`JPEG`, `PNG`, `WEBP` up to 3MB), and `GET /uploads/:filename` enforces hex filename regex plus `path.resolve` trailing separator confinement. |
| Google Places Photo Proxy | `server.ts` | `GET /api/showroom-photo` validates `places/.../photos/...` resource format and enforces `429` quota cooldown protection. |
| Safe Rendering | `src/components/*.tsx` | Zero instances of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `document.write`; all dynamic URLs restrict protocols cleanly. |
| Firestore Access Control | `firestore.rules` | Default-deny fallback; customer PII (`inquiries`) can only be read, updated, or deleted by verified owner email (`ya780917@gmail.com`) while public submissions enforce strict allowlisted fields and `request.time`. |

## PoC Verification

### 1. Workspace & Private Data File Blocking
#### Summary
| Field | Value |
|---|---|
| Issue Type | Direct Workspace File Access Over HTTP |
| Impact | High |
| Affected File | `server.ts:1219-1257` |
| Test Scenario | `GET /.env`, `GET /server.ts`, `GET /.data/owner-auth.json`, `GET /.data/inquiries.json`, `GET /package.json` |

#### How It Was Fixed
Added an early path-normalization guard before `vite.middlewares` and `express.static` that rejects private prefixes (`/.data`, `/.env`, `/.git`, `/.aistudio`) and server/config files with HTTP `404`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /.data/inquiries.json` or `GET /server.ts` arrives at Express | Enters pre-static workspace guard (`server.ts:1240`) |
| 2 | `path.posix.normalize` lowercases and checks against `BLOCKED_WORKSPACE_PREFIXES` and `BLOCKED_WORKSPACE_EXACT` | Matches blocked prefix/exact entry |
| 3 | Handler immediately calls `res.status(404).end()` without passing to Vite or `express.static` | **Handled Safely** (Verified `404` live via HTTP test) |

#### Conclusion
**Fix Verified** - Visitors cannot retrieve `.env`, `.data/*`, `server.ts`, `firestore.rules`, or `package.json` over HTTP.

---

### 2. Server-Side Session Revocation & Proxy-Aware Rate Limiting
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrevoked Bearer Tokens & Spoofable `X-Forwarded-For` Rate Limit |
| Impact | Medium |
| Affected File | `server.ts:231-290, 334, 504, 558` |
| Test Scenario | Reusing an owner token after `POST /api/auth/logout` or `POST /api/auth/change-credentials`, or spoofing `X-Forwarded-For` to bypass login throttling |

#### How It Was Fixed
Added unique `jti` + `ver` claims verified on every `requireOwner` call, server-side revocation on logout and credential changes, and `trust proxy` restricted to `1` reverse proxy hop.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Owner triggers sign-out (`App.tsx:162`) or credential update | Calls `POST /api/auth/logout` or `change-credentials` |
| 2 | Server records `jti` in `revokedTokens` (`server.ts:506`) or increments `tokenVersion` (`server.ts:558`) | Previous token fails `verifyToken` check (`server.ts:276-283`) |
| 3 | Replaying the prior token returns HTTP `401` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Logged-out and pre-rotation owner tokens are rejected on the server, and per-IP login rate limits cannot be spoofed via client headers.

---

### 3. Public Inquiry Flood & Google Maps Quota Drain Prevention
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Rate Limiting & Uncapped Body Sizes on Public Routes |
| Impact | High |
| Affected File | `server.ts:355, 575, 1020, 1155` |
| Test Scenario | Exceeding 8 `POST /api/inquiries` calls in 15 minutes, 45 Maps proxy calls in 1 minute, or sending a >100KB JSON payload to `/api/inquiries` |

#### How It Was Fixed
Scoped `4mb` JSON parsing strictly to `/api/upload-image`, capped all other JSON routes at `100kb`, and enforced bounded-memory per-IP rate limiters with `Retry-After` headers.

#### Conclusion
**Fix Verified** - Excess inquiry submissions, oversized JSON bodies, and Maps quota drain attempts are rejected cleanly with HTTP `413`/`429`.
