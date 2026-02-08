
import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();
const controller = new AnalyticsController();

router.get('/:businessSlug', authenticateToken, controller.getAnalytics);

export default router;
