/**
 * Respostas de "como faço X?" para o assistente: o que precisa, se já está pronto nesta máquina e o passo a passo.
 * A conferência usa só fatos baratos e de leitura (configuração, porta do Karaf, cenários salvos).
 */

export type HowToTopic = 'gerar_evidencia' | 'planejar_teste';

export interface HowToFacts {
  karafRunning: boolean;
  karafSshPort: number;
  jdkPath?: string;
  jdkExists: boolean;
  jiraConfigured: boolean;
  dbConnections: string[];
  deployProfiles: string[];
  apiScenarios: number;
  evidenceDir: string;
}

export interface HowToCheck {
  item: string;
  /** ok = pronto; falta = impede o fluxo; opcional = melhora o resultado, mas dá para seguir sem. */
  status: 'ok' | 'falta' | 'opcional';
  detalhe: string;
  comoResolver?: string;
}

export interface HowToAnswer {
  topico: HowToTopic;
  resumo: string;
  pronto: boolean;
  prerequisitos: HowToCheck[];
  passos: string[];
  comoPedir: string[];
  observacoes: string[];
}

const check = (item: string, ok: boolean, detalhe: string, comoResolver: string, seFaltar: 'falta' | 'opcional' = 'falta'): HowToCheck =>
  ok ? { item, status: 'ok', detalhe } : { item, status: seFaltar, detalhe, comoResolver };

function commonChecks(f: HowToFacts): HowToCheck[] {
  return [
    check(
      'Karaf rodando',
      f.karafRunning,
      f.karafRunning ? `SSH respondendo na porta ${f.karafSshPort}.` : `Nada respondendo na porta SSH ${f.karafSshPort}.`,
      'Suba o Karaf (Ambiente Dev ou serviço Windows) ou corrija a porta SSH em Configurações. Pelo assistente: env_launch_server_debug ou karaf_start_embedded.'
    ),
    check(
      'JDK do build',
      f.jdkExists,
      f.jdkExists ? `Diretório do JDK: ${f.jdkPath}.` : f.jdkPath ? `O Diretório do JDK (${f.jdkPath}) não existe.` : 'Diretório do JDK não configurado: o Maven usa o JAVA_HOME de quem abriu o Hub.',
      'Configurações › Caminhos & IDE › Diretório do JDK (ex.: C:\\Program Files\\Java\\jdk-1.8). Sem isso, projetos com Lombok antigo falham no build com JDK 21.',
      'opcional'
    ),
    check(
      'Perfil de deploy',
      f.deployProfiles.length > 0,
      f.deployProfiles.length ? `Perfis: ${f.deployProfiles.join(', ')}.` : 'Nenhum perfil de deploy cadastrado.',
      'Crie o perfil em Deploy › Editar etapas (build Maven + feature:repo-add/feature:install), ou atualize o bundle manualmente e só confirme com karaf_verify_bundle.',
      'opcional'
    ),
    check(
      'Conexão de banco',
      f.dbConnections.length > 0,
      f.dbConnections.length ? `Conexões: ${f.dbConnections.join(', ')}.` : 'Nenhuma conexão no DB Studio.',
      'Cadastre a conexão do Oracle do ambiente em DB Studio. É ela que confere a gravação (ex.: PCPEDI.NUMLOTE) e altera parâmetros.'
    ),
    check(
      'Token do Jira',
      f.jiraConfigured,
      f.jiraConfigured ? 'Token do Jira cadastrado: o assistente lê a issue sozinho.' : 'Sem token do Jira: você precisa colar o contexto da issue.',
      'Configurações › Integrações & Tokens › Jira (URL e token pessoal).',
      'opcional'
    )
  ];
}

export function buildHowTo(topic: HowToTopic, f: HowToFacts): HowToAnswer {
  if (topic === 'planejar_teste') {
    const prerequisitos = [commonChecks(f)[4], commonChecks(f)[3]];
    return {
      topico: topic,
      resumo: 'O assistente lê a issue e o código alterado e devolve cenários, pré-requisitos de dados, SELECTs e o roteiro de tools. Não executa nada.',
      pronto: prerequisitos.every((c) => c.status !== 'falta'),
      prerequisitos,
      passos: [
        'Informe a chave da issue e, se souber, o caminho do repositório.',
        'O assistente chama workflow_get_guide name=planejar_teste_jira e segue o roteiro (jira_get_issue + git_get_diff).',
        'Revise os cenários e responda as perguntas em aberto numa só mensagem.',
        'Peça para seguir com a evidência (roteiro evidencia_dev) usando o plano.'
      ],
      comoPedir: ['Planeje o teste da DDWMISSI-6147 no repositório WTAVAR-winthor-integracao-matcon.', 'Comando: /mcp__hub-manager__planejar_teste_jira'],
      observacoes: []
    };
  }

  const prerequisitos = [
    ...commonChecks(f),
    check(
      'Cenário da Validação de API',
      f.apiScenarios > 0,
      f.apiScenarios ? `${f.apiScenarios} cenário(s) salvo(s).` : 'Nenhum cenário salvo ainda.',
      'Não precisa criar antes: o assistente monta o cenário (qa_save_api_scenario) a partir do endpoint e do body base que você informar.',
      'opcional'
    )
  ];
  return {
    topico: topic,
    resumo:
      'A evidência dev sai da Validação de API: cada cenário é executado com regras (status, JSON e conferência no banco), fica no histórico e vira uma evidência única com um passo por cenário e uma tabela-resumo no fim.',
    pronto: prerequisitos.every((c) => c.status !== 'falta'),
    prerequisitos,
    passos: [
      'Diga a issue, o repositório e qualquer regra da sessão (ex.: não commitar). O resto o assistente tira do diff/commit e do Jira.',
      'O assistente chama workflow_get_guide name=evidencia_dev e pergunta, numa rodada só, o que faltar: perfil de deploy, endpoint, conexão e massa de dados.',
      'Deploy: deploy_run_profile, ou só karaf_verify_bundle se você já atualizou o bundle.',
      'Pré-requisitos de dados conferidos com SELECT; nada é criado ou alterado sem sua confirmação.',
      'Cada cenário roda por qa_run_api_scenario (não por http_send_request, que não entra no histórico), com regra db para a conferência no banco.',
      `Evidência: qa_save_scenario_run_as_evidence com mode single, kind dev, saveJson e summaryColumns (ou mode compare, com fields, para mostrar só o campo alterado antes e depois). Fica em ${f.evidenceDir}\\<ISSUE>\\<data>, com o relatório HTML e os JSON.`,
      'Você recebe a tabela final e o texto para colar na issue. Publicar no Jira só se pedir.'
    ],
    comoPedir: [
      'Gere a evidência dev da DDWMISSI-6147 no repositório WTAVAR-winthor-integracao-matcon. Não commitar.',
      'Comando: /mcp__hub-manager__evidencia_dev (Claude Code) ou a skill evidencia-dev (Copilot CLI: copie docs/skills/ para ~/.copilot/skills/).'
    ],
    observacoes: [
      'Ids, idRetaguarda e numero precisam mudar a cada envio quando a API rejeita duplicidade: peça valores aleatórios.',
      'Parâmetros alterados para o teste voltam ao valor original no fim, conferidos com SELECT.',
      'Dados de teste (lotes, pedidos órfãos) ficam listados como pendência; a limpeza só acontece se você pedir.'
    ]
  };
}
