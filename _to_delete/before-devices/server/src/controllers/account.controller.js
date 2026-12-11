// Authenticated customer ("me") endpoints.
import accountService from '../services/account.service.js';
import requestService from '../services/request.service.js';
import userService from '../services/user.service.js';
import repos from '../repositories/index.js';
import asyncHandler from '../utils/asyncHandler.js';

const isStaffDoc = (req, doc) =>
  req.user.admin === true ||
  doc?.isAdmin === true ||
  doc?.roles?.isAdmin === true ||
  doc?.roles?.isTechnician === true;

// GET /v1/me — reads the profile, provisioning it on first authenticated hit so
// a record always exists after sign-in (no dependency on a prior PATCH).
export const getMe = asyncHandler(async (req, res) => {
  const user = await userService.ensure(req.user);
  res.json({ user: userService.toProfile(user, req.user) });
});

// PATCH /v1/me — name, phone, home details, notification prefs, fcmToken.
// SECURITY: role flags are NOT client-settable (see userService.sanitizePatch).
export const updateMe = asyncHandler(async (req, res) => {
  const user = await userService.ensure(req.user, req.body);
  res.json({ user: userService.toProfile(user, req.user) });
});

// DELETE /v1/me — in-app account deletion. The client signs out after this.
export const deleteMe = asyncHandler(async (req, res) => {
  const result = await accountService.deleteAccount(req.user.uid);
  res.json({ ok: true, ...result });
});

// GET /v1/me/requests
export const myRequests = asyncHandler(async (req, res) => {
  const requests = await requestService.listForCustomer(req.user.uid);
  res.json({ requests });
});

// POST /v1/me/requests
export const createMyRequest = asyncHandler(async (req, res) => {
  await userService.ensure(req.user);
  const request = await requestService.create(req.user.uid, req.body);
  res.status(201).json({ request });
});

// GET /v1/me/requests/:id — the visit report, with signed photo URLs
export const getMyRequest = asyncHandler(async (req, res) => {
  const doc = await repos.users.findById(req.user.uid);
  const request = await requestService.getForUser(req.params.id, {
    uid: req.user.uid,
    isStaff: isStaffDoc(req, doc),
  });
  res.json({ request });
});

// POST /v1/me/requests/:id/rating
export const rateMyRequest = asyncHandler(async (req, res) => {
  const request = await requestService.rate(req.params.id, req.user.uid, req.body.rating);
  res.json({ request });
});

export default { getMe, updateMe, deleteMe, myRequests, createMyRequest, getMyRequest, rateMyRequest };
