import express, { Router, Request, Response } from 'express';
import type { ConfigService } from '../../main/services/ConfigService';
import { getKarafInstallStatus } from '../../main/services/karaf/karafInstallInfo';
import { getLocalWinthorStatus } from '../../main/services/winthor/localWinthorStatus';

/** O que o etc/ da instalação do Karaf diz (portas, log, JDK, serviço Windows). Só leitura. */
export function createKarafInstallRouter(configService: ConfigService): Router {
  const router = express.Router();
  router.get('/', (_req: Request, res: Response) => {
    res.json(getKarafInstallStatus(configService.getSettings()));
  });
  return router;
}

/** Estado do ambiente WinThor instalado no Windows (serviços do banco, WTA e WSH). Só leitura. */
export function createLocalWinthorRouter(configService: ConfigService): Router {
  const router = express.Router();
  router.get('/local-status', async (_req: Request, res: Response) => {
    res.json(await getLocalWinthorStatus(configService.getSettings()));
  });
  return router;
}
