// Conteúdo do guia "Casos e ciclos no Zephyr". A versão para ler fora do app é docs/guia-jira-zephyr.md: mudou aqui, mude lá.
import type { SetupSection } from './winthorSetupGuideData';

export const ZEPHYR_GUIDE_INTRO =
  'Escreva os casos de teste de uma issue no Hub, publique no Zephyr e crie o ciclo, sem abrir o VS Code. O Hub usa o servidor MCP do Zephyr, o mesmo que o Copilot usa. A IA é opcional.';

export const ZEPHYR_GUIDE_SECTIONS: SetupSection[] = [
  {
    id: 'preparar',
    label: 'Preparar',
    title: '1. Preparar (uma vez por máquina)',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Tenha o servidor MCP do Zephyr instalado. Se ele já funciona no Copilot do VS Code, está pronto.',
          'No Hub, abra Configurações › Integrações & Tokens e procure o cartão Servidores MCP (Jira & Zephyr).',
          'Clique em Importar no mcp.json que o Hub encontrou, ou em Escolher outro arquivo…',
          'Clique em Testar ao lado do servidor. Deve aparecer a quantidade de tools disponíveis.'
        ]
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'O servidor MCP tem credencial própria, separada do token do Zephyr salvo no Hub. Ela fica no arquivo .totvs\\credentials.json da sua pasta de usuário (ZEPHYR_BASE_URL e ZEPHYR_API_TOKEN) e é gravada pelo setup.ps1 do servidor. Não envie o token em chat nem em issue.'
      },
      { kind: 'p', text: 'Testar só confirma que o servidor abre. Quem confirma o token é o botão Carregar projeto, no próximo passo.' }
    ]
  },
  {
    id: 'casos',
    label: 'Publicar casos',
    title: '2. Escrever e publicar os casos',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Abra Jira & Zephyr, no grupo Qualidade, na aba Publicar no Zephyr.',
          'Informe a issue, pela chave (PROJ-1234) ou pelo link. O projeto sai dela.',
          'Clique em Carregar projeto. O Hub traz as pastas, as prioridades e os campos do projeto.',
          'Escreva os casos: nome, objetivo, pré-condição e os passos (ação, dados de teste e resultado esperado).',
          'Em Publicar os casos, escolha a pasta, a prioridade e os campos obrigatórios. Eles valem para todos os casos da tela.',
          'Clique em Publicar. Se faltar algo, a linha "Falta:" abaixo do botão diz o quê.',
          'Leia o que o servidor vai criar, escolha Sim, li e autorizo e clique em Confirmar.'
        ]
      },
      { kind: 'p', text: 'Cada caso criado fica vinculado à issue e sai da tela. O que falhar continua lá, com o motivo, para corrigir e reenviar. O limite é de 50 casos por envio.' },
      { kind: 'note', text: 'O rascunho fica salvo neste computador: dá para fechar o Hub e continuar depois.' }
    ]
  },
  {
    id: 'ia',
    label: 'IA (opcional)',
    title: '3. Sugerir casos com IA (opcional)',
    blocks: [
      { kind: 'p', text: 'Sugerir casos com IA lê a issue no Jira e pede uma sugestão ao GitHub Copilot CLI. O resultado só preenche o rascunho: a IA não publica nada.' },
      {
        kind: 'ul',
        items: [
          'Precisa do token do Jira em Configurações › Integrações & Tokens e do Copilot CLI instalado e com login.',
          'Gasta créditos da sua conta Copilot e envia a ela a descrição, as subtarefas e os comentários da issue.',
          'Revise cada caso. Onde a issue não diz, a IA é orientada a escrever "(confirmar)", mas ela pode errar.'
        ]
      }
    ]
  },
  {
    id: 'ciclo',
    label: 'Criar o ciclo',
    title: '4. Criar o ciclo',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Em Criar o ciclo, confira o nome. Os casos que você acabou de publicar já estão na lista.',
          'Para incluir casos que já existem, digite as chaves (PROJ-T10, PROJ-T11).',
          'Preencha os campos obrigatórios do ciclo, como a Sprint, se o projeto pedir.',
          'Clique em Criar ciclo e autorize, como nos casos.'
        ]
      },
      { kind: 'p', text: 'Para executar os casos com prints e enviar o resultado, continue em Testar pela issue ou em Evidências.' }
    ]
  },
  {
    id: 'autorizacao',
    label: 'Autorização',
    title: 'A janela de autorização',
    blocks: [
      {
        kind: 'table',
        head: ['O que você faz', 'O que acontece'],
        rows: [
          ['Sim, li e autorizo + Confirmar', 'O servidor grava no Zephyr.'],
          ['Não autorizo, Recusar ou fechar', 'Nada é gravado e o rascunho continua na tela.'],
          ['Não responder', 'O pedido expira em cerca de 3 minutos e nada é gravado. Publique de novo.']
        ]
      },
      { kind: 'p', text: 'Nenhuma opção vem marcada, e a IA não consegue responder por você.' }
    ]
  },
  {
    id: 'pasta',
    label: 'Pasta .zephyr',
    title: 'Pasta do projeto (.zephyr)',
    blocks: [
      {
        kind: 'p',
        text: 'O servidor guarda os campos e os valores padrão de cada projeto em .zephyr/<PROJETO>.json, sem credenciais. Se o time já tem esse arquivo num repositório, clique em Escolher… e aponte a pasta que contém o .zephyr: os padrões vêm preenchidos. Sem escolha, o Hub usa uma pasta própria.'
      }
    ]
  },
  {
    id: 'bugs',
    label: 'Criar bugs',
    title: 'E para abrir bugs?',
    blocks: [
      {
        kind: 'p',
        text: 'Use a aba Prompt para o Copilot, opção Criar bug: preencha os campos e clique em Copiar prompt para rodar no Copilot do VS Code, ou envie pelo próprio Hub com o servidor MCP do Jira marcado. Aqui quem executa é o Copilot, então a IA é necessária.'
      }
    ]
  },
  {
    id: 'problemas',
    label: 'Problemas',
    title: 'Não funcionou?',
    blocks: [
      {
        kind: 'table',
        head: ['O que aparece', 'O que fazer'],
        rows: [
          ['Nenhum servidor MCP cadastrado', 'Importe o mcp.json em Configurações › Integrações & Tokens.'],
          ['Nenhum servidor tem as tools do Zephyr', 'O servidor importado é outro, está desatualizado ou não abriu. Clique em Testar no cartão dele e veja o motivo.'],
          ['Token do Zephyr inválido ou expirado', 'Gere outro token no Jira e rode de novo o setup.ps1 do servidor MCP. Trocar o token só no Hub não resolve. Não precisa reiniciar o Hub.'],
          ['Credenciais ausentes', 'Rode o setup.ps1 na pasta do servidor MCP do Zephyr.'],
          ['Lote bloqueado; nada foi criado', 'Um campo está inválido ou já existe caso com o mesmo nome no projeto. A mensagem diz qual caso; corrija e publique de novo.'],
          ['Upload cancelado', 'A autorização foi recusada ou expirou. Nada foi criado.'],
          ['Confira no Zephyr se algo foi criado', 'A conexão caiu durante o envio. Olhe o projeto no Zephyr antes de repetir, para não duplicar.'],
          ['Projeto carregado, com ressalvas', 'As pastas ou as prioridades não vieram. Dá para publicar mesmo assim, digitando a pasta.']
        ]
      }
    ]
  }
];
