import { app, ipcMain } from 'electron';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';
import { resolveExecRequest } from '../../services/docker/dockerExec';

/** Containers (Docker/Podman) e Compose. Canais: docker:* */
export function registerContainerHandlers(ctx: IpcContext): void {
  const { mainWindow, dockerService } = ctx;

  ipcMain.handle('docker:set-target-wsl-distro', async (_, distro: string | null) => {
    dockerService.setTargetWslDistro(distro);
    return await dockerService.checkDockerStatus();
  });

  ipcMain.handle(
    'docker:start-sequence',
    async (_, containers: { name: string; delay?: number }[]) => {
      if (!Array.isArray(containers)) {
        throw new Error('containers deve ser um array.');
      }
      return await dockerService.startContainerSequence(containers, (step) => {
        safeSend(mainWindow, 'docker:sequence-progress', step);
      });
    }
  );

  ipcMain.handle(
    'docker:stop-sequence',
    async (_, containers: string[]) => {
      if (!Array.isArray(containers)) {
        throw new Error('containers deve ser um array.');
      }
      return await dockerService.stopContainerSequence(containers, (step) => {
        safeSend(mainWindow, 'docker:stop-sequence-progress', step);
      });
    }
  );

  ipcMain.handle(
    'docker:oracle-health',
    async (_, containerName: string, schema?: string, fix?: boolean, user?: string, password?: string) => {
      return await dockerService.execOracleHealth(containerName, schema, fix, user, password);
    }
  );

  ipcMain.handle(
    'docker:oracle-sqlplus',
    async (_, containerName: string, user?: string, password?: string) => {
      return await dockerService.openOracleSqlPlus(containerName, user, password);
    }
  );

  ipcMain.handle(
    'docker:oracle-datapump',
    async (_, params: any) => {
      return await dockerService.execOracleDataPump(params);
    }
  );

  ipcMain.handle(
    'docker:wta-karaf-client',
    async (_, containerName: string) => {
      return await dockerService.openWtaKarafClient(containerName);
    }
  );

  ipcMain.handle('docker:get-status', async () => {
    return await dockerService.checkDockerStatus();
  });

  ipcMain.handle('docker:list-containers', async () => {
    return await dockerService.listContainers();
  });

  ipcMain.handle('docker:start', async (_, containerId: string) => {
    return await dockerService.startContainer(containerId);
  });

  ipcMain.handle('docker:stop', async (_, containerId: string) => {
    return await dockerService.stopContainer(containerId);
  });

  ipcMain.handle('docker:restart', async (_, containerId: string) => {
    return await dockerService.restartContainer(containerId);
  });

  ipcMain.handle('docker:logs', async (_, containerId: string, lines?: number, since?: string) => {
    return await dockerService.getContainerLogs(containerId, lines, since);
  });

  ipcMain.handle('docker:logs-stream-start', async (_, containerId: string, tail?: number, since?: string) => {
    const streamId: string = await dockerService.logStreams.start(containerId, tail ?? 200, since, {
      onData: (chunk) => safeSend(mainWindow, 'docker:logs-stream-data', { streamId, chunk }),
      onEnd: (code) => safeSend(mainWindow, 'docker:logs-stream-end', { streamId, code })
    });
    return { streamId };
  });

  // `docker logs -f` e `docker exec` não morrem sozinhos com o app no Windows.
  app.on('before-quit', () => {
    dockerService.logStreams.stopAll();
    dockerService.execRunner.cancelAll();
  });

  ipcMain.handle('docker:logs-stream-stop', async (_, streamId: string) => dockerService.logStreams.stop(String(streamId)));

  // Texto livre só pelo Electron (ADR 0005). A saída também chega aos pedaços para o console mostrar enquanto roda.
  ipcMain.handle(
    'docker:exec',
    async (_, runId: string, req: { containerId: string; command?: string; shell?: string; suggestionId?: string }) => {
      const resolved = resolveExecRequest(req);
      if ('error' in resolved) {
        return { success: false, output: '', exitCode: null, truncated: false, timedOut: false, cancelled: false, error: resolved.error };
      }
      return dockerService.execRunner.run(String(runId), resolved, (chunk) =>
        safeSend(mainWindow, 'docker:exec-output', { runId, chunk })
      );
    }
  );

  ipcMain.handle('docker:exec-cancel', async (_, runId: string) => dockerService.execRunner.cancel(String(runId)));

  ipcMain.handle('docker:remove', async (_, containerId: string) => {
    return await dockerService.removeContainer(containerId);
  });

  ipcMain.handle('docker:get-stats', async () => {
    return await dockerService.getContainerStats();
  });

  ipcMain.handle('docker:open-terminal', async (_, containerId: string, shellName?: string) => {
    return await dockerService.openContainerTerminal(containerId, shellName);
  });

  ipcMain.handle('docker:inspect', async (_, containerId: string) => {
    return await dockerService.inspectContainer(containerId);
  });

  ipcMain.handle('docker:pause', async (_, containerId: string) => {
    return await dockerService.pauseContainer(containerId);
  });

  ipcMain.handle('docker:unpause', async (_, containerId: string) => {
    return await dockerService.unpauseContainer(containerId);
  });

  ipcMain.handle('docker:prune', async () => {
    return await dockerService.pruneContainers();
  });

  ipcMain.handle(
    'docker:compose-up',
    async (_, composeFilePath: string, options?: { profile?: string; detach?: boolean; build?: boolean }) => {
      return await dockerService.composeUp(composeFilePath, options, (chunk) => {
        safeSend(mainWindow, 'docker:compose-log-chunk', chunk);
      });
    }
  );

  ipcMain.handle('docker:compose-down', async (_, composeFilePath: string, options?: { profile?: string; volumes?: boolean }) => {
    return await dockerService.composeDown(composeFilePath, options, (chunk) => {
      safeSend(mainWindow, 'docker:compose-log-chunk', chunk);
    });
  });

  ipcMain.handle('docker:compose-restart', async (_, composeFilePath: string, options?: { profile?: string }) => {
    return await dockerService.composeRestart(composeFilePath, options, (chunk) => {
      safeSend(mainWindow, 'docker:compose-log-chunk', chunk);
    });
  });

  ipcMain.handle('docker:compose-logs', async (_, composeFilePath: string, options?: { profile?: string; lines?: number }) => {
    return await dockerService.getComposeLogs(composeFilePath, options);
  });

  ipcMain.handle('docker:compose-status', async (_, composeFilePath: string, profile?: string) => {
    return await dockerService.composeStatus(composeFilePath, profile);
  });
}
