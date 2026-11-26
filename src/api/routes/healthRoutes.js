import { Router } from 'express';
import { checkHealth } from '../../config/database.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    await checkHealth();
    return res.status(200).json({
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(503).json({
      status: 'error',
      database: 'down',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
