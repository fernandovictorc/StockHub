import { Router } from 'express';
import { processarWebhookFornecedor } from '../../services/recebimentoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();

router.post('/fornecedor/webhook', asyncHandler(async (req, res) => {
  const secretHeader = req.headers['x-webhook-secret'];
  const result = await processarWebhookFornecedor(secretHeader, req.body || {});
  res.status(200).json(result);
}));

export default router;
