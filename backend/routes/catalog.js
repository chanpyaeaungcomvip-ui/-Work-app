const express = require('express');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');
const {
  adminListProducts,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminBulkDeleteProducts,
  adminImportProductLink,
  adminImportShopify,
  adminImportFakeApi,
  adminImportAmazon,
  publicHotProducts,
} = require('../controllers/catalogController');

const router = express.Router();

router.get('/hot', publicHotProducts);

router.use(authenticate, authorize('admin'), requirePermission('products.manage'));
router.get('/', adminListProducts);
router.post('/import-link', adminImportProductLink);
router.post('/import-shopify', adminImportShopify);
router.post('/import-fakeapi', adminImportFakeApi);
router.post('/import-amazon', adminImportAmazon);
router.post('/', adminCreateProduct);
router.post('/bulk-delete', adminBulkDeleteProducts);
router.put('/:id', adminUpdateProduct);
router.delete('/:id', adminDeleteProduct);

module.exports = router;
