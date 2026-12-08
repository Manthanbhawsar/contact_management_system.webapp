const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.use(authMiddleware);

router.get('/', dashboardController.getDashboard);
router.get('/explain', dashboardController.getExplainComparison);
router.get('/views', dashboardController.getViewsPreview);

module.exports = router;
