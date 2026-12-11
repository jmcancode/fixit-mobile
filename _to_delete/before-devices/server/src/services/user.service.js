// User provisioning. `users` is the single identity store, SHARED with
// xtm-construction.com: the site writes uid, email, displayName, phone and
// isAdmin; this service adds the Fix It fields (roles, notify, home, fcmToken,
// plan) to the same doc.
//
// This service is the ONLY place that writes role flags. The client can never
// set them: sanitizePatch() whitelists profile fields and excludes `roles`,
// `isAdmin`, and `uid`. New users are plain customers; crew is granted
// out-of-band (scripts/set-tech.js), admin through the XTM site's own flow.

import repos from '../repositories/index.js';
import { defaultRoles, NOTIFY_DEFAULTS } from '../utils/constants.js';

// Profile fields a client is allowed to set on itself.
const PROFILE_FIELDS = ['firstName', 'lastName', 'phone', 'fcmToken', 'notify', 'home'];

// What we keep from the home profile (address + what the crew needs to know).
const HOME_FIELDS = ['line1', 'line2', 'city', 'state', 'zip', 'accessNotes', 'details'];

function str(v, max = 500) {
  return typeof v === 'string' ? v.trim().slice(0, max) : null;
}

function normalizeHome(h) {
  if (!h || typeof h !== 'object') return null;
  const out = {};
  for (const f of HOME_FIELDS) {
    if (h[f] !== undefined) out[f] = str(h[f], f === 'details' ? 1000 : 500);
  }
  return out;
}

// Keep only client-settable fields and coerce them into known shapes. `roles`,
// `isAdmin`, and `uid` are intentionally absent so a client can never escalate.
function sanitizePatch(body = {}) {
  const patch = {};
  for (const k of PROFILE_FIELDS) {
    if (!(k in body)) continue;
    if (k === 'home') {
      const home = normalizeHome(body.home);
      if (home) patch.home = home;
    } else if (k === 'notify') {
      if (body.notify && typeof body.notify === 'object') {
        const notify = {};
        for (const ch of Object.keys(NOTIFY_DEFAULTS)) {
          if (typeof body.notify[ch] === 'boolean') notify[ch] = body.notify[ch];
        }
        patch.notify = notify;
      }
    } else if (k === 'fcmToken') {
      // Single device push token (string), or null to clear it.
      if (typeof body.fcmToken === 'string' || body.fcmToken === null) patch.fcmToken = body.fcmToken;
    } else {
      const v = str(body[k], 120);
      if (v !== null) patch[k] = v;
    }
  }
  // The XTM site shows displayName; keep it in step with first/last name.
  if (patch.firstName !== undefined || patch.lastName !== undefined) {
    patch._nameChanged = true;
  }
  return patch;
}

const displayNameOf = (first, last) => [first, last].filter(Boolean).join(' ') || null;

export const userService = {
  sanitizePatch,

  // Return the user's doc, creating it if it doesn't exist yet. Pass a raw
  // request body to also apply a profile update.
  async ensure(reqUser, body = {}) {
    const { _nameChanged, ...patch } = sanitizePatch(body);
    const existing = await repos.users.findById(reqUser.uid);

    if (!existing) return this.provision(reqUser, patch);

    // Merge partial maps so a single toggle or field doesn't wipe the rest.
    if (patch.notify) patch.notify = { ...(existing.notify || NOTIFY_DEFAULTS), ...patch.notify };
    if (patch.home) patch.home = { ...(existing.home || {}), ...patch.home };
    if (_nameChanged) {
      patch.displayName = displayNameOf(
        patch.firstName ?? existing.firstName,
        patch.lastName ?? existing.lastName,
      );
    }
    // An account that started on xtm-construction.com has no roles yet: it
    // becomes a Fix It customer the first time it reaches this API.
    if (!existing.roles) patch.roles = defaultRoles({ isCustomer: true });
    if (!existing.notify && !patch.notify) patch.notify = { ...NOTIFY_DEFAULTS };

    return Object.keys(patch).length ? repos.users.update(reqUser.uid, patch) : existing;
  },

  // Create users/{uid} with the canonical shape. `patch` is already sanitized.
  // Keeps the fields xtm-construction.com expects (displayName, isAdmin) so the
  // same login works on both.
  async provision({ uid, email, phone, name }, patch = {}) {
    // No name sent yet? Start from the Auth display name, if the account has one.
    const [first, ...rest] = (name || '').trim().split(/\s+/).filter(Boolean);
    const firstName = patch.firstName ?? first ?? null;
    const lastName = patch.lastName ?? (rest.length ? rest.join(' ') : null);
    const doc = {
      uid,
      email: email ?? null,
      firstName,
      lastName,
      displayName: displayNameOf(firstName, lastName),
      phone: patch.phone ?? phone ?? null,
      // The XTM site's admin mirror. Never set here; admin is granted on the site.
      isAdmin: false,
      roles: defaultRoles({ isCustomer: true }),
      notify: { ...NOTIFY_DEFAULTS, ...(patch.notify || {}) },
      home: patch.home || {},
      plan: null, // written by billing.service from Stripe webhooks
      fcmToken: patch.fcmToken ?? null,
    };
    return repos.users.create(doc, uid); // base repo stamps timestamps
  },

  // Public shape for GET /me. Never leaks the raw doc. `claims` is the caller's
  // verified token: admin comes from the claim the server enforces, so the app
  // never shows admin tools the API would refuse.
  toProfile(doc, claims = null) {
    return {
      uid: doc.uid || doc.id,
      email: doc.email || null,
      firstName: doc.firstName || null,
      lastName: doc.lastName || null,
      displayName: doc.displayName || null,
      phone: doc.phone || null,
      roles: {
        ...defaultRoles(),
        ...(doc.roles || {}),
        isAdmin: claims ? claims.admin === true : doc.isAdmin === true || doc.roles?.isAdmin === true,
      },
      notify: { ...NOTIFY_DEFAULTS, ...(doc.notify || {}) },
      home: doc.home || {},
      plan: doc.plan || null, // { id, status, renewsAt, cancelAtPeriodEnd } from Stripe
    };
  },
};

export default userService;
