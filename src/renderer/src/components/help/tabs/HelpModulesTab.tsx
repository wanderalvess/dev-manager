import React from 'react';
import {
  EnvironmentModuleCard,
  ContainersModuleCard,
  DocsRagModuleCard,
  LogsModuleCard
} from '../modules/InfraModuleCards';
import { BackupsModuleCard } from '../modules/BackupsModuleCard';
import { DatabaseModuleCard } from '../modules/DatabaseModuleCard';
import { DeployModuleCard } from '../modules/DeployModuleCard';
import { GitModuleCard } from '../modules/GitModuleCard';
import { KarafModuleCard } from '../modules/KarafModuleCard';
import { RoutinesModuleCard } from '../modules/RoutinesModuleCard';
import { ApmModuleCard } from '../modules/ApmModuleCard';
import { McpModuleCard } from '../modules/McpModuleCard';
import { QualityModuleCard } from '../modules/QualityModuleCard';
import { HttpClientModuleCard } from '../modules/HttpClientModuleCard';
import { IntegrationsModuleCard } from '../modules/IntegrationsModuleCard';
import { IntegrationTraceModuleCard } from '../modules/IntegrationTraceModuleCard';
import { TerminalServersModuleCard } from '../modules/TerminalServersModuleCard';
import { WinthorModuleCard } from '../modules/WinthorModuleCard';

interface HelpModulesTabProps {
  debugPort: number;
  onNavigate?: (tab: string) => void;
  handleOpenMcpDocs: () => void;
  copyToClipboard: (text: string, key?: string) => void;
  copiedItem: string | null;
}

export const HelpModulesTab: React.FC<HelpModulesTabProps> = ({
  debugPort,
  onNavigate,
  handleOpenMcpDocs,
  copyToClipboard,
  copiedItem
}) => {
  return (
    // Mesma ordem do menu lateral (header/headerNavConfig.ts), conferida por HelpModulesTab.test.tsx.
    <div className="grid grid-cols-1 lg:grid-cols-2 min-[1700px]:grid-cols-3 gap-4">
      <EnvironmentModuleCard debugPort={debugPort} onNavigate={onNavigate} />
      <ContainersModuleCard onNavigate={onNavigate} />
      <WinthorModuleCard onNavigate={onNavigate} />
      <TerminalServersModuleCard onNavigate={onNavigate} />
      <RoutinesModuleCard onNavigate={onNavigate} />
      <KarafModuleCard onNavigate={onNavigate} />
      <LogsModuleCard onNavigate={onNavigate} />
      <ApmModuleCard onNavigate={onNavigate} />
      <IntegrationTraceModuleCard onNavigate={onNavigate} />
      <DatabaseModuleCard onNavigate={onNavigate} />
      <BackupsModuleCard onNavigate={onNavigate} />
      <GitModuleCard onNavigate={onNavigate} />
      <DeployModuleCard onNavigate={onNavigate} />
      <HttpClientModuleCard onNavigate={onNavigate} />
      <DocsRagModuleCard onNavigate={onNavigate} />
      <QualityModuleCard onNavigate={onNavigate} />
      <IntegrationsModuleCard onNavigate={onNavigate} />
      <McpModuleCard
        handleOpenMcpDocs={handleOpenMcpDocs}
        copyToClipboard={copyToClipboard}
        copiedItem={copiedItem}
      />
    </div>
  );
};
