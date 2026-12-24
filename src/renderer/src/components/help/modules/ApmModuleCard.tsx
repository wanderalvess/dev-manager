import React from 'react';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

export const ApmModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="apm" onNavigate={onNavigate}>
    <ModuleBullets intro="Recebe os traces das suas APIs (OpenTelemetry, porta 4318) sem subir um OTel Collector ou SigNoz:">
      <span><strong>Visão geral:</strong> requisições, percentis de duração (p50/p95/p99), taxa de erros, endpoints e consultas SQL mais lentas. Clicar num endpoint ou numa consulta abre os traces dele.</span>
      <span><strong>Traces:</strong> a lista de requisições, com busca, filtros e a opção <em>Mais lentos primeiro</em>.</span>
      <span><strong>Cascata:</strong> onde o tempo de cada requisição foi gasto, dividido entre <em>HTTP</em>, <em>Java</em> e <em>JDBC</em>. Clique numa camada para destacar só ela.</span>
      <span><strong>Como conectar:</strong> anexa o agente ao iniciar o Karaf pelo Hub (desligado por padrão, para não poluir o log do Karaf), troca a porta do receptor e define o nome do serviço. O agente é o <code className="font-mono text-primary">opentelemetry-javaagent.jar</code> em <code className="font-mono text-primary">&lt;karaf&gt;/bin</code>.</span>
    </ModuleBullets>
  </ModuleCardShell>
);
