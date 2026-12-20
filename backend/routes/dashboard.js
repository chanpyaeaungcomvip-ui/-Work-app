const express = require('express');
const { getStats, getReports, getTeamAnalytics, getHostStats } = require('../controllers/dashboardController');
const { authenticate, authorize, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/stats', authorize('admin', 'staff'), requirePermission('overview'), getStats);
router.get('/host', authorize('admin', 'staff'), requirePermission('overview'), getHostStats);
router.get('/team-analytics', authorize('admin', 'staff'), requirePermission('analytics'), getTeamAnalytics);
router.get('/reports', authorize('admin', 'staff'), getReports);

module.exports = router;
