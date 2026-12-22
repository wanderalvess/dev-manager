import express, { type Router } from 'express';
import type { TdnDocService } from '../../main/services/TdnDocService';

/** Documentação do TDN a partir de uma issue, no modo Web/Docker. */
export function createTdnDocRouter(service: Pick<TdnDocService, 'draft'>): Router {
  const router = express.Router();
  router.post('/draft', (req, res, next) => {
    service.draft(req.body?.issueKey).then((result) => res.json(result), next);
  });
  return router;
}
