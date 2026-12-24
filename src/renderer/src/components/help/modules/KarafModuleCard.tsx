import React from 'react';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

const Code: React.FC<{ children: string }> = ({ children }) => <code className="font-mono text-primary">{children}</code>;

export const KarafModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="karaf" onNavigate={onNavigate}>
    <ModuleBullets>
      <span>
        <strong>Estado do servidor:</strong> o topo mostra se o Karaf está no ar e, com ele parado, oferece iniciar.
      </span>
      <span>
        <strong>Bundles:</strong> lista, instala, atualiza, reinicia e desinstala, com a lista relida a cada 10 s. Em cada linha,{' '}
        <em>Ver o log deste bundle</em> abre o Console já filtrado pelo nome, e <em>Monitorar</em> aplica <Code>bundle:watch</Code>.
      </span>
      <span>
        <strong>Features e repositórios:</strong> cadastra endereços Maven, atualiza os repositórios e instala ou desinstala features.
      </span>
      <span>
        <strong>Memória da JVM:</strong> gráfico de Heap e Non-Heap, aviso de risco de falta de memória e botão para rodar a coleta de lixo.
      </span>
      <span>
        <strong>Diagnósticos rápidos:</strong> comandos prontos, como <Code>bundle:list</Code> e <Code>log:display</Code>, com a saída na tela.
      </span>
      <span>
        <strong>Serviços (801):</strong> o atalho leva para <em>Rotinas › Serviços (801)</em>.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
