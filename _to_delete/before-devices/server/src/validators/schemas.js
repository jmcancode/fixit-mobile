// Reusable validation schemas for the custom validator middleware.
import { PHOTO_PURPOSES, PHOTO_TYPES, TIME_WINDOWS, XTM_QUOTE_STATUS } from '../utils/constants.js';

const photoPath = { type: 'string', max: 300 };

// POST /me/requests — "what needs fixing", from the app or the site
export const createRequestSchema = {
  categoryId: { type: 'string', required: true, max: 60 },
  itemId: { type: 'string', required: true, max: 60 },
  room: { type: 'string', required: false, max: 60 },
  notes: { type: 'string', required: false, max: 1000 },
  timeWindow: { type: 'string', required: false, enum: TIME_WINDOWS, default: 'any' },
  photoPaths: { type: 'array', required: false, max: 6, default: () => [], of: photoPath },
};

// POST /me/requests/:id/rating
export const rateRequestSchema = {
  rating: { type: 'integer', required: true, min: 1, max: 5 },
};

// POST /uploads/photo
export const photoUploadSchema = {
  contentType: { type: 'string', required: true, enum: Object.keys(PHOTO_TYPES) },
  purpose: { type: 'string', required: false, enum: PHOTO_PURPOSES, default: 'request' },
};

// One line of the materials list on a visit report.
const isMaterial = (m) => {
  if (!m || typeof m !== 'object') return 'each material must be an object';
  if (typeof m.name !== 'string' || !m.name.trim()) return 'each material needs a name';
  if (!Number.isInteger(m.qty) || m.qty < 1 || m.qty > 999) return 'qty must be 1 to 999';
  if (m.spec != null && typeof m.spec !== 'string') return 'spec must be a string';
  if (m.included != null && typeof m.included !== 'boolean') return 'included must be true or false';
  return true;
};

// POST /tech/jobs/:id/complete — the visit report
export const completeJobSchema = {
  techNotes: { type: 'string', required: true, min: 1, max: 2000 },
  materials: {
    type: 'array',
    required: false,
    max: 50,
    default: () => [],
    custom: (list) => list.map(isMaterial).find((r) => r !== true) ?? true,
  },
  beforePhotos: { type: 'array', required: false, max: 12, default: () => [], of: photoPath },
  afterPhotos: { type: 'array', required: true, min: 1, max: 12, of: photoPath },
};

// ── Admin ────────────────────────────────────────────────

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// PATCH /admin/requests/:id  { action: 'schedule' | 'cancel', ... }
export const adminRequestSchema = {
  action: { type: 'string', required: true, enum: ['schedule', 'cancel'] },
  techId: { type: 'string', required: false, max: 128 },
  date: {
    type: 'string',
    required: false,
    custom: (v) => (DATE.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`))) || 'must be a date like 2026-12-10',
  },
  windowId: { type: 'string', required: false, max: 40 },
  crewNote: { type: 'string', required: false, max: 1000 },
  reason: { type: 'string', required: false, max: 500 },
};

// PATCH /admin/users/:uid/roles
export const rolesSchema = {
  isTechnician: { type: 'boolean', required: false },
  isAdmin: { type: 'boolean', required: false },
};

// PATCH /admin/xtm/quotes/:id
export const quoteStatusSchema = {
  status: { type: 'string', required: true, enum: XTM_QUOTE_STATUS },
};
