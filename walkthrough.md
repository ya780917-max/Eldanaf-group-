# Security Summary

**Reviewed Files**: 17 (`server.ts`, `api/index.ts`, `firestore.rules`, `vite.config.ts`, `vercel.json`, `src/App.tsx`, `src/main.tsx`, `src/firebase.ts`, `src/services/firestoreData.ts`, `src/components/OwnerAuthForm.tsx`, `src/components/OwnerDashboard.tsx`, `src/components/StorefrontSections.tsx`, `src/components/ShowroomGallerySection.tsx`, `src/components/QrCodeModal.tsx`, `src/components/Header.tsx`, `src/components/ErrorBoundary.tsx`, `.env.example`, `package.json`)  
**Issues Resolved**: 15 (11 prior + 4 newly resolved in 27-point review)  
**Dependency Audit**: `bun audit` checked 453 packages and found 0 vulnerabilities.

### Issues Resolved (Latest 27-Point Review)
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Exposed Uploaded Screenshots in Production | `server.ts`, `vite.config.ts` | 8, 28 | Unreferenced user chat attachments under `public/assets/aistudio/` (including screenshots containing a Telegram bot token and `ntfy` channel) were copied into `dist/` and reachable over HTTP. | High | Fixed | Blocked `/assets/aistudio` with HTTP `404` in `server.ts` and deleted `dist/assets/aistudio` in `vite.config.ts` during production builds so they never deploy to AI Studio or Vercel. |
| Missing Content-Security-Policy & Static Headers | `api/index.ts`, `vercel.json` | 625, 4 | Responses lacked a `Content-Security-Policy` header, and Vercel static SPA responses did not emit baseline security headers. | Medium | Fixed | Added a strict, app-compatible `Content-Security-Policy` alongside `HSTS`, `nosniff`, `Referrer-Policy`, and `Permissions-Policy` in both `api/index.ts` and `vercel.json`. |
| Missing Security Event Logging | `api/index.ts` | 638, 758, 770, 794, 811, 889 | Failed sign-ins, rate-limit blocks, and owner credential updates were not logged for monitoring. | Medium | Fixed | Added privacy-safe JSON `logSecurityEvent()` logging (timestamp, event, method, path, IP — never passwords or tokens) on auth failures, rate limits, claims, and credential updates. |
| Weak Minimum Password Length on New Claims | `api/index.ts`, `src/components/OwnerAuthForm.tsx` | 742, 871, 188 | New owner account claims and password updates allowed 6-character passwords. | Low | Fixed | Raised minimum password length to 8 characters for new claims and password changes without locking out existing logins; disabled production source maps (`build.sourcemap: false`). |
| Telegram Bot Token Shown in Chat Screenshots | External (`@BotFather`) | — | An earlier Telegram bot token was visible inside uploaded screenshots. | High | Needs Follow-Up | Revoke the old token via `/revoke` (`Revoke current token`) in `@BotFather`, generate a fresh one, and save it only inside Secrets / Vercel Environment Variables. |
| Unused Dependencies Noted | `package.json` | 16, 18, 27 | `nodemailer`, `@types/nodemailer`, and `@google/genai` are not imported in app source (`bun audit` reports 0 vulnerabilities). | Low | Needs Follow-Up | Optionally remove unused packages during routine cleanup to keep the dependency footprint minimal. |

