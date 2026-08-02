# PRAMAAN Current Repository Audit

## Executive Summary
PRAMAAN is a credential-anchoring system built around a compiled Cosmos SDK chain binary (`pramaand`), a thin Express.js backend that shells out to that binary's CLI (via `docker exec`), and a Next.js frontend with per-role portals (Root, Authority, Validator/University, Issuer, Student/User, Verifier, Explorer). There is **no blockchain source code in this repository** — the chain (modules `docreg`, `issuer`, `authority`, `validatorreg`, `pramaan`, plus standard Cosmos modules) exists only as a 174MB prebuilt ELF binary and a runtime data directory (`.pramaand/`). The backend is a CLI-wrapping orchestration layer: every read is a `pramaand query ... -o json` parsed from stdout/YAML, and every write is a `pramaand tx ...` invocation with the account's keyring passphrase piped to stdin. There is no database — all indexed chain state lives in a single in-memory JS object (`backend/state/memory.js`) that is rebuilt only from the last ~10 blocks on restart. Authentication is a custom bearer-token session store that captures and holds each user's keyring passphrase in server memory to sign transactions on their behalf; most of the "business" write routes (issuer creation, validator creation, document registration/transfer, user transfer) have **no auth middleware at all**, while only `/auth/*` and `/university/*` are session-protected. The frontend is functionally wired end-to-end to nearly every backend route (verified via grep of fetch calls), so the prototype "works" as a demo, but the architecture (CLI-shelling, in-memory index, passphrase custody, unauthenticated mutating routes, default hardcoded secrets) is pre-production/hackathon-grade, not deployable as-is.

## 1. Repository Overview
Top-level layout (excluding `node_modules`, `.next`, `.netlify` build artifacts):
- `pramaand` — 174MB prebuilt Linux ELF binary (Cosmos SDK node/CLI), not built from source in this repo.
- `.pramaand/` — chain runtime home directory: `config/genesis.json`, `config/*.toml`, `data/*.db` (blockstore, state, tx_index, evidence — goleveldb/CometBFT stores), and keyrings (`auth-keyrings/`, `authority-keyrings/`, `university-keyrings/`, one dir per account).
- `backend/` — Node.js/Express 5 API server (see below).
- `frontend/` — Next.js 16 (App Router) + React 19 + Tailwind 4 + Biome.
- `docker-compose.yml` / `Dockerfile` — single-node container definition (mounts `./.pramaand` into the container, matching `CONTAINER_HOME` in `backend/core/executor.js`).
- `auth.sh`, `fund.sh`, `gitpush.sh` — shell scripts for bootstrapping keys/funding accounts and pushing to git.
- `session.diff.txt` — a large stray diff file checked into the repo root (111KB), not part of the app.
- `test/` (root) — appears empty/placeholder; actual tests live under `backend/test/`.

Genesis inspection (`.pramaand/config/genesis.json`) confirms `chain_id: "pramaan"` and custom `app_state` modules: `docreg`, `issuer`, `authority`, `validatorreg`, `pramaan`, alongside stock Cosmos SDK modules (`bank`, `staking`, `gov`, `ibc`, `slashing`, `mint`, `nft`, etc.). No `go.mod`/`*.proto` files exist anywhere in the tree — the chain's source is maintained elsewhere and only its build artifact is vendored here.

## 2. Blockchain
No Go source is present to audit directly. What can be verified from the binary/genesis/CLI surface used by the backend:
- Custom modules referenced by the backend CLI calls: `docreg` (`register-document`, `transfer-document`, `query-documents`), `issuer`, `authority` (`approve`), `validatorreg`/`validator` (create/apply/activate/add-issuer/revoke-issuer), and a `pramaan`-named module (genesis-only reference; not directly invoked in the read code).
- The backend treats the chain as a black box: it queries `status`, `query txs --query "..."`, `query tx <hash>`, and issues `tx <module> <msg> ...` with `--gas auto --gas-adjustment 1.3 --fees 1000stake`.
- Governance/authority approval flow exists as a chain concept (`/authority/approve`, `/proposals`), and three hardcoded authority identities are provisioned in backend config (`CONFIG.AUTHORITIES`), implying a 3-of-N fixed authority set rather than an on-chain-configurable validator/authority registry from the app layer's perspective.
- Because the module implementation isn't in this repo, correctness of on-chain validation (e.g., whether `register-document` enforces issuer authorization, or `transfer-document` checks current ownership) **cannot be verified from source** — the backend fully trusts CLI exit code/`code: 0` in the tx response as success, and does no independent validation of what the chain actually enforced.

