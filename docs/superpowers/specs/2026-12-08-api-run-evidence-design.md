# Gravação de execuções da API como evidências do Hub

## Contexto

`qa_run_api_scenario` devolve o resultado e registra a execução em `scenario-runs`,
ao lado do `config.json`. Esse histórico é distinto da tela **Evidências**: ele não cria
uma sessão em `<pasta-do-config>/evidencias`, portanto não aparece no histórico dessa tela
nem na árvore de pastas de evidências.

## Desenho aprovado

Adicionar uma tool MCP explícita, `qa_save_scenario_run_as_evidence`, para materializar
uma execução já registrada como uma sessão da tela **Evidências**. A tool aceita o ID
da execução no histórico ou o `requestId` da chamada da API; rejeita identificadores
inexistentes e registros que não sejam execuções de API. Executar um cenário continua
sem criar uma evidência nesta área: o usuário precisa pedir a gravação explicitamente.

Os campos `issueKey`, `kind`, `responsible` e `version` são opcionais. Eles preenchem,
respectivamente, Tarefa, Tipo, Responsável e Ambiente/versão da sessão existente.
`kind` aceita `dev` ou `qa` e, quando omitido, usa `dev`. Sem `issueKey`, a sessão fica
na pasta `sem-tarefa`. O título usa o nome do cenário.

A sessão é criada pelo `EvidenceService` existente na raiz configurada
`<pasta-do-config>/evidencias`, para aparecer no histórico da página **Evidências**.
Cada regra da execução vira um passo com esperado, obtido e resultado; uma prova API
contém requisição, resposta, status, duração e `requestId`. Requisição, resposta e
cabeçalhos vêm do resultado mascarado já persistido no histórico. A gravação produz o
`session.json` da aplicação e um relatório HTML na própria pasta; a geração de PDF
continua disponível pela tela existente.

O histórico MCP continua sendo a fonte da execução. A sessão guarda o ID desse registro
como origem; pedir novamente a gravação da mesma execução devolve a sessão existente,
sem criar duplicata. A resposta da tool informa o ID da sessão e o caminho gravado.
Falhas de leitura ou escrita retornam erro explícito, sem resposta com aparência de
sucesso. A funcionalidade não publica nada no Jira.

## Alternativas consideradas

1. **Tool MCP explícita para escolher uma execução e salvá-la como sessão de Evidências
   (escolhida):** grava somente quando solicitada, integra à tela e à pasta existentes,
   e reutiliza a estrutura padrão do Hub.
2. Salvar toda execução de API automaticamente em Evidências: cria registros sem pedido
   explícito e pode poluir a tela e o disco.
3. Gravar somente Markdown em disco: deixa o relatório fora do histórico estruturado e
   da tela Evidências.

## Verificação

- Testes da conversão verificam campos opcionais/default, passos por regra, prova API
  com dados mascarados, metadados de origem e retorno idempotente.
- Testes da tool cobrem ID de histórico, `requestId`, execução ausente, tipo não API e
  propagação de erro de persistência.
- Teste de integração com diretório temporário verifica `session.json`, relatório HTML,
  caminho, e visibilidade via `EvidenceService.list()`.
- Atualizar tool safety, Central de Ajuda, catálogo MCP e changelog.
- Executar testes direcionados, lint e build; validar que arquivos de código alterados
  respeitam o limite de 300 linhas.
