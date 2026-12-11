# Data model (Fix It, in the shared xtm-construction project)

Only fixit-server reads and writes the `fixit*` collections and `fixit/`
files. The Fix It site, the app and the XTM admin console go through the API
(`/v1`); Firestore and Storage rules close those paths to every client, admin
included. Timestamps are Firestore Timestamps in storage and ISO strings in
API responses.

## Who is an admin

The `admin: true` custom claim on the Firebase sign-in token, and nothing else.
xtm-construction.com's Firestore and Storage rules check it, and so does every
`/v1/admin` route (with a revoked-session check). It is granted and removed in
the console's Team + roles, which calls `PATCH /v1/admin/users/:uid/roles`;
removing it also revokes that person's sessions. `users.isAdmin` and
`users.roles.isAdmin` are display labels kept in step by that call.

## `users/{uid}` (shared with xtm-construction.com)

| Field | Written by | Notes |
| --- | --- | --- |
| `uid`, `email` | both | Firebase Auth uid and email |
| `displayName`, `phone` | both | the XTM site reads these; Fix It keeps `displayName` in step with first/last name. An admin can correct them from the site |
| `isAdmin` | fixit-server | display label for the claim (see above) |
| `firstName`, `lastName` | fixit-server | first sign-in starts from the Auth display name |
| `roles` | fixit-server only | `{isAdmin, isCustomer, isTechnician}`; crew and admin from Team + roles |
| `notify` | fixit-server | `{push, email, sms}` |
| `home` | fixit-server | `{line1, line2, city, state, zip, accessNotes, details}` |
| `fcmToken` | fixit-server | one device push token (the latest phone to allow push) |
| `devices` | fixit-server | one entry per phone, keyed by device id; see below |
| `plan` | fixit-server (Stripe webhook) | `{id, status, renewsAt, cancelAtPeriodEnd}` or `null` |
| `createdAt`, `updatedAt` | both | |

An account that started on xtm-construction.com gets `roles`
(`isCustomer: true`) and `notify` the first time it reaches the API.

### `users/{uid}.devices.{deviceId}`

Written by `PUT /v1/me/devices/:deviceId`. The app sends it at sign-in, when
it comes back to the foreground with something changed (or every 6 hours),
and right after a permission prompt or "Not now". The device id is iOS's
identifierForVendor or Android's ANDROID_ID: stable for this app on this
phone, not an advertising id. `GET /me` doesn't return it.

| Field | Notes |
| --- | --- |
| `platform`, `osVersion` | `ios` or `android`, and the OS version |
| `model`, `hardwareId`, `brand`, `deviceType` | e.g. `iPhone 18 Pro`, `iPhone18,2`, `Apple`, `Handset` |
| `isEmulator` | simulators and emulators report `true` |
| `appVersion`, `buildNumber` | the app build |
| `locale`, `timeZone` | e.g. `en-US`, `America/Chicago` |
| `fcmToken` | this phone's push token, when push is allowed |
| `permissions` | `{notifications, location}`, each `granted`, `provisional` (iOS quiet notifications), `limited`, `approximate` (Android coarse location), `denied`, `skipped` (tapped "Not now" in onboarding), `not_asked` or `unavailable` |
| `permissionsChangedAt` | last time either permission changed |
| `firstSeenAt`, `lastSeenAt` | first and latest report from this phone |

## `fixitBilling/{uid}`

Stripe state per member, written by the server and the webhook.

| Field | Notes |
| --- | --- |
| `stripeCustomerId`, `subscriptionId`, `priceId` | Stripe ids |
| `plan` | `essential` |
| `status` | Stripe's subscription status (`active`, `past_due`, `canceled`, …) |
| `amountMonthly` | cents, from Stripe's price |
| `currentPeriodEnd`, `cancelAtPeriodEnd`, `canceledAt`, `startedAt` | |

`fixitStripeEvents/{eventId}` records each webhook event once, so a retried
delivery is not applied twice.

## `fixitAudit/{id}`

One entry per admin change: `{actorUid, action, target, details, at}`.
Actions: `request.schedule`, `request.reschedule`, `request.cancel`,
`roles.set`, `content.publish`, `xtm.quote.status`, `xtm.message.reply`.

## `fixitContent/{key}`

Owner-editable content, merged field by field over the defaults in
`fixit-server/src/content/defaults.js`. Keys: `config`, `checklist`, `plans`,
`faq`, `landing`. Published from the console's Plans + content, which checks
every field first; each publish keeps the version it replaced in
`fixitContent/{key}/history`.

- `config`: brand name, support phone/email, links (site, terms, privacy,
  deleteAccount, xtm, appStore, playStore), guarantee days, feature flags,
  `announcement` (`{text, tone, url}` or `null`), `scheduling`
  (`{timezone, workDays[], daysAhead, windows[{id, label, start, end}]}`)
- `checklist`: title, subtitle, `threshold` (3), met/not-met messages,
  `categories[]` of `{id, name, icon, items[{id, label}]}`
- `plans`: currency, disclaimer, `includedInEvery[]`,
  `tiers[]` of `{id, name, blurb, priceMonthly, visitsPerYear, features[], available}`.
  Only Essential can be open, and its price must equal its Stripe price
- `faq`: `items[]` of `{q, a}`
- `landing`: hero, steps, closing copy for fixitsanantonio.com

## `fixitRequests/{id}`

| Field | Notes |
| --- | --- |
| `customerId` | uid of the customer |
| `status` | `requested` → `scheduled` → `on_the_way` → `done` (or `canceled`) |
| `categoryId`, `categoryName`, `itemId`, `title` | the checklist item, copied at request time |
| `room`, `notes`, `timeWindow` | from the customer; `timeWindow` is `mornings`, `afternoons` or `any` |
| `customerPhotos[]` | Storage paths under `fixit/users/{uid}/` |
| `assignedTechId`, `techName` | the crew member booked |
| `scheduledStart`, `scheduledEnd`, `windowId`, `windowLabel` | the visit window, from the owner's scheduling windows in business time |
| `crewNote`, `scheduledBy` | note for the crew (the member doesn't see it), and who booked it |
| `onTheWayAt` | when the crew tapped On the way |
| `beforePhotos[]`, `afterPhotos[]` | Storage paths under `fixit/tech/{techUid}/` |
| `materials[]` | `{name, spec?, qty, included?, unitPrice?}` |
| `techNotes`, `completedBy`, `completedAt` | the visit report |
| `cancelReason`, `canceledAt`, `canceledBy` | when the owner cancels |
| `rating` | 1 to 5, from the customer after `done` |
| `createdAt`, `updatedAt` | |

## XTM collections the server reads

`quoteRequests` and `contacts` (with `contacts/{id}/replies`) belong to
xtm-construction.com. The admin API lists them for the app's admin mode, moves
a quote's `status`, and writes replies exactly as the site's console does
(append-only reply, then `lastReplyAt`, `lastReplyRole: admin`,
`status: replied` on the thread).

## Storage

- `fixit/users/{uid}/…` customer request photos
- `fixit/tech/{uid}/…` crew before/after photos

Uploads use signed URLs from fixit-server that expire in 15 minutes, accept
photo types only and cap the size at 10 MB; reads use short-lived signed
links. The bucket stays private. Deleting an account cancels the Stripe
subscription, then removes `fixit/users/{uid}/`, the user's requests, the
billing record, `users/{uid}` and the login.