## 3. Backend

Structure: `backend/index.js` (Express app), `routes/*.js` (12 route files, thin), `controllers/*.js` (request/response glue), `services/*.js` (business logic + CLI calls), `core/` (executor, auth subsystem, parser, provisioner, wallet registry), `indexer/` (scanner + event processor), `state/memory.js` (the entire "database").

Every route is wrapped in `backend/core/asyncHandler.js`, funneling rejected promises to the global error handler in `index.js` (returns `{success:false, error}` with `err.status||500`).

### 3.1 Full Endpoint Inventory

| Method | Path | Purpose | Input | Output | Auth | Used by Frontend? | Missing pieces |
|---|---|---|---|---|---|---|---|
| GET | /explorer/overview | Dashboard summary stats | – | overview object from `memory` state | none | Yes (`explorer/page.tsx`) | No pagination/versioning; relies entirely on in-memory index |
| GET | /block/:height | Block detail (forensic inspector) | height param | block JSON via CLI query | none | Yes | No caching; re-shells CLI per request |
| GET | /tx/:hash | Tx detail | hash param | tx JSON | none | Yes | duplicate route also in `routes/txs.js` (`/tx/:hash` registered twice — explorer + txController) |
| GET | /issuer/:address | Issuer forensic detail | address | issuer detail | none | Yes | — |
| GET | /documents | List documents (optionally filter by issuer/owner) | query params `issuer`,`owner` | `{documents:[...]}` | none | Yes | No pagination; full `query-documents` re-fetched every call |
| GET | /verify/:id | Verify a document by id | id param | `{valid, document, txhash}` | none | Yes | Public verification endpoint — reasonable to be open, but no rate limiting |
| GET | /documents/full-history/:id | Timeline of issue/transfer events for a doc | id | `{id, timeline:[...]}` | none | Yes | Two separate CLI tx-search queries combined client-side; no dedupe guarantee beyond txhash Map |
| POST | /issuer/docreg | Register a new document/credential on-chain | `{id, owner, metadata, type, walletId/token, issuerAddress}` | `{success:true}` | **none** | Yes | No verification the caller is actually the named issuer/session; `issuerAddress` and `walletId` trusted from body |
| POST | /document/transfer | Transfer document ownership | `{id, newOwner, walletId/token}` | `{success, result}` | **none** | via `users/transfer`? (see below) | No ownership check before allowing transfer request |
| GET | /blocks | List blocks | – | blocks[] | none | not directly observed | — |
| GET | /blocks/latest | Latest block | – | block | none | not directly observed | — |
| GET | /blocks/recent | Recent N blocks | – | blocks[] | none | Yes (`explorer`) | — |
| GET | /blocks/:height | Block by height | height | block | none | Yes | duplicate of explorer's `/block/:height` (inconsistent singular/plural route naming) |
| GET | /blocks/:height/txs | Txs in a block | height | txs[] | none | not directly observed | — |
| GET | /txs/recent | Recent txs | – | txs[] | none | not directly observed | — |
| GET | /txhash/:id | Resolve tx hash for a doc id | id | txhash | none | not directly observed | — |
| GET | /authorities | List authority identities | – | authorities[] | none | Yes | — |
| POST | /authority/approve | Authority approves a proposal/action | body (proposal id, authority label) | tx result | **none** | Yes | Only 3 hardcoded authority keys back this — no verification the caller is actually authorized to invoke as `authority1/2/3` (backend trusts request body label) |
| GET | /authority/details | Authority detail | – | detail | none | not directly observed | — |
| GET | /validators | List validators | – | validators[] | none | Yes | — |
| GET | /proposals | Governance proposals list | – | proposals[] | none | Yes | — |
| POST | /validator/create | Create validator/university account+wallet | credentials | account info | **none** | Yes | Account creation with no auth is expected (registration), but no CAPTCHA/rate-limit |
| POST | /validator/login | Validator login | credentials | session token | none (public by design) | Yes | — |
| POST | /validator/apply | Apply for validator status on-chain | – | tx result | **none** | Yes | Not session-protected despite being a state-changing chain tx (contrast with `/university/apply` which IS `requireAuth`-wrapped — inconsistent duplication of the same concept) |
| POST | /validator/activate | Activate validator | – | tx result | **none** | Yes | same as above |
| POST | /validator/add-issuer | Register issuer under validator | – | tx result | **none** | Yes | same as above |
| POST | /validator/revoke-issuer | Revoke issuer | – | tx result | **none** | Yes | same as above |
| POST | /university/apply | University applies (validator business flow) | – | tx result | requireAuth | Yes | Session-protected version of the same underlying flow as `/validator/apply` |
| POST | /university/activate | Activate university/validator | – | tx result | requireAuth | Yes | — |
| POST | /university/add-issuer | Add issuer under university | – | tx result | requireAuth | Yes | — |
| GET | /university/issuer-lookup/:pramaanId | Look up issuer by public id | pramaanId | issuer info | requireAuth | Yes | — |
| POST | /auth/register | Register account (role+profile) | username/password/role/profile | account+recovery info | none (public) | Yes | Password/keyring passphrase handling — see Security Review |
| POST | /auth/login | Login | username/password | session token | none (public) | Yes | — |
| POST | /auth/recover/verify | Verify account-recovery phrase | recovery data | result | none (public) | Yes | — |
| POST | /auth/reset-password | Reset password via recovery | new password | result | none (public) | Yes | — |
| POST | /auth/logout | Destroy session | token | – | requireAuth | Yes | — |
| GET | /auth/me | Current session info | token | session public view | requireAuth | Yes | — |
| GET | /auth/lookup/:pramaanId | Look up account by public id | pramaanId | account info | requireAuth | Yes | Contains leftover `DEBUG` instrumentation (console.log of tokens/headers) in `core/auth/middleware.js` — should not ship to prod |
| PATCH | /auth/profile | Update profile fields | partial profile | updated account | requireAuth | not directly observed | — |
| POST | /auth/change-password | Change password | old/new password | result | requireAuth | not directly observed | — |
| GET | /issuers | List issuers | – | issuers[] | none | Yes | — |
| GET | /issuers/:validator | Issuers under a validator | validator address | issuers[] | none | Yes | — |
| POST | /issuer/create | Create issuer account | credentials | account info | **none** | Yes | — |
| POST | /issuer/login | Issuer login | credentials | session token | none (public) | Yes | — |
| GET | /issuer/profile/:address | Issuer profile | address | profile | none | not directly observed | — |
| POST | /users/create | Create student/user account | credentials | account info | **none** | Yes | — |
| POST | /users/login | User login | credentials | session token | none (public) | Yes | — |
| GET | /users/documents/:address | Documents owned by a user | address | documents[] | none | Yes | Address is client-supplied — no verification that the requester owns that address (info-disclosure risk) |
| GET | /users/previously-owned/:address | Prior-owned documents | address | documents[] | none | Yes | same as above |
| POST | /users/transfer | User-initiated document transfer | id, newOwner, walletId/token | tx result | **none** | Yes | Anyone who knows/guesses a doc id + a walletId/token could attempt a transfer; only chain-side (unauditable) logic may stop it |
| GET | /health | Liveness check | – | status | none | not directly observed | — |
| GET | /stats | Aggregate stats | – | stats object | none | not directly observed | — |
| GET | /memory | Dump entire in-memory state | – | full `memory.getState()` | **none** | not directly observed | Debug endpoint left in production route table — leaks entire internal index (all docs/tx/address activity) publicly |
| POST | /verification/create | Verifier creates a verification request | verifier + target info | request w/ nonce | none | Yes | — |
| GET | /verification/status/:nonce | Poll verification status | nonce | status | none | Yes | — |
| GET | /verification/pending/:address | Pending verification requests for a user | address | requests[] | none | not directly observed | — |
| POST | /verification/approve | User approves a verification request | approval data | result | **none** | Yes | No auth — anyone with the request nonce/address could approve on a user's behalf |
| GET | /verification/history/:address | Verification history | address | history[] | none | Yes | — |

