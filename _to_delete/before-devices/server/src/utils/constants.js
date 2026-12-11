// Canonical collection names and domain enums. These mirror DATA_MODEL.md in
// the xtmcon folder.

export const COLLECTIONS = {
  // Single identity collection, keyed by Firebase Auth uid, SHARED with
  // xtm-construction.com. A Fix It customer is a user with roles.isCustomer;
  // a crew member is a user with roles.isTechnician. There is no separate
  // members or technicians collection.
  USERS: 'users',
  // Editable content for fixitsanantonio.com and the app, one doc per key
  // (config, checklist, plans, faq, landing). Merged over src/content/defaults.js.
  CONTENT: 'fixitContent',
  // A fix a customer asked for, through to the visit report.
  REQUESTS: 'fixitRequests',
  // Server-only Stripe state per member, keyed by uid (customer and
  // subscription ids, status, period end). users/{uid}.plan mirrors a summary.
  BILLING: 'fixitBilling',
  // Processed Stripe webhook event ids, so a retried delivery runs once.
  STRIPE_EVENTS: 'fixitStripeEvents',
  // Who changed what in the admin console, newest first.
  AUDIT: 'fixitAudit',
  // XTM Construction collections, written by xtm-construction.com. The admin
  // API reads them so the app can show both businesses.
  XTM_QUOTES: 'quoteRequests',
  XTM_CONTACTS: 'contacts',
};

// Same lists as xtmcon-web/firestore.rules (validQuoteStatus, validContactStatus).
export const XTM_QUOTE_STATUS = ['new', 'in_review', 'scheduled', 'in_progress', 'completed', 'cancelled'];
export const XTM_CONTACT_STATUS = ['new', 'replied', 'awaiting_reply', 'closed'];

// Stripe subscription statuses that count as a paying member.
export const MEMBER_ACTIVE = ['active', 'trialing'];

// Largest photo the signed upload URL accepts (bytes).
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export const ROLE_KEYS = ['isAdmin', 'isCustomer', 'isTechnician'];
export const defaultRoles = (overrides = {}) => ({
  ...ROLE_KEYS.reduce((acc, k) => ({ ...acc, [k]: false }), {}),
  ...overrides,
});

export const NOTIFY_DEFAULTS = { push: true, sms: false, email: true };

// requested -> scheduled -> on_the_way -> done (or canceled)
export const REQUEST_STATUS = ['requested', 'scheduled', 'on_the_way', 'done', 'canceled'];
export const TIME_WINDOWS = ['mornings', 'afternoons', 'any'];

// Photos never go through the API body: the client gets a signed upload URL,
// PUTs the file to Storage, then sends the path.
export const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic' };
export const PHOTO_PURPOSES = ['request', 'tech'];
export const storagePrefix = {
  customer: (uid) => `fixit/users/${uid}/`,
  tech: (uid) => `fixit/tech/${uid}/`,
};
