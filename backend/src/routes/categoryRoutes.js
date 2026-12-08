const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const categoryController = require('../controllers/categoryController');

const router = express.Router();

router.use(authMiddleware);

router.get('/', categoryController.listCategories);
router.post('/', categoryController.createCategory);
router.put('/:id', categoryController.updateCategory);
router.delete('/:id', categoryController.removeCategory);

module.exports = router;
