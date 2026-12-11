import { Router } from 'express';
import {
  getMe,
  updateMe,
  deleteMe,
  myRequests,
  createMyRequest,
  getMyRequest,
  rateMyRequest,
} from '../controllers/account.controller.js';
import { requireAuth, requireAuthStrict } from '../middleware/auth.js';
import { sensitiveLimiter } from '../middleware/rateLimit.js';
import { validate } from '../utils/validator.js';
import { createRequestSchema, rateRequestSchema } from '../validators/schemas.js';

const router = Router();

// requireAuth is attached per-route (not router-wide) because this router is
// mounted at '/', and a blanket router.use() would intercept unmatched paths
// and mask 404s with 401s.
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, updateMe);
router.delete('/me', sensitiveLimiter, requireAuthStrict, deleteMe);
router.get('/me/requests', requireAuth, myRequests);
router.post('/me/requests', requireAuth, validate(createRequestSchema), createMyRequest);
router.get('/me/requests/:id', requireAuth, getMyRequest);
router.post('/me/requests/:id/rating', requireAuth, validate(rateRequestSchema), rateMyRequest);

export default router;
