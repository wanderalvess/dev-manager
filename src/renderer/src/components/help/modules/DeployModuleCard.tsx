import React from 'react';
import { settingsPath } from '../../../utils/settingsPath';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

export const DeployModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="deploy" onNavigate={onNavigate}>
    <ModuleBullets intro="Cada perfil é uma sequência de etapas de compilação e publicação:">
      <span><strong>Karaf OSGi:</strong> Comandos <code className="font-mono text-primary">feature:repo-add</code> e <code className="font-mono text-primary">feature:install</code> sugeridos pelo <code className="font-mono text-primary">pom.xml</code>.</span>
      <span><strong>Proteção Prévia OSGi:</strong> Validação automática do status do Karaf (porta SSH configurada) antes de compilar ou instalar, prevenindo falsos sucessos e esperas desnecessárias com container offline.</span>
      <span><strong>Mesma versão, jar novo:</strong> com versão fixa (sem <code className="font-mono text-primary">-SNAPSHOT</code>), o <code className="font-mono text-primary">feature:install</code> responde <em>No deployment change</em> e mantém o jar antigo. O deploy percebe, roda <code className="font-mono text-primary">bundle:update</code> nos bundles do projeto (mesmo grupo e versão do pom) e <code className="font-mono text-primary">bundle:refresh</code>; sem bundle do projeto para atualizar, termina com erro em vez de um falso sucesso.</span>
      <span><strong>Docker Pipelines:</strong> Build de imagem, push para registry e restart do serviço em etapas separadas.</span>
      <span><strong>Diagnóstico Inteligente de Dependências OSGi:</strong> Detecção e parsing automático de falhas <code className="font-mono text-primary">ResolutionException</code> / <code className="font-mono text-primary">missing requirement</code>, correlacionando o pacote ausente com o <code className="font-mono text-primary">pom.xml</code> e sugerindo card de ação com 1 clique para rodar o perfil da dependência ou instalar a release necessária.</span>
      <span><strong>Montar fila:</strong> No painel de etapas, <em>Montar fila</em> lê os projetos Maven da pasta de projetos ({settingsPath('dirs')}), deixa você marcar quais compilar e gera as etapas de build já ordenadas por dependência (<code className="font-mono text-primary">pom.xml</code>: dependências e parent). Os projetos de que os marcados dependem entram sozinhos (opcional), há opção de pular testes e de instalar no Karaf os projetos com packaging <code className="font-mono text-primary">bundle</code>, e o resultado pode ser acrescentado ou substituir as etapas do perfil. Dependência circular é avisada.</span>
      <span><strong>Escolher as etapas:</strong> Desmarque as que não quer rodar com o perfil (ex.: um <code className="font-mono text-primary">mvn clean</code> demorado que já foi feito), use <strong className="text-foreground">"Daqui em diante"</strong> para rodar de um ponto até o final, ou execute uma etapa sozinha.</span>
      <span><strong>Cadeia multi-módulos:</strong> Compila os projetos em ordem e leva a versão de cada um para o <code className="font-mono text-primary">pom.xml</code> do próximo. Com <em>Instalar a última camada no Karaf</em> marcado, os comandos saem do <code className="font-mono text-primary">pom.xml</code> desse projeto, com a versão do momento em que a cadeia foi salva.</span>
    </ModuleBullets>
  </ModuleCardShell>
);
