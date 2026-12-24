import express, { Router, Request, Response } from 'express';
import type { DatabaseService } from '../../main/services/DatabaseService';

/** Código do banco no modo Web/Docker: busca, objetos inválidos e recompilação. A validação é do service. */
export function createDatabaseCodeRouter(databaseService: DatabaseService): Router {
  const router = express.Router();

  const requireConfig = (req: Request, res: Response): boolean => {
    if (req.body?.config?.type) return true;
    res.status(400).json({ success: false, error: 'Informe a conexão.' });
    return false;
  };

  router.post('/code/search', async (req: Request, res: Response) => {
    if (requireConfig(req, res)) res.json(await databaseService.searchCode(req.body.config, req.body.request));
  });

  router.post('/code/invalid', async (req: Request, res: Response) => {
    if (requireConfig(req, res)) res.json(await databaseService.listInvalidObjects(req.body.config));
  });

  router.post('/code/recompile', async (req: Request, res: Response) => {
    if (requireConfig(req, res)) res.json(await databaseService.recompileObject(req.body.config, req.body.ref));
  });

  return router;
}
