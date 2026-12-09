import type {
  DockerContainerInfo,
  DockerDaemonStatus,
  DockerContainerInspect,
  OracleMaintenanceResult,
  OracleDataPumpParams,
  DockerContainerStats,
  ComposeServiceStatus
} from '../../../../shared/types';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';
import type { DockerExecResult } from '../../../../shared/containerCommandSuggestions';

/** Adaptador web (REST/WebSocket) dos canais: Gerenciador de Containers (Docker / Podman); Ferramentas Especializadas Oracle (INFR-Docker). */
export function createContainersApi({ apiFetch, wsManager }: BridgeDeps) {
  return {
    // Gerenciador de Containers (Docker / Podman)
    getDockerStatus: async (): Promise<DockerDaemonStatus> => {
      return apiFetch('/api/docker/status');
    },

    listDockerContainers: async (): Promise<DockerContainerInfo[]> => {
      return apiFetch('/api/docker/containers');
    },

    startDockerContainer: async (containerId: string): Promise<boolean> => {
      const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}/start`, { method: 'POST' });
      return res.success;
    },

    stopDockerContainer: async (containerId: string): Promise<boolean> => {
      const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}/stop`, { method: 'POST' });
      return res.success;
    },

    restartDockerContainer: async (containerId: string): Promise<boolean> => {
      const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}/restart`, { method: 'POST' });
      return res.success;
    },

    getDockerLogs: async (containerId: string, lines?: number, since?: string): Promise<string> => {
      const qs = new URLSearchParams({ lines: String(lines || 200), ...(since ? { since } : {}) });
      const res = await apiFetch<{ logs: string }>(`/api/docker/containers/${containerId}/logs?${qs}`);
      return res.logs;
    },

    // Sem streaming no navegador: streamId vazio faz a tela voltar ao polling.
    startDockerLogStream: async (_containerId: string, _tail?: number, _since?: string): Promise<{ streamId: string }> => ({ streamId: '' }),
    stopDockerLogStream: async (_streamId: string): Promise<boolean> => false,
    onDockerLogStreamData: (_callback: (data: { streamId: string; chunk: string }) => void) => () => {},
    onDockerLogStreamEnd: (_callback: (data: { streamId: string; code: number | null }) => void) => () => {},

    // No navegador o servidor não tem login: só comandos de leitura do catálogo, por id (ADR 0005).
    execInDockerContainer: async (
      _runId: string,
      req: { containerId: string; command?: string; shell?: string; suggestionId?: string }
    ): Promise<DockerExecResult> => {
      if (!req.suggestionId) {
        return {
          success: false,
          output: '',
          exitCode: null,
          truncated: false,
          timedOut: false,
          cancelled: false,
          error: 'No navegador só os comandos de leitura do catálogo podem rodar. Comando livre só no app desktop.'
        };
      }
      return apiFetch<DockerExecResult>(`/api/docker/containers/${req.containerId}/exec`, {
        method: 'POST',
        body: JSON.stringify({ suggestionId: req.suggestionId })
      });
    },
    cancelDockerExec: async (_runId: string): Promise<boolean> => false,
    onDockerExecOutput: (_callback: (data: { runId: string; chunk: string }) => void) => () => {},

    removeDockerContainer: async (containerId: string): Promise<boolean> => {
      const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}`, { method: 'DELETE' });
      return res.success;
    },

    getDockerContainerStats: async (): Promise<DockerContainerStats[]> => {
      try {
        return await apiFetch<DockerContainerStats[]>('/api/docker/stats');
      } catch {
        return [];
      }
    },

    openDockerContainerTerminal: async (containerId: string, shell?: string): Promise<boolean> => {
      try {
        const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}/terminal`, {
          method: 'POST',
          body: JSON.stringify({ shell })
        });
        return res.success;
      } catch {
        return false;
      }
    },

    inspectDockerContainer: async (containerId: string): Promise<DockerContainerInspect | null> => {
      try {
        return await apiFetch<DockerContainerInspect>(`/api/docker/containers/${containerId}/inspect`);
      } catch {
        return null;
      }
    },

    pauseDockerContainer: async (containerId: string): Promise<boolean> => {
      try {
        const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}/pause`, { method: 'POST' });
        return res.success;
      } catch {
        return false;
      }
    },

    unpauseDockerContainer: async (containerId: string): Promise<boolean> => {
      try {
        const res = await apiFetch<{ success: boolean }>(`/api/docker/containers/${containerId}/unpause`, { method: 'POST' });
        return res.success;
      } catch {
        return false;
      }
    },

    pruneDockerContainers: async (): Promise<{ success: boolean; output: string }> => {
      try {
        return await apiFetch<{ success: boolean; output: string }>('/api/docker/containers/prune', { method: 'POST' });
      } catch (err: any) {
        return { success: false, output: err.message };
      }
    },

    dockerComposeUp: async (
      composeFilePath: string,
      options?: { profile?: string; detach?: boolean; build?: boolean }
    ): Promise<{ code: number; stdout: string; stderr: string }> => {
      return apiFetch('/api/docker/compose-up', {
        method: 'POST',
        body: JSON.stringify({ composeFilePath, ...options })
      });
    },
    dockerComposeDown: async (
      composeFilePath: string,
      options?: { profile?: string; volumes?: boolean }
    ): Promise<{ code: number; stdout: string; stderr: string }> => {
      return apiFetch('/api/docker/compose-down', {
        method: 'POST',
        body: JSON.stringify({ composeFilePath, ...options })
      });
    },
    dockerComposeRestart: async (
      composeFilePath: string,
      options?: { profile?: string }
    ): Promise<{ code: number; stdout: string; stderr: string }> => {
      return apiFetch('/api/docker/compose-restart', {
        method: 'POST',
        body: JSON.stringify({ composeFilePath, ...options })
      });
    },
    dockerComposeLogs: async (
      composeFilePath: string,
      options?: { profile?: string; lines?: number }
    ): Promise<string> => {
      try {
        const res = await apiFetch<{ logs: string }>('/api/docker/compose-logs', {
          method: 'POST',
          body: JSON.stringify({ composeFilePath, ...options })
        });
        return res.logs;
      } catch (err: any) {
        return `Erro ao buscar logs: ${err.message}`;
      }
    },
    dockerComposeStatus: async (composeFilePath: string, profile?: string): Promise<ComposeServiceStatus[]> => {
      try {
        return await apiFetch('/api/docker/compose-status', {
          method: 'POST',
          body: JSON.stringify({ composeFilePath, profile })
        });
      } catch {
        return [];
      }
    },
    onDockerComposeLogChunk: (callback: (chunk: string) => void) => {
      return wsManager.subscribe('docker:compose-log-chunk', callback);
    },

    // Ferramentas Especializadas Oracle (INFR-Docker)
    execOracleHealth: async (
      containerName: string,
      schema?: string,
      fix?: boolean,
      user?: string,
      password?: string
    ): Promise<OracleMaintenanceResult> => {
      return apiFetch('/api/docker/oracle-health', {
        method: 'POST',
        body: JSON.stringify({ containerName, schema, fix, user, password })
      });
    },
    openOracleSqlPlus: async (containerName: string, user?: string, password?: string): Promise<boolean> => {
      try {
        const res = await apiFetch<{ success: boolean }>('/api/docker/oracle-sqlplus', {
          method: 'POST',
          body: JSON.stringify({ containerName, user, password })
        });
        return res.success;
      } catch {
        return false;
      }
    },
    execOracleDataPump: async (params: OracleDataPumpParams): Promise<OracleMaintenanceResult> => {
      return apiFetch('/api/docker/oracle-datapump', {
        method: 'POST',
        body: JSON.stringify(params)
      });
    },
    openWtaKarafClient: async (containerName: string): Promise<boolean> => {
      try {
        const res = await apiFetch<{ success: boolean }>('/api/docker/wta-karaf-client', {
          method: 'POST',
          body: JSON.stringify({ containerName })
        });
        return res.success;
      } catch {
        return false;
      }
    }
  } satisfies Partial<ElectronAPI>;
}
