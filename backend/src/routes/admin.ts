import { Router } from 'express';
import { adminStats, createProduct, deleteProduct, updateProduct } from '../controllers/products.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth, requireAdmin);
router.get('/stats', asyncHandler(adminStats));
router.post('/products', asyncHandler(createProduct));
router.put('/products/:id', asyncHandler(updateProduct));
router.delete('/products/:id', asyncHandler(deleteProduct));
export default router;