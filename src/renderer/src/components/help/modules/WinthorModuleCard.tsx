import React from 'react';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

export const WinthorModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="winthor" onNavigate={onNavigate}>
    <ModuleBullets>
      <span>
        <strong>Local, Docker ou os dois:</strong> escolha o WTA e o WSH instalados neste Windows, a stack em containers no WSL ou veja os
        dois lado a lado. Cada cartão mostra o que está no ar e tem o próprio guia.
      </span>
      <span>
        <strong>Próximo passo:</strong> o painel do ambiente diz o que falta e o que fazer agora.
      </span>
      <span>
        <strong>Subir WinThor:</strong> liga banco, WTA e WSH na ordem certa.
      </span>
      <span>
        <strong>Assistente do ambiente:</strong> confere os requisitos e monta o ambiente do zero.
      </span>
      <span>
        <strong>Snapshots:</strong> guarda a distro do WSL num arquivo .tar, para restaurar ou levar a outra máquina.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
