import React from 'react';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

export const IntegrationsModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="integrations" onNavigate={onNavigate}>
    <ModuleBullets>
      <span>
        <strong>Estado de cada integração:</strong> assistentes de IA (MCP), provedores de LLM, Confluence, Jira, Azure DevOps,
        GitLab/GitHub, WinThor CCW, OpenTelemetry e webhooks.
      </span>
      <span>
        <strong>Filtros:</strong> veja só as ativas, as com problema ou as que ainda não foram configuradas.
      </span>
      <span>
        <strong>Atalho direto:</strong> cada cartão abre a seção das Configurações ou a tela que cuida daquela integração.
      </span>
      <span>
        <strong>Monitorar uma API:</strong> chama um endereço (GET ou HEAD) uma vez ou em intervalo e mostra status, tempo e corpo. Pausa
        quando você sai da tela e retoma na volta.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
