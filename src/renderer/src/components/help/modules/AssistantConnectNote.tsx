import React from 'react';
import { settingsPath } from '../../../utils/settingsPath';

/** Atalho para o registro automático, no topo das respostas que explicam o registro à mão. */
export const AssistantConnectNote: React.FC = () => (
  <p className="p-2.5 rounded-xl bg-card/80 border border-border">
    <strong className="text-foreground">Jeito mais fácil:</strong> com o Hub instalado pelo Setup, abra {settingsPath('tokens')}, cartão{' '}
    <strong className="text-foreground">Conectar ao assistente</strong>, e clique em <strong className="text-foreground">Conectar</strong> no VS Code, no IntelliJ
    (GitHub Copilot) ou no Claude Code. O Hub testa o servidor e grava o registro sem mexer nos outros. O passo a passo abaixo é para registrar à mão.
  </p>
);
