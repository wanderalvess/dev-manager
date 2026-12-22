import React from 'react';
import { Terminal, Boxes, FileSearch, ScrollText } from 'lucide-react';
import { ModuleBullets, ModuleCardShell, ModuleNavButton, type ModuleCardProps } from './ModuleCardShell';

interface EnvironmentModuleCardProps extends ModuleCardProps {
  debugPort: number;
}

export const EnvironmentModuleCard: React.FC<EnvironmentModuleCardProps> = ({ debugPort, onNavigate }) => (
  <ModuleCardShell
    icon={<Terminal className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-info/10 text-info"
    title="1. Gestor de Ambiente &amp; Automação"
    subtitle="Servidor OSGi Debug, Portas &amp; Serviços"
    shortcut="Alt+1"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="env"
        colorClass="bg-info/10 hover:bg-info/20 text-info"
        label="Abrir Módulo de Ambiente"
      />
    }
  >
    <ModuleBullets
      intro="Automatiza o ciclo de preparação do computador para testes e depuração de ponta a ponta:"
      checkClass="text-success"
    >
      <span><strong>Parada dos Serviços:</strong> Interrompe serviços em segundo plano do Windows para liberar portas de rede.</span>
      <span><strong>Encerramento de Travas:</strong> Finaliza processos presos que travam arquivos JAR ou portas TCP.</span>
      <span><strong>Inicialização da IDE:</strong> Abre automaticamente o IntelliJ IDEA, VS Code ou Cursor conforme configurado.</span>
      <span><strong>Servidor Debug &amp; Terminal Integrado:</strong> Inicia o Karaf em modo JDWP (<code className="font-mono text-primary">:{debugPort}</code>) com Console Integrado interativo ou Janela Externa. O painel abre à direita pelo botão <strong>Console</strong> no topo ou via <code className="font-mono text-primary">Ctrl+`</code> em qualquer tela (com expansão em janela central), combinando a aba <strong>Karaf OSGi</strong> (<strong>Tail do log</strong>, <strong>Comandos</strong> rápidos e <strong>Watch</strong>) com novas abas de terminal do sistema via <strong>+</strong> / seletor (<code className="font-mono text-primary">PowerShell</code>, <code className="font-mono text-primary">CMD</code>, <code className="font-mono text-primary">Git Bash</code>, distros <code className="font-mono text-primary">WSL</code>, <code className="font-mono text-primary">Bash</code> e <code className="font-mono text-primary">SSH</code>).</span>
      <span><strong>Saúde do Sistema:</strong> Painel em tempo real com histórico gráfico de uso de CPU e memória RAM do host, além de alocação atual, média, pico e uptime do sistema operacional.</span>
    </ModuleBullets>
  </ModuleCardShell>
);

export const ContainersModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<Boxes className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-info/10 text-info"
    title="3. Containers Docker"
    subtitle="Gerenciador do Daemon Docker Local"
    shortcut="Alt+3"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="containers"
        colorClass="bg-info/10 hover:bg-info/20 text-info"
        label="Abrir Módulo de Containers"
      />
    }
  >
    <ModuleBullets
      intro="Controle intuitivo dos containers de apoio do seu ecossistema (bancos de dados, filas, caches):"
      checkClass="text-info"
    >
      <span><strong>Tela Ambiente WinThor:</strong> a topologia da stack (Oracle XE, WTA, WSH), o botão <em>Subir WinThor</em>, os snapshots do WSL e o Assistente do ambiente ficam na tela própria <em>Ambiente WinThor</em> (menu Infra).</span>
      <span><strong>Status em Tempo Real:</strong> Identifica containers ativos, portas expostas e consumo.</span>
      <span><strong>Grupos de Containers:</strong> Organize containers em grupos personalizados (ex: Bancos, APIs, Mensageria), configure ordem e tempos de warm-up/delay e suba ou pare todos de uma vez com 1 clique.</span>
      <span><strong>Ações em Lote e Seleção Múltipla:</strong> Marque múltiplos containers via checkboxes para subir, parar ou reiniciar em lote, ou salvar a seleção em um novo grupo permanente.</span>
      <span><strong>Streaming de Logs:</strong> Visualização contínua das saídas stdout/stderr de cada container.</span>
    </ModuleBullets>
  </ModuleCardShell>
);

export const DocsRagModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<FileSearch className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-primary/10 text-primary"
    title="7. Documentação, Base de Conhecimento &amp; Divergências"
    subtitle="RAG local · Chat com APIs Java + TDN · Código × TDN"
    shortcut="Alt+7"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="docs"
        colorClass="bg-primary/10 hover:bg-primary/20 text-primary"
        label="Abrir Documentação Semântica"
      />
    }
  >
    <ModuleBullets
      intro="Indexação de manuais, diagnósticos técnicos e contratos de API com pesquisa por significado conceitual:"
      checkClass="text-primary"
    >
      <span><strong>Perguntas em Linguagem Natural:</strong> Encontre respostas mesmo sem saber o nome exato da função.</span>
      <span><strong>100% Offline e Seguro:</strong> Processamento de embeddings local, sem envio de código para nuvem.</span>
      <span><strong>Documentos:</strong> lê e busca nos arquivos das suas pastas, projetos Git, Confluence e Jira. <em>Adicionar pasta</em> e <em>Atualizar</em> ficam no alto da tela.</span>
      <span><strong>Perguntar:</strong> a IA responde e cita as fontes. Escolha onde ela procura: <em>Meus documentos</em> ou <em>Base compartilhada</em> (APIs Java + TDN). Quem escreve é o motor de IA do Hub ou, na base, o GitHub Copilot CLI. Ligue a base em Configurações → IA &amp; LLM → Base de Conhecimento.</span>
      <span><strong>Escrever → A partir de uma issue:</strong> monta título, situação, solução e rótulos para você revisar e colar no TDN.</span>
      <span><strong>Código × TDN → Ligar páginas:</strong> onde você liga cada documento de código à página do TDN que o documenta (busca no TDN, <em>Ligar</em> e <em>Desfazer</em>). A mudança vai para o <code className="font-mono text-primary">docs/related-map.yml</code> do prompt-hub; clique em <em>Importar agora</em> para o servidor recalcular as divergências.</span>
      <span><strong>Escrever → A partir do código:</strong> leva a documentação técnica dos projetos para a base. Se o repositório tem a pasta <code className="font-mono text-primary">openwiki/</code>, que a esteira de CI da Engenharia gera e atualiza a cada build, a tela avisa e o botão <em>Usar documentação do OpenWiki</em> traz as páginas dela para a mesma revisão (o módulo é o nome do repositório; <code className="font-mono text-primary">log.md</code>, <code className="font-mono text-primary">INSTRUCTIONS.md</code> e os metadados ficam de fora). Quando a esteira atualizar, importe de novo: os selos mostram o que é novo e o que mudou. Edições feitas aqui não voltam para o OpenWiki. Sem a pasta, a área mapeia os controllers Spring de um projeto Java e gera um documento por endpoint (parâmetros, validações, exceções do controller e dos serviços). Você revisa, marca o que quer e publica na pasta do prompt-hub; depois importa e liga ao TDN em <em>Ligar páginas</em>. Lê também as exceções lançadas nos serviços chamados e deixa editar o texto antes de publicar. Sem IA conectada, sugere as skills <code className="font-mono text-primary">map-java-project</code> e <code className="font-mono text-primary">map-delphi-project</code> do Claude para gerar uma documentação mais completa; a pasta gerada entra por <em>Importar pasta de documentos…</em>, com a mesma revisão antes de publicar. É análise estática: confira antes de publicar.</span>
      <span><strong>Código × TDN → Resumo:</strong> a porcentagem de documentos de código que têm página do TDN ligada, por módulo, mais quantos divergem e o que falta vincular ou importar. Também lista, em <em>Falta documentar</em>, as perguntas que o chat não soube responder (guardadas só neste computador).</span>
      <span><strong>Código × TDN → Divergências:</strong> lista, do mais divergente ao mais alinhado, o que existe só no código e só no TDN, com os campos padrão de resposta à parte e o link da página do TDN.</span>
    </ModuleBullets>
  </ModuleCardShell>
);

export const LogsModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<ScrollText className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-warning/10 text-warning"
    title="10. Logs em Tempo Real &amp; Log Analyzer"
    subtitle="Tail -f · Diagnóstico ORA / NPE / OSGi"
    shortcut="Alt+8"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="logs"
        colorClass="bg-warning/10 hover:bg-warning/20 text-warning"
        label="Abrir Módulo de Logs"
      />
    }
  >
    <ModuleBullets
      intro="Monitoramento contínuo em tempo real (tail -f) de arquivos de log do Karaf e serviços locais:"
      checkClass="text-warning"
    >
      <span><strong>Log Analyzer WinThor:</strong> Classificação instantânea de falhas críticas (ORA-XXXXX, NullPointerException, BundleException, OutOfMemoryError).</span>
      <span><strong>Busca Contextual &amp; Modos:</strong> Localização no log completo (Enter/Shift+Enter mantendo o contexto ao redor), modo filtro com linhas de contexto (±1, ±3, ±5) e ação "No contexto".</span>
      <span><strong>Gaveta de Diagnóstico:</strong> Sugestão contextual de queries e ações corretivas em 1 clique.</span>
      <span><strong>Filtros por Nível:</strong> Destaque colorido para INFO, WARN e ERROR.</span>
    </ModuleBullets>
  </ModuleCardShell>
);
