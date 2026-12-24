import React from 'react';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

const Code: React.FC<{ children: string }> = ({ children }) => <code className="font-mono text-primary">{children}</code>;

export const BackupsModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="db-backups" onNavigate={onNavigate}>
    <ModuleBullets>
      <span>
        <strong>Fazer backup:</strong> usa a conexão escolhida no topo da tela. No Oracle, dá para trocar o comando: <em>expdp padrão</em>,{' '}
        <em>expdp com VERSION=11.2</em> ou <em>exp clássico</em>.
      </span>
      <span>
        <strong>Comando próprio:</strong> marcadores como <Code>{'{filePath}'}</Code>, <Code>{'{user}'}</Code> e{' '}
        <Code>{'{connectString}'}</Code> são trocados pelos valores da conexão.
      </span>
      <span>
        <strong>Agendar e limpar:</strong> backups automáticos, com exclusão por idade ou por quantidade de arquivos.
      </span>
      <span>
        <strong>Restaurar e testar:</strong> restaura um arquivo da pasta ou testa a restauração numa base temporária.
      </span>
      <span>
        <strong>Histórico e webhooks:</strong> o que rodou e avisos no Slack, no Teams, no Discord ou num endereço seu.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