**Systemic backend gaps observed across the table above:**
- Only `/auth/*` (mostly) and `/university/*` routes use `requireAuth`. Every issuer/validator/document/user/verification mutating route is reachable with no session check — the session/token system exists but is not applied consistently, undermining its value.
- `/memory` (in `routes/system.js`) exposes the raw internal index with zero access control — an unauthenticated data-exposure endpoint.
- Duplicate/overlapping routes: `/tx/:hash` is defined in both `routes/txs.js` and `routes/explorer.js`; `/block/:height` (explorer) duplicates `/blocks/:height`.
- No input validation/schema layer observed in controllers (e.g., `documentController`/`userController`) beyond basic destructuring — malformed bodies propagate straight into CLI argument strings.
- No rate limiting, no CSRF protection, no request size limits beyond Express defaults.

## 4. Frontend
Next.js 16 (App Router) + React 19, Tailwind 4, Biome for lint/format. Pages under `frontend/src/app/`:
- `page.tsx` — landing/home.
- `root/page.tsx` — Root/operator portal.
- `authority/page.tsx` — Authority approval console (calls `/authorities`, `/authority/approve`).
- `validator/page.tsx` — Validator portal (create/login/apply/activate/add-issuer/revoke-issuer).
- `issuer/page.tsx` — Issuer portal (create/login/register documents).
- `verifier/page.tsx` and `education/verifier/page.tsx` — Verifier flows (create verification request, check status).
- `users/page.tsx` — User/student account management.
- `explorer/page.tsx` — Block/tx/issuer/document explorer UI.
- `document/[id]/page.tsx` — Single document detail/verification view.
- `proposal/[proposalId]/page.tsx` — Governance proposal detail.
- `education/moe-portal`, `education/registrar-console`, `education/student-locker`, `education/university-node` — VIDYAPATI-branded education-specific portal variants (Ministry of Education, Registrar, Student Locker, University Node), overlapping conceptually with the generic validator/issuer/user portals.

