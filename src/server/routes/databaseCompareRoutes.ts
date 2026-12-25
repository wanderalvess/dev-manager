import express, { Router, Request, Response } from 'express';
import type { DatabaseService } from '../../main/services/DatabaseService';

/** Comparação de tabelas e de estrutura entre duas conexões no modo Web/Docker. Só leitura; a validação é do service. */
export function createDatabaseCompareRouter(databaseService: DatabaseService): Router {
  const router = express.Router();

  // POST porque os valores do filtro não podem ficar na URL nem no log de acesso
  router.post('/compare', async (req: Request, res: Response) => {
    if (!req.body?.source?.connection || !req.body?.target?.connection || typeof req.body.table !== 'string') {
      res.status(400).json({ success: false, error: 'Informe a tabela, a origem e o destino.' });
      return;
    }
    res.json(await databaseService.compareTables(req.body));
  });

  router.post('/compare-structure', async (req: Request, res: Response) => {
    if (!req.body?.source || !req.body?.target) {
      res.status(400).json({ success: false, error: 'Informe a origem e o destino.' });
      return;
    }
    res.json(await databaseService.compareStructure(req.body));
  });

  return router;
}