### Prior Safeguards Resolved & Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `api/index.ts`, `.env.example` | Server secrets (`ADMIN_PHONE`, `ADMIN_PASSWORD`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `SESSION_SECRET`) stay strictly server-side in `process.env`. |
| Database Access Control | `firestore.rules` | Default-deny fallback; customer PII (`inquiries`) is readable/editable/deletable only by verified owner email (`ya780917@gmail.com`). Public writes enforce strict field allowlists, length limits, and `request.time`. |
| HTTPS & HSTS | `api/index.ts`, `vercel.json` | Production `http -> https` `301` redirect for non-local hosts plus `Strict-Transport-Security: max-age=31536000; includeSubDomains`. |
| Password Hashing | `api/index.ts` | Owner passwords are hashed with `crypto.scryptSync` + 16-byte random salt (`crypto.randomBytes`) and compared with `crypto.timingSafeEqual`. |
| Server-Side Validation & Pricing | `api/index.ts`, `firestore.rules` | All forms, IDs, categories, image URLs, and prices (`> 0` and `<= 1,000,000,000`) are validated on both the backend and Firestore rules. |
| Safe Rendering (XSS) | `src/components/*.tsx`, `api/index.ts` | Zero `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, or `eval`. Telegram HTML alerts escape `&`, `<`, and `>`. |
| Parameterized / Safe Queries | `src/services/firestoreData.ts` | No SQL concatenation; all database access uses typed Firestore SDK queries bounded with `limit(...)`. |
| Rate Limiting | `api/index.ts` | Bounded per-IP rate limiters protect auth (`12/10m`), inquiries (`8/15m`), notification tests (`6/5m`), and Maps proxy (`45/1m`) with `Retry-After` headers. |
| CORS & CSRF | `api/index.ts`, `src/App.tsx` | Zero wildcard `Access-Control-Allow-Origin: *` headers on protected endpoints. Owner Bearer tokens live strictly in React memory (not cookies, `localStorage`, or `sessionStorage`). |
| File Upload Restrictions | `api/index.ts` | Vehicle uploads verify MIME prefix, binary magic bytes (`JPEG`, `PNG`, `WEBP` up to 3 MB), hex filename regex, and `path.resolve` directory confinement. |
| Error Handling & Debug Mode | `api/index.ts`, `vite.config.ts` | Generic error responses hide stack traces in production, `x-powered-by` is disabled, and `build.sourcemap` is `false`. |
| Workspace Isolation | `server.ts` | Blocks `/.data`, `/.env`, `/.git`, `/.aistudio`, `/assets/aistudio`, `server.ts`, `api/index.ts`, `firestore.rules`, `package.json`, and internal docs with HTTP `404`. |
| Admin Lockout & Session Revocation | `api/index.ts`, `src/App.tsx` | Every owner route enforces `requireOwner` with HMAC-SHA256 tokens, 12-hour expiry, `jti` revocation on logout, and `tokenVersion` invalidation on password change. |
| Password Reset Links | N/A | The app does not generate password-reset URLs; owner recovery uses verified Google Sign-In or environment secrets. |

## PoC Verification

### 1. Uploaded Screenshot Directory Blocking (`/assets/aistudio/*`)
#### Summary
| Field | Value |
|---|---|
| Issue Type | Exposed Private Attachment Files in Public Static Assets |
| Impact | High |
| Affected File | `server.ts:8`, `vite.config.ts:28` |
| Test Scenario | `GET /assets/aistudio/Screenshot_20261220_002220_Telegram_acab9cc4.jpg` |

#### How It Was Fixed
Added `'/assets/aistudio'` to `BLOCKED_WORKSPACE_PREFIXES` in `server.ts` and deleted `dist/assets/aistudio` during Vite's `closeBundle` step so production deployments on both AI Studio and Vercel never include or serve uploaded chat screenshots.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `/assets/aistudio/<file>.jpg` | Enters pre-static middleware in `server.ts:32` |
| 2 | `normalizedPath.startsWith('/assets/aistudio/')` matches `BLOCKED_WORKSPACE_PREFIXES` | Rejected before Vite or static files |
| 3 | Production build removes `dist/assets/aistudio` in `vite.config.ts:29` | **Handled Safely (HTTP 404)** |

#### Conclusion
**Fix Verified** — Private screenshots in `public/assets/aistudio/` are blocked with HTTP `404` in dev/standalone and stripped completely from production `dist/` builds.

---

### 2. Security Headers & Suspicious Activity Logging
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing CSP / Static Headers & Unlogged Auth Failures |
| Impact | Medium |
| Affected File | `api/index.ts:625-652, 770-811`, `vercel.json:4-28` |
| Test Scenario | Checking response headers on `/` and `/api/health`, and submitting invalid credentials to `POST /api/auth/login` |

#### How It Was Fixed
Added `Content-Security-Policy` and baseline protective headers across Express and Vercel configs, and added structured `logSecurityEvent()` warnings on failed logins, rate-limit hits, claims, and credential updates without logging sensitive values.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at Express or Vercel edge | Receives `HSTS`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` |
| 2 | Invalid login reaches `POST /api/auth/login` | Calls `logSecurityEvent('auth_login_failed', req, ...)` without logging password |
| 3 | Response returns generic Arabic `401` message | **Handled Safely** |

#### Conclusion
**Fix Verified** — Responses carry hardened security headers across both hosts and auth anomalies are logged safely.
