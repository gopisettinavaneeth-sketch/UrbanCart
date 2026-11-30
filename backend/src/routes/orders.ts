import { Router } from 'express';
import { createOrder, getOrder, myOrders } from '../controllers/orders.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);
router.post('/', asyncHandler(createOrder));
router.get('/my', asyncHandler(myOrders));
router.get('/:id', asyncHandler(getOrder));
export default router;