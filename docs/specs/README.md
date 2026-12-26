# Specs

Uma spec diz **o que será construído, o que fica de fora e como saber que está pronto**. É escrita antes do
código e serve de registro: não espera aceite. Quando ela é necessária: [PROCESSO.md](../PROCESSO.md#2-qual-caminho-seguir).

## Criar

1. Copie o [_modelo.md](_modelo.md) para `<número da issue>-titulo-curto.md` (ex.: `251-perfis-de-trabalho.md`). O número
   da issue evita que duas pessoas peguem o mesmo.
2. Acrescente a linha dela na tabela abaixo.
3. Siga para o código e envie tudo no mesmo PR.

Procure caber em duas páginas. Se não couber, provavelmente são duas specs.

## Estados

`Rascunho` → `Em andamento` → `Entregue`. Saídas: `Descartada` (com o motivo) e `Substituída por <spec>`.

Spec entregue não é reescrita para acompanhar o código: mudança posterior é outra issue, com outra spec se for o caso.

## Specs atuais

| Issue | Spec | Módulo | Estado |
| :--- | :--- | :--- | :--- |
| [#251](https://github.com/wanderalvess/dev-manager/issues/251) | [Cada PR escreve sua novidade sem conflitar](251-changelog-em-fragmentos.md) | Base compartilhada (release) | Entregue; falta validar na primeira release |
| [#263](https://github.com/wanderalvess/dev-manager/issues/263) | [Comparar logs do TestComplete](263-comparar-logs-testcomplete.md) | TestComplete (novo) | Entregue; falta validar com dois logs reais |
| [#273](https://github.com/wanderalvess/dev-manager/issues/273) | [Passo a passo dos cenários do TestComplete](273-passo-a-passo-testcomplete.md) | TestComplete | Em andamento |
| a criar | [Cada conexão com o seu tempo limite](tempo-limite-das-consultas.md) | Banco de Dados | Entregue; falta a queda de rede num Oracle real |
| a criar | [Rotinas, objetos de banco e serviços do WTA na mesma tela](rotinas-814-e-servicos-801.md) | Catálogo de Rotinas | Entregue; falta validar num WTA real |
| a criar | [Comparar a estrutura das tabelas entre dois bancos](comparar-estrutura-entre-conexoes.md) | Banco de Dados | Entregue; falta validar entre duas bases do WinThor |
| a criar | [Datas, seleção, script e histórico no resultado do banco](datas-e-selecao-na-grade.md) | Banco de Dados | Em andamento; falta conferir numa base WinThor real |
| a criar | [Diagrama das tabelas ligadas](diagrama-das-tabelas.md) | Banco de Dados | Em andamento; falta conferir numa base WinThor real |
| a criar | [Conexão de banco por túnel SSH](banco-tunel-ssh.md) | Banco de Dados | Em andamento; falta conferir num servidor SSH da empresa |
| a criar | [Comparar registros entre dois bancos](comparar-registros-entre-conexoes.md) | Banco de Dados | Entregue; falta validar entre duas bases reais |
| a criar | [Achar e consertar o código que está dentro do banco](codigo-do-banco.md) | Banco de Dados | Entregue; falta o Oracle 11g |
| a criar | [Ver quem está travando quem no banco](travas-do-banco.md) | Banco de Dados | Entregue; falta o Oracle 11g |
| a criar | [Importar CSV ou Excel para uma tabela](importar-planilha-para-tabela.md) | Banco de Dados | Entregue; falta o Oracle 11g |
| a criar | [Abrir a rotina e saber se ela abriu](abertura-de-rotina.md) | Catálogo de Rotinas | Em andamento; falta validar com tudo ligado |
| a criar | [Instalar o WinThor pelo assistente do ambiente local](instalar-winthor-local.md) | Ambiente WinThor | Em andamento; falta validar numa máquina limpa |
| a criar | [Revisão geral das telas](revisao-geral-telas.md) | Todos | Entregue, exceto Banco de Dados e Evidências; falta validar com sistemas reais |
| a criar | [Conectar o assistente de IA ao Hub com um clique](conectar-ao-assistente.md) | Configurações, MCP | Entregue; falta validar no VS Code e no IntelliJ reais |
| [#303](https://github.com/wanderalvess/dev-manager/issues/303) | [Documento de Spike com a conclusão na frente](303-documento-de-spike.md) | Evidências | Entregue; falta validar no Jira real |

## Documentos anteriores a este formato

Ficam onde estão, para não quebrar links. Os marcados com **Rever** têm um estado que não confere com o código e precisam
de alguém que conheça o assunto: ou o que falta vira issue, ou o documento é dado como entregue ou descartado.

| Documento | Estado | O que falta |
| :--- | :--- | :--- |
| [Chamados no Jira](../plano-chamados-jira.md) | Pendente | Projeto no Jira onde todos possam criar itens |
| [Tela Containers](../plano-tela-containers.md) | Em andamento | Terminal interativo (C5) |
| [Database Studio](../superpowers/plans/2026-10-06-database-studio-evolucao.md) | Em andamento | B7 e o que a tabela de fases do documento listar |
| [Queda do WTA no INFR](../plano-diagnostico-queda-wta-infr.md) | Entregue no Hub | Fase 4, no repositório INFR-Docker |
| [CA do proxy no INFR-Docker](../plano-infr-docker-ca-e-entrypoint.md) | Entregue no Hub | Teste contra o proxy real e envio do commit ao INFR-Docker |
| [Execução de QA pela issue](../proposta-execucao-qa-pela-issue.md) | Entregue | Validação no Jira e no Zephyr reais |
| [Evidências de QA e chat com MCP](../plano-qa-zephyr-e-chat-mcp.md) | **Rever** | Diz "nada implementado", mas já há importação do Zephyr em Evidências |
| [Matriz de Homologação e Zephyr](../superpowers/plans/2026-10-06-quality-zephyr-sync.md) | **Rever** | Diz "nada implementado"; conferir se a decisão 0014 a substitui |
| [Coleta da integração](../roteiro-coleta-integracao.md) | **Rever** | Conferir o que já foi coletado para a decisão 0003 |
| [Arquivos grandes](../superpowers/specs/2026-10-01-large-files-ai-review-design.md) | Entregue | |
| [Evidência de execução da API](../superpowers/specs/2026-12-08-api-run-evidence-design.md) | Entregue | |
| [Autenticação WTA no MCP HTTP](../superpowers/specs/2026-12-08-http-settings-auth-design.md) | Entregue | |
| [TODO.md](../../TODO.md) (rotina 814) | Entregue | Validação no WTA real |
