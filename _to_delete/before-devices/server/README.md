# Fix It San Antonio — API

Backend for fixitsanantonio.com (fixit-web) and the Fix It app (fixit-mobile).
Node + Express (ESM) on Heroku, Firestore and Cloud Storage in the shared
`xtm-construction` Firebase project. Same layout as the Water Boy server.

## Stack
- **Runtime:** Node 20+, Express 4, ESM
- **Data:** Firebase Admin (Auth, Firestore, Storage) in `xtm-construction`
- **Hosting:** Heroku (`Procfile`)
- **Validation:** the dependency-free validator in `src/utils/validator.js`

## Getting started
```bash
cp .env.example .env
# put the xtm-construction service account in ./serviceAccountKey.cjs
#   module.exports = { ...the JSON from Firebase console > Project settings > Service accounts }
npm install
npm run seed       # copy content defaults into Firestore (once)
npm run dev        # http://localhost:4000
npm test           # unit tests, no emulators needed
npm run test:e2e   # full journeys on the Firebase emulators (needs Java 21+)
```

## Layout
```
index.js                 entry: binds the port
src/app.js               express app (helmet, cors, json, /health, /v1)
src/config/              env + firebase-admin
src/middleware/          auth (requireAuth, requireAdmin, requireTechnician), errors
src/routes/              /v1 routers
src/controllers/         request/response only
src/services/            business logic
src/repositories/        Firestore access (BaseRepository)
src/validators/schemas.js
src/content/defaults.js  shipped defaults for every editable content key
scripts/                 seed-content, set-tech
```

## Endpoints (`/v1`)
| Method | Path | Auth | What |
| --- | --- | --- | --- |
| GET | `/content` | public | every content key in one call |
| GET | `/content/:key` | public | `config`, `checklist`, `plans`, `faq`, `landing` |
| GET | `/me` | user | profile, created on first call |
| PATCH | `/me` | user | name, phone, home, notify, fcmToken |
| DELETE | `/me` | user | delete account and data (App Store 5.1.1(v)) |
| GET | `/me/requests` | user | my requests, newest first |
| POST | `/me/requests` | user | new request against a checklist item |
| GET | `/me/requests/:id` | user | visit report with signed photo URLs |
| POST | `/me/requests/:id/rating` | user | rate a finished visit |
| POST | `/uploads/photo` | user | signed upload URL for a photo |
| POST | `/billing/subscription` | user | start Essential; returns the PaymentSheet client secret |
| POST | `/billing/portal` | user | Stripe customer portal link (card, receipts, cancel) |
| POST | `/webhooks/stripe` | Stripe signature | subscription status → members |
| GET | `/admin/summary` | admin | both businesses: numbers, what's waiting, today |
| GET | `/admin/requests?status=` | admin | requests by status, oldest first |
| GET/PATCH | `/admin/requests/:id` | admin | details with photos; `schedule` (crew, day, window) or `cancel` |
| GET | `/admin/crew` | admin | crew, work days and booked windows |
| GET | `/admin/members` | admin | subscriptions with status and visits used |
| GET | `/admin/team`, `/admin/users/lookup?email=` | admin | crew and admins; find an account |
| PATCH | `/admin/users/:uid/roles` | admin | grant or remove crew and admin (sets the XTM admin claim) |
| GET/PUT | `/admin/content/:key` | admin | publish owner content, validated, with history |
| GET | `/admin/audit` | admin | who changed what |
| GET/PATCH | `/admin/xtm/quotes`, `/admin/xtm/quotes/:id` | admin | XTM quote requests; move a quote's status |
| GET | `/admin/xtm/messages`, `/admin/xtm/messages/:id` | admin | XTM contact messages and a thread with replies |
| POST | `/admin/xtm/messages/:id/replies` | admin | reply as XTM (the customer sees it on the site) |
| GET | `/tech/jobs` | technician | my open jobs, with customer name, phone, address |
| GET | `/tech/jobs/:id` | technician | one job with signed photo URLs |
| POST | `/tech/jobs/:id/on-the-way` | technician | mark on the way |
| POST | `/tech/jobs/:id/complete` | technician | visit report: notes, materials, photos |

Errors are always `{ "error": { "message", "details?" } }`.

## Content on the fly
The site and the app read everything they say from `fixitContent/{key}`:
checklist items and the eligibility threshold, plan names and prices, FAQ, hero
copy, phone and email, store links, feature flags and an announcement banner.
Edit a doc in the Firebase console and it shows within `CONTENT_CACHE_MS`
(30 s by default), no deploy. A missing field falls back to
`src/content/defaults.js`, and a Firestore outage serves the defaults after 4 s
instead of hanging.

## Shared with xtm-construction.com
`users/{uid}` is the same collection the XTM site uses. This API keeps the
fields the site reads (`uid`, `email`, `displayName`, `phone`, `isAdmin`) and
adds `roles`, `notify`, `home`, `plan` and `fcmToken`. Role flags are written
only here and by `scripts/set-tech.js`; a client can never set them. Deleting a
Fix It account deletes the shared login too.

## Roles
```bash
npm run set-tech -- crew@example.com            # grant crew mode
npm run set-tech -- crew@example.com --revoke
```
Admin is the XTM site's own `admin` claim or `users.isAdmin`.

## Photo uploads
Photos go straight to Cloud Storage with a signed URL (`POST /v1/uploads/photo`),
then the request or visit report sends back the `path`. Signing needs the
service account to hold **Service Account Token Creator** on itself (Google Cloud
console > IAM). Set `FIREBASE_STORAGE_BUCKET` to the project's bucket.

## Deploy (Heroku)
```bash
heroku create fixit-server
heroku config:set FIREBASE_SERVICE_ACCOUNT_JSON="$(base64 -i serviceAccountKey.json)" \
  FIREBASE_STORAGE_BUCKET=... CORS_ORIGINS=https://fixitsanantonio.com,https://www.fixitsanantonio.com
git push heroku main
```

## Security
- Admin is the `admin` custom claim and nothing else, the same check the XTM
  site's Firestore and Storage rules make. `users.isAdmin` and
  `users.roles.isAdmin` are display labels this server keeps in step.
- Every route checks a Firebase ID token; the admin API and account deletion
  also check the token hasn't been revoked, so removing someone's admin role
  locks them out at once.
- Roles are written only by this server; profile updates whitelist fields.
- Requests, photos and jobs are scoped to their owner or assigned crew; photo
  paths are checked against the uploader's own folder.
- Photo uploads are signed for 15 minutes, photo types only, 10 MB max.
- Per-IP rate limits, Helmet headers, CORS allowlist, JSON body limit.
- Stripe webhooks are signature-checked and processed once per event id.
- Owner content is validated field by field before it goes live; every admin
  change lands in `fixitAudit`.
- Firestore and Storage rules (in xtmcon-web) deny all client access to the
  Fix It collections and `fixit/` files.

## Tests
`npm run test:e2e` starts the Auth, Firestore and Storage emulators and runs
the real app against them with real sign-ins: the full customer → owner →
crew → customer loop, account deletion, who-can-do-what checks, content
publishing, roles, XTM leads and signed Stripe webhooks.

## Billing setup (once)
1. In XTM's Stripe dashboard, create a Product "Fix It Essential" with a $75
   monthly Price. Put its id in `STRIPE_PRICE_ESSENTIAL`.
2. Add a webhook endpoint `https://<server>/v1/webhooks/stripe` for
   `customer.subscription.created/updated/deleted` and `invoice.payment_failed`.
   Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Turn on the customer portal (Settings › Billing › Customer portal) so
   members can update cards and cancel.
