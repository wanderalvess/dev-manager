import type {
  Routine801CatalogResponse,
  Routine801InstallRequest,
  Routine801InstallResult
} from '../../../../shared/types';
import type { Routine801InstalledResult, Routine801PlanRequest, Routine801PlanResult, Routine801VerifyRequest, Routine801VerifyResult } from '../../../../shared/routine801Plan';
import type { ElectronAPI } from '../../../../preload/index';
import type { BridgeDeps } from './core';

/** Adaptador web (REST/WebSocket) dos canais: Rotina 801 - Atualização e Instalação de Serviços Web Oficiais. */
export function createRoutine801Api({ apiFetch }: BridgeDeps) {
  return {
    // Rotina 801 - Atualização e Instalação de Serviços Web Oficiais
    routine801GetInstallations: async (customUrl?: string): Promise<Routine801CatalogResponse> => {
      const query = customUrl ? `?url=${encodeURIComponent(customUrl)}` : '';
      return apiFetch(`/api/routine801/instalacao${query}`);
    },

    routine801GetUpdates: async (customUrl?: string): Promise<Routine801CatalogResponse> => {
      const query = customUrl ? `?url=${encodeURIComponent(customUrl)}` : '';
      return apiFetch(`/api/routine801/atualizacao${query}`);
    },

    routine801CheckServer: async (customUrl?: string): Promise<{ ok: boolean; status: number; message: string; url: string }> => {
      const query = customUrl ? `?url=${encodeURIComponent(customUrl)}` : '';
      return apiFetch(`/api/routine801/health${query}`);
    },

    routine801GetInstalled: async (serverUrl?: string): Promise<Routine801InstalledResult> =>
      apiFetch(`/api/routine801/installed${serverUrl ? `?url=${encodeURIComponent(serverUrl)}` : ''}`),

    routine801Plan: async (request: Routine801PlanRequest): Promise<Routine801PlanResult> =>
      apiFetch('/api/routine801/plan', { method: 'POST', body: JSON.stringify(request) }),

    routine801Verify: async (request: Routine801VerifyRequest): Promise<Routine801VerifyResult> =>
      apiFetch('/api/routine801/verify', { method: 'POST', body: JSON.stringify(request) }),

    routine801InstallFeatures: async (request: Routine801InstallRequest): Promise<Routine801InstallResult> => {
      return apiFetch('/api/routine801/install', {
        method: 'POST',
        body: JSON.stringify(request)
      });
    }
  } satisfies Partial<ElectronAPI>;
}
