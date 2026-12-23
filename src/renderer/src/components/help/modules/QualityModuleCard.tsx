import React from 'react';
import { CheckCheck } from 'lucide-react';
import { ModuleBullets, ModuleCardShell, ModuleNavButton, type ModuleCardProps } from './ModuleCardShell';

export const QualityModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<CheckCheck className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-success/10 text-success"
    title="11. Central de Qualidade (QA &amp; PO)"
    subtitle="Matriz de Testes · Critérios de Aceite · Prontidão · Validação de Cenários"
    shortcut="Alt+Q"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="quality"
        colorClass="bg-success/10 hover:bg-success/20 text-success"
        label="Abrir Central de Qualidade"
      />
    }
  >
    <ModuleBullets
      intro="Hub de apoio e orquestração para testes de software, homologação de rotinas e acompanhamento de releases:"
      checkClass="text-success"
    >
      <span><strong>TAUT (Cypress):</strong> Painel integrado de testes de API e integração com seletor de tags (@cypress/grep), execução headless ou interativa (cy:open), streaming de console, sincronização de .env com o Oracle ativo, auditoria de cobertura Zephyr Scale (COVERAGE.md) e processamento automatizado de CSVs de intake.</span>
      <span><strong>Test Runners:</strong> Disparo e streaming em tempo real de testes unitários e de integração (Maven / JUnit / Mockito), testes web E2E (Playwright / Cypress) e coleções de API REST (Newman / Postman) com sincronização automática na Matriz de Validação.</span>
      <span><strong>Validador Regressivo Oracle (QA Studio):</strong> Execução automatizada de esteiras de queries e asserções de integridade no banco (com templates prontos para Venda PDV, Pré-Venda Balcão TV7/TV8, Sangria/Suprimento de Caixa, Inutilização de NFC-e, Kits/Cestas e Cancelamento), com obtenção direta de payloads JSON via banco Oracle (<code className="font-mono text-primary">PCINTEGRACAOCORE</code> / <code className="font-mono text-primary">DADOSTRANSFORMADOS</code>) ou por requisições HTTP a <code className="font-mono text-primary">APIs REST externas</code> (com Bearer tokens e JSONPath), preenchimento automático de binds, exportação/importação de templates (.json) e geração de evidências para o Jira. A suíte só é aprovada se houver asserções e todas puderem ser verificadas (JSON inválido ou JSONPath sem payload reprovam).</span>
      <span><strong>Matriz:</strong> Acompanhamento manual de testes funcionais, serviços e APIs, salvo apenas neste navegador. Os cenários iniciais são modelos e nascem como pendentes; a sincronização com Zephyr/Jira/Azure ainda não está implementada.</span>
      <span><strong>Prontidão (PO):</strong> Indicadores de prontidão da release, semáforo de entrega (nunca "pronta" com falhas, bloqueios ou pendências) e progresso por categoria, tudo calculado a partir da Matriz de Validação.</span>
      <span><strong>Validação de Cenários:</strong> Página própria com um cenário por aba, pensada para receber outros cenários. O primeiro, <strong>Bloqueio de Login</strong>, valida em homologação as 12 regras de bloqueio do login do WinThor com tentativas controladas contra o WTA e dois usuários de teste: bloqueio só na 5ª falha, senha certa sem token durante o bloqueio, outro cliente, bloqueio por usuário, logoff, falhas simultâneas, duração (4 ou 5 min), janela de contagem, exceções de APIs diferentes, exposição de erro e a correlação de cada falha com o <code className="font-mono text-primary">winthor.log</code> e a API <code className="font-mono text-primary">/winthor/ferramenta/servidor/v1/logs</code> (acesso restrito e nenhuma senha registrada). O segundo, <strong>Validação de API</strong>, chama uma API (com o login do WTA de Configurações, se precisar) e confronta a resposta com o esperado, regra a regra: status, tempo, cabeçalho, texto do corpo, campos do JSON e campo comparado com o valor de uma consulta no banco. O modelo <strong>Exceção</strong> confere exceções não mapeadas: 4xx em vez de 500, erro em JSON, nenhum stack trace, SQL, string de conexão ou token vazado e o erro registrado no <code className="font-mono text-primary">winthor.log</code> ou na API de logs, achado por um identificador único de cada execução. Relatório em Markdown para o Jira nos dois, para copiar ou baixar (.md), botões de copiar no passo a passo, nas evidências, no corpo, nos cabeçalhos e na requisição (como cURL, sem o token) e o <strong>Histórico</strong> das últimas 50 execuções, para reabrir, baixar ou apagar.</span>
      <span><strong>Jira & Zephyr:</strong> Em <strong>Publicar no Zephyr</strong>, escreva os casos de teste de uma issue (ou peça uma sugestão à IA, opcional), publique e crie o ciclo pelo servidor MCP, sempre com a sua autorização. Em <strong>Prompt para o Copilot</strong>, monte o pedido para o Copilot executar.</span>
      <span><strong>TestComplete:</strong> Lê os logs <code className="font-mono text-primary">.mht</code> da automação e mostra a aprovação, o resultado por área, onde as falhas se concentram, os campos com valor diferente do esperado e os cenários com falha. Com dois ou mais logs, compara cada execução com a anterior. Exporta o resultado em HTML, Markdown e JSON, guarda os 20 últimos em <strong>Comparações recentes</strong> e abre no navegador o log original de cada execução. Em <strong>Passo a passo</strong>, lê os projetos informados em <strong>Configurações</strong> e mostra como reproduzir à mão cada cenário: os SQLs de antes, as teclas e os campos, os valores esperados no banco e os comandos para voltar ao normal. Só no aplicativo instalado.</span>
      <span><strong>Testar pela issue:</strong> Fluxo guiado em cinco etapas, da issue do Jira ao envio dos resultados: <strong>Issue</strong> (resumo da tarefa), <strong>Versão</strong> (baixa e instala a versão citada na issue, com backup), <strong>Casos</strong> (casos do Zephyr vinculados à issue e o ciclo), <strong>Execução</strong> (resultado por passo e prints com Ctrl+V) e <strong>Envio</strong> (um resultado por caso no Zephyr, com os prints, e um comentário só na issue do Jira, com reenvio só do que falhou). O andamento fica salvo e dá para retomar depois.</span>
      <span><strong>Evidências:</strong> Captura de prints (inclusive por atalho global <code className="font-mono text-primary">Ctrl+Shift+E</code>), gravação de vídeo da tela ou janela escolhida em <strong>Capturar de</strong> (com pausa, salva como passo da evidência ou numa pasta à sua escolha), gravação de cliques com marcação exata por monitor/DPI e reexecução de roteiro, provas de API/SQL (na de SQL, <strong>Resultado esperado</strong> compara a tabela colada do Excel com o que a consulta trouxe), resultado por passo (<strong>Aprovado</strong>, <strong>Reprovado</strong> ou <strong>Bloqueado</strong>), casos do Zephyr buscados pela issue, publicação do resultado no Zephyr com os prints anexados à execução, publicação direta no Jira e botão <strong>Personalizar relatório…</strong> para marcar/desmarcar seções, passos, prints, provas e vídeos, reordenar passos e editar textos antes de gerar HTML, PDF ou Slides.</span>
      <span><strong>Papel QA:</strong> Em Configurações → Aparência → Seu papel (ou na pergunta do primeiro uso), escolher QA destaca o Validador Regressivo, os Test Runners e o TAUT, sobe o grupo Qualidade para o topo do menu e traz o ✨ de tour em cada uma dessas páginas. Nenhum módulo é bloqueado.</span>
      <span><strong>Exportação Markdown:</strong> Cópia de relatórios de homologação em 1 clique para Teams, Jira e Azure DevOps.</span>
    </ModuleBullets>
  </ModuleCardShell>
);
