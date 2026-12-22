import express, { Router, Request, Response } from 'express';
import type { SupportTicketService } from '../../main/services/SupportTicketService';

/** Chamados enviados a quem mantém o Hub, no modo Web/Docker. */
export function createSupportTicketRouter(service: SupportTicketService): Router {
  const router = express.Router();

  router.get('/', (_req: Request, res: Response) => {
    res.json(service.getState());
  });

  router.post('/', async (req: Request, res: Response) => {
    try {
      res.json(await service.submit(req.body?.input, req.body?.moduleLabel));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Não foi possível enviar o chamado.' });
    }
  });

  return router;
}
