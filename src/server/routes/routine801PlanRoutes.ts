import express, { Router, Request, Response } from 'express';
import type { Routine801PlanService } from '../../main/services/routine801/Routine801PlanService';

/** Plano de dependências e conferência da rotina 801 no modo Web/Docker. Só leitura: nenhuma rota daqui instala. */
export function createRoutine801PlanRouter(service: Routine801PlanService): Router {
  const router = express.Router();

  router.get('/installed', async (req: Request, res: Response) => {
    res.json(await service.installed(req.query.url ? String(req.query.url) : undefined));
  });

  router.post('/plan', async (req: Request, res: Response) => {
    res.json(await service.plan(req.body ?? {}));
  });

  router.post('/verify', async (req: Request, res: Response) => {
    res.json(await service.verify(req.body ?? {}));
  });

  return router;
}