Shared infra: `lib/config.ts` (API base URL), `lib/auth/useAuthSession.ts` + `AuthShell.tsx` + `ProfileDialog.tsx` (client-side session/token handling), `components/layout/Header.tsx`/`Sidebar.tsx`, `components/document/DocumentView.tsx`.

API usage (grep-verified `fetch(...)` calls) maps to nearly every backend route enumerated above — `/auth/*`, `/authorities`, `/authority/approve`, `/block/:height`, `/documents*`, `/explorer/overview`, `/issuer*`, `/issuers*`, `/proposals*`, `/tx/:hash`, `/university/*`, `/users/*`, `/validator/*`, `/validators`, `/verification/*`, `/verify/:id`. This confirms the frontend and backend are tightly coupled and the backend surface is largely "live," not dead code — but also that the unauthenticated mutating routes documented above are exactly the ones the real UI drives, i.e., the gaps are exploitable through the normal app, not just theoretical.

There is a Netlify deployment artifact tree (`frontend/.netlify/...`) and a Next build cache (`frontend/.next/...`) checked into the working tree, indicating build output was committed at some point (not itself a code-quality issue for the app, but repo hygiene debt).

## 5. Current Education Prototype (VIDYAPATI) — full flow walkthrough grounded in real code
1. **Registration**: A university (validator) registers via `/auth/register` or the legacy `/validator/create`/`/university/apply` pair, receiving a Cosmos keyring identity (`accountStore.create` in `backend/core/auth/accountStore.js`) plus a public `pramaanId`. An issuer (department) is added under a validator via `/validator/add-issuer` or `/university/add-issuer`, which is a chain tx (`validatorreg`/`docreg`-adjacent) executed through `core/executor.js`.
2. **Authority approval**: A governance-style approval step exists (`/authority/approve`, backed by three hardcoded `authority1/2/3` identities in `backend/config/index.js`) gating validator or issuer activation — implemented purely as a CLI call signed with one of the three fixed authority keys; the backend does not verify which real-world caller is invoking this (no per-authority login), so the "governance" step is enforced by keeping the authority keyring passwords secret, not by application-layer authorization.
3. **Document issuance**: The issuer/university front end calls `POST /issuer/docreg` (`documentController` → `documentService.registerDocument`) with `{id, owner, metadata, type, issuerAddress, walletId|token}`. The backend computes `sha256(JSON.stringify(metadata))` as the document hash and calls `pramaand tx docreg register-document <id> <hash> <ownerAddress> <issuerAddress> <type> <metadataJSON>` (via `signBusinessTx`, which resolves either a session token to a signer or a legacy `walletId`). Success is judged purely by `res.output.includes("code: 0")`.
4. **Indexing**: `backend/indexer/scanner.js` polls `pramaand status` every `INDEXER_INTERVAL_MS` (2s default), diffing `latest_block_height` against `LAST_HEIGHT`, then for each new block runs `query txs --query "tx.height=H"`, dedupes by `txhash` in an in-memory `Set`, fetches full tx detail, and forwards events to `indexer/processor.js` (`processEvent`) which updates `state/memory.js` (docs/tx/address indices). All of this is transient — a backend restart resets `LAST_HEIGHT` to `latest-10` and wipes `PROCESSED_TXS`/`memory` state, meaning historical explorer data older than the restart point is lost until the chain is re-scanned (which it partially can't be, since only the most recent ~10 blocks are backfilled).
5. **Verification**: A verifier (employer/institution) either calls `GET /verify/:id` directly (chain lookup of the document by id, independent of the requester's identity) or drives a request/approval workflow (`POST /verification/create` → nonce → `GET /verification/status/:nonce`; the document owner then calls `POST /verification/approve`). The approve endpoint has no auth, so the "owner approval" step is enforced only by whoever holds the nonce/address, not by a verified session.
6. **Explorer/employer view**: `GET /explorer/overview`, `/block/:height`, `/tx/:hash`, `/issuer/:address`, `/documents/full-history/:id` serve the public-facing forensic UI, all backed by direct CLI query re-execution plus the in-memory cache built by the indexer.
7. **Transfer**: Ownership transfer (`POST /document/transfer` or `/users/transfer`) issues `pramaand tx docreg transfer-document <id> <newOwner>`; no backend-side check confirms the caller actually owns the document before submitting the tx — this is deferred entirely to on-chain module logic that isn't visible in this repo.

Anything mocked/hardcoded observed: the three authority identities and their default password (`"123456789"`) are hardcoded fallbacks in `backend/config/index.js`; `KEYRING_PASSPHRASE` defaults identically; `CONFIG.HOME` defaults to a literal absolute path (`/home/dhaval/edu/.pramaand`), i.e., this repo's config still contains a developer-machine-specific default baked in as the fallback.

## 6. Current Features (Working / Partial / Prototype / Placeholder / Missing)
- **Working**: account registration/login per role, issuer document registration/verification, explorer block/tx/document browsing, validator/issuer add-issuer flows, verification request/approve/status polling — all have real controller→service→CLI wiring and matching frontend calls.
- **Partial**: authorization — a session/token system exists but is inconsistently applied (many mutating routes bypass it entirely); governance/authority approval exists as a CLI call but with no per-authority login/auditability at the app layer.
- **Prototype-grade**: the entire "indexer"/explorer backing store (in-memory only, no DB, no persistence, no reorg handling, hardcoded 20-block/5000-tx caps).
- **Placeholder/debug leftovers**: `/memory` endpoint (raw state dump), DEBUG instrumentation block in `core/auth/middleware.js` guarded by a path check rather than an env flag, `backend/logs/*.log` and `session.diff.txt` committed to the repo.
- **Missing**: no automated test suite beyond three ad hoc scripts (`backend/test/authority_test.js`, `issuer_test.js`, `stress.js` — not integrated with any test runner/CI); no persistent database; no observability (metrics/tracing); no migration story for chain upgrades; no API schema/OpenAPI spec; no CI/CD config found in the repo.

## 7. API Flow (frontend → backend → blockchain → response)
`frontend fetch(...)` → Express route (`routes/*.js`, `asyncHandler`-wrapped) → controller (thin: pulls req fields, calls service, shapes response) → service (`services/*.js`, business logic + `resolveOwner`/`signBusinessTx` for identity resolution) → `backend/core/executor.js` (`cli()`/`execPromise`/`querySync`/`runCLI`) → `docker exec <NODE_CONTAINER> pramaand <query|tx> ... --home /app/.pramaand --node tcp://localhost:26657 [--chain-id pramaan --fees 1000stake --gas auto]` → CometBFT/Cosmos SDK node process inside the container → JSON/YAML stdout parsed back up the chain → controller sends `res.json(...)`. Every write path additionally streams the account's keyring passphrase to the CLI's stdin (`runCLI`) after a fixed `STDIN_INJECT_DELAY_MS` (default 500ms) — a timing-based interactive-CLI automation rather than a programmatic signing SDK call, which is inherently fragile (race conditions under load, no back-pressure) and is also why `backend/test/stress.js` exists as a manual concern.

## 8. Current User Roles (ROOT, Authority, Validator, Issuer, Student, Verifier, Employer, Administrator)
- **ROOT**: frontend has a `root/page.tsx` portal; backend has no distinct `/root/*` route namespace or role in `accountStore` (`role` values seen are `VALIDATOR`, `ISSUER`, `USER` plus the hardcoded `AUTHORITIES` map) — ROOT appears to be a planned/aspirational operator view not backed by dedicated backend RBAC.
- **Authority**: exists today, but only as 3 hardcoded config-level identities (`authority1/2/3`) with no login/session of their own — the "Authority Portal" per `routes/authorities.js` comments is described as having "no login, no session."
- **Validator (University)**: fully implemented — registration, login, session, apply/activate/add-issuer/revoke-issuer, both via legacy `/validator/*` and session-protected `/university/*`.
- **Issuer**: fully implemented — create/login/profile/document registration.
- **Student (User)**: fully implemented — create/login/list documents/transfer.
- **Verifier**: implemented as a request/approve/status flow, not a distinct persisted account role in `accountStore` (no `VERIFIER` role value observed) — appears to be a stateless/anonymous actor rather than an authenticated role.
- **Employer**: referenced only conceptually in the credential-lifecycle narrative; no distinct backend role, session type, or route namespace exists — employer usage is implicitly the same as "Verifier"/public `/verify/:id` access.
- **Administrator**: not present as a role anywhere in `accountStore` or routes; only ROOT/Authority hint at an operator tier, and neither is a fleshed-out RBAC role.

## 9. Security Review
Concrete, code-grounded findings (not speculative):
1. **Hardcoded default secrets shipped in source**: `backend/config/index.js` defaults `KEYRING_PASSPHRASE` and all three `AUTHORITY*_PASSWORD` values to the literal string `"123456789"`, and `CONFIG.HOME` defaults to a developer's absolute path. If `PRAMAAN_*` env vars are not set in a deployment, every keyring — including the three governance authority keys — shares the same trivial password.
2. **Server-side custody of signing passphrases**: `backend/core/auth/session.js` stores each logged-in user's plaintext keyring password in the in-memory session object for the lifetime of the session (up to 30 days with "remember me") so the backend can sign transactions on the user's behalf. This is a deliberate design (comment: "client only ever holds the token — never the password"), but it means full compromise of backend process memory (or a memory dump / core dump / debug endpoint) yields every logged-in user's signing key material.
3. **Inconsistent/missing authorization on mutating routes**: `routes/documents.js`, `routes/validators.js` (apply/activate/add-issuer/revoke-issuer), `routes/issuers.js` (create/login), `routes/users.js` (create/transfer), `routes/authorities.js` (approve), and `routes/verification.js` (approve) attach **no** `requireAuth` middleware, while the near-identical `routes/university.js` flow does. A caller who knows/guesses a `walletId` or forges a `token` string in the request body can attempt registrations/transfers/approvals without a valid session (the outcome then depends entirely on unauditable on-chain module checks).
4. **Unauthenticated internal state dump**: `GET /memory` (`routes/system.js`) returns `memory.getState()` — the entire indexed document/tx/address-activity cache — to any caller, no auth, no filtering.
5. **Debug instrumentation left active in auth middleware**: `backend/core/auth/middleware.js` has a `DEBUG` branch gated only by `req.path.startsWith("/auth/lookup")` (not an env flag) that logs the raw `Authorization` header and extracted token to stdout on every `/auth/lookup/:id` call — a token-logging side channel that ends up in `backend/logs/out.log` (which is committed to the repo, per file listing).
6. **No input validation layer**: controllers pass request-body fields directly into CLI argument arrays (e.g., `documentService.registerDocument` interpolates `id`, `hash`, `ownerAddress`, `issuerAddress`, `type`, and `JSON.stringify(metadata)` into a `tx` argv array) — `execPromise`/`runCLI` use `spawn`/`exec` respectively; `spawn` with an argv array (used in `runCLI`) avoids shell injection, but `execPromise`/`querySync` in `backend/core/executor.js` build a single shell string via template literals (`cli(subcommand)` interpolated into `exec(cmd, ...)`), so any caller-controlled value that reaches a `query`-style CLI call (e.g., document `id` in `/documents/full-history/:id`, used unescaped inside a `--query "document.registered.doc_id='${id}'"` string passed to `exec`) is a potential shell-metacharacter injection vector into the `docker exec` command line.
7. **No rate limiting / brute-force protection** on `/auth/login`, `/validator/login`, `/issuer/login`, `/users/login`.
8. **CORS wide open**: `app.use(cors())` in `backend/index.js` with no origin restriction — any website can call the API from a user's browser (mitigated somewhat by bearer-token model rather than cookies, but combined with #3 the surface is broad).
9. **Ownership never re-checked server-side**: `/users/documents/:address`, `/users/previously-owned/:address`, and the transfer endpoints trust the `address`/`owner` supplied by the client rather than deriving it from the authenticated session, enabling enumeration/spoofing of another user's document list if the address is known or guessable (addresses are bech32 and not secret, but still not access-controlled).

## 10. Current Development Status
Actively iterating (recent commits: "complete authority approval flow," "complete production authority workflow and unified blockchain executor," "updated and modified"). The backend has clearly gone through at least one refactor pass unifying blockchain calls behind `core/executor.js` (per its own header comment: "THE ONLY module... every blockchain service goes through the functions exported here"). The presence of debug logging, a stray `session.diff.txt`, committed `.next`/`.netlify` build output, and committed log files (`backend/logs/*.log`) indicates the repo is being used as a working/dev sandbox rather than a release-clean tree at this point in time (2026-07-15 per session date; latest observed commit `1b6068d`).

## 11. Technical Debt
**Critical**
- No auth on numerous mutating routes (documents, validators, issuers, users, authority-approve, verification-approve) — Section 9 items 3–4.
- Hardcoded default secrets (`123456789` passphrases; hardcoded authority key config) — Section 9 item 1.
- Server holds plaintext user signing passwords in memory for up to 30 days — Section 9 item 2.
- In-memory-only "database" (`state/memory.js`) with no persistence — full data loss/inconsistency on every backend restart, and the indexer only back-fills 10 blocks, so historic data becomes permanently unreachable after a restart on a long-running chain.

**High**
- Potential shell-injection surface through `exec()`-built CLI strings in `core/executor.js` (`execPromise`/`querySync`) fed by user-controlled path/query parameters.
- No automated test suite integrated into any CI (only 3 standalone scripts under `backend/test/`).
- Debug logging of auth tokens left in shipped middleware code.
- Duplicate/overlapping routes (`/tx/:hash` and `/block/:height` defined twice across route files) — maintenance and behavior-drift risk.

**Medium**
- No API schema validation (e.g., zod/joi) anywhere in controllers.
- No rate limiting/brute force protection on any login endpoint.
- Wide-open CORS.
- `PROCESSED_TXS` dedup Set grows to 5000 then hard-clears (not LRU), risking reprocessing/duplicate-counting artifacts at scale.
- Naming/role model incompleteness: ROOT/Employer/Administrator/Verifier described in the product narrative but not implemented as first-class backend roles.

**Low**
- Emoji-heavy console logging throughout backend (cosmetic, but noisy for production log pipelines).
- Repo hygiene: committed build artifacts (`frontend/.next`, `frontend/.netlify`), committed log files, a stray large diff file (`session.diff.txt`), and a 174MB binary committed directly to git history.

## 12. Repository Quality
The backend code is generally readable with decent inline documentation (many files carry explanatory header comments describing intent, e.g. `core/executor.js`, `core/auth/session.js`, `routes/auth.js`), and the separation of routes/controllers/services/core is a reasonable Express convention. However, quality is undermined by: mixed conventions (legacy `walletId`-based signing coexisting with newer `token`-based session signing throughout `documentService.js` and others, per repeated `signBusinessTx({token, walletId})` fallback patterns — a sign of incomplete migration rather than deliberate dual-support); debug/instrumentation code left switched on by default; no linting/formatting config detected for the backend (frontend has Biome, backend has none); and no `.env.example` documenting the many `PRAMAAN_*` environment variables consumers would need to override the insecure defaults.

## 13. Production Readiness (per subsystem)
- **Blockchain**: Not Ready to assess independently (no source in repo) / at minimum Alpha in practice — it's a real Cosmos SDK chain with custom modules and genesis state, but its correctness/security cannot be verified here, and the app layer treats it as an untrusted black box whose CLI text output is parsed for a `code: 0` substring as the sole success signal.
- **Backend**: Prototype. Functionally complete for a demo, but the authorization model, secret management, and persistence layer (Section 9, 11) are not production-viable without a substantial rework (real DB, consistent authn/authz middleware, secrets manager, removal of debug/dump endpoints).
- **Frontend**: Alpha. The Next.js app is modern (Next 16/React 19) and wired to essentially the full backend surface; UI/UX maturity and error-state handling were not deeply assessed here, but the plumbing is real and functional, not mocked.

## 14. Strengths
- A working end-to-end vertical slice exists: real chain, real CLI-driven backend, real frontend, connected for the full issue → verify → transfer lifecycle — not vaporware.
- Deliberate architectural centralization of blockchain access through a single `core/executor.js` module, which is good practice for auditability and future signer-SDK migration.
- Thoughtful session design in isolation (absolute TTL + idle timeout + sweep + "remember me"), well-commented, and a genuine account-recovery flow (`/auth/recover/verify`, `/auth/reset-password`).
- Broad route/feature coverage across all the roles named in the product vision (validators, issuers, students, verifiers, authorities, explorer).

## 15. Weaknesses
- Security model has multiple critical, easily-triggered gaps (unauthenticated mutating endpoints, hardcoded default secrets, plaintext password custody, an open state-dump endpoint).
- No persistence tier — the "blockchain explorer" is only as good as its last 10-block, in-memory rebuild.
- Blockchain trust boundary is entirely opaque to this repo (no module source, no independent verification of on-chain business rules like ownership checks on transfer).
- Signs of incomplete migrations and dev debris (dual walletId/token code paths, debug logging, stray diff/log files, hardcoded dev machine path in config fallback).

## 16. Final CTO Assessment
PRAMAAN today is a credible, working proof-of-concept for a blockchain-anchored credential system — the full loop (issuer registers a document on a real Cosmos SDK chain, an explorer indexes it, a verifier can look it up, a student can be issued and transfer it) genuinely executes, which is a meaningful validation of the product idea. But it is not close to production-ready: the backend's security posture (unauthenticated write endpoints sitting right next to a consistently-applied auth system, hardcoded shared secrets, an unauthenticated full-state-dump route, and server-side custody of every user's signing password) would need to be treated as a stop-ship list before any real credentials or institutional data touch this system. Equally important, the backend has no durable state of its own — it is a CLI-shell and cache in front of an opaque chain binary whose own source isn't in this repository, so both auditability and disaster-recovery story are currently absent. The right next investment, in priority order, is: (1) close the authorization gaps and rotate/remove hardcoded secrets, (2) replace the in-memory indexer cache with a real persistent store fed by a proper event-subscription mechanism instead of CLI polling, (3) bring the chain module source under version control (or otherwise make its business rules auditable) so the many places the backend "trusts the chain" can actually be verified, and (4) consolidate the duplicated legacy/session code paths before adding new role types (Employer, Administrator, Root) that the product narrative already assumes.
