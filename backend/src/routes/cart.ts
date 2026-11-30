import { Router } from 'express';
import { addToCart, getCart, removeCartItem, updateCartItem } from '../controllers/cart.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(getCart));
router.post('/', asyncHandler(addToCart));
router.patch('/:productId', asyncHandler(updateCartItem));
router.delete('/:productId', asyncHandler(removeCartItem));
export default router;