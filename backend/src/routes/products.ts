import { Router } from 'express';
import { getProduct, listProducts } from '../controllers/products.js';
import { asyncHandler } from '../middleware/errors.js';

const router = Router();
router.get('/', asyncHandler(listProducts));
router.get('/:id', asyncHandler(getProduct));
export default router;