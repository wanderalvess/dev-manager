# Plano: evidências de QA com Zephyr e chat com MCP no Hub

Status: rascunho para decisão. Nada disto está implementado.

## 1. Pendências de informação (bloqueiam decisões)

- [x] Chave de um caso real: `DDWMISSI-T923` (projeto id 51900). Instância é Data Center.
- [x] Validado em 2026-12-06 com o PAT novo: `healthcheck` ok e `get_test_case("DDWMISSI-T923")` retornou o caso.
  - Os passos vêm inline em `testScript.steps` (`description`, `testData`, `expectedResult`, `index`). Não precisa de endpoint extra.
  - A ordem da lista não é confiável: o array veio com `index` 1 antes de `index` 0. Ordenar por `index` na importação.
  - Os campos de texto vêm em HTML (`<ol>`, `<br />`, `<strong>`, `<img>`). Converter para texto antes de virar passo.
  - Imagens em `expectedResult` apontam para `../rest/tests/1.0/attachment/image/<id>`, relativo ao Jira. Só entram se o Hub baixar o anexo com o mesmo token; hoje não faz isso.
  - Campos personalizados úteis para o passo: `Jornada`, `Funcionalidade`, `Serviço`, `Fluxo`.
- [ ] Os servidores MCP de Jira e Zephyr: comando local (stdio) ou URL HTTP, e quem fornece o token.
- [ ] Provedor de IA liberado pela empresa para uso por API (chave própria). O Copilot não tem API para o Hub.
- [ ] Se a CLI do Claude Code pode ser usada pelo Hub como processo filho.

## 2. Zephyr: importar passos pela chave do caso

**Instância da TOTVS é Zephyr Scale Data Center**, não Cloud. Base: `https://jiraproducao.totvs.com.br/rest/atm/1.0`, com `Authorization: Bearer <PAT do Jira>`. O endpoint Cloud (`api.zephyrscale.smartbear.com`) não serve aqui.

Referência: o servidor MCP Zephyr do plugin `tools/zephyr-mcp/` (README colado pelo usuário) já usa essa API em produção. Pontos a reaproveitar:
- Ler um caso: `GET /testcase/{key}` (a tool `get_test_case`). Ainda não confirmado se a resposta traz os passos inline; validar com `DDWMISSI-T923`.
- Buscar casos: `GET /testcase/search` com TQL, paginado (`hasMore`/`nextStartAt`).
- Cabeçalhos: User-Agent de navegador (senão 403 do Cloudflare); `Origin`/`Referer` na URL do Jira em POST/PUT (senão 403 XSRF). Só leitura não exige os dois, mas o cliente deve enviá-los sempre.
- Erros: 401 vira "token inválido"; o Jira responde anônimo quando o token está errado.

**Lacuna no Hub:** o formulário de fonte (`QualitySourceForm.tsx`) só oferece "Zephyr Scale (API v2 / Cloud)" e "Zephyr Squad / Jira Server". Falta uma opção "Zephyr Scale Data Center", com base `/rest/atm/1.0`.

Fluxo proposto:
1. QA digita a chave (ex.: `PROJ-T123`) no "Passos do caso".
2. O Hub busca os passos e preenche título, dados de teste e resultado esperado.
3. A criação segue o fluxo atual (passos Pendentes, print/vídeo/API/SQL em cada um).

Lacuna: não há API para gravar o status do passo no Zephyr. O resultado continua só na evidência do Hub.

## 3. Chat no Hub com ferramentas MCP (agente)

Estado atual:
- `LlmService` faz chat de texto (Anthropic, Gemini, OpenAI-compatível), sem tool use.
- O Hub é servidor MCP, mas não cliente.
- `@modelcontextprotocol/sdk` já é dependência.

Etapas:
1. Cliente MCP: conectar a servidores externos (stdio/HTTP) listados nas configurações; tokens em segredos.
2. Tool use no `LlmService`: enviar as ferramentas conectadas, executar as chamadas pedidas e devolver resultados em loop até a resposta final.
3. Interface de chat: linguagem natural; ações de escrita (criar bug, criar caso) exigem confirmação explícita.

Riscos:
- Escrita indevida no Jira/Zephyr: confirmação obrigatória.
- Credenciais: nunca em arquivo de configuração em texto puro.
- Custo e limite: já há `AiUsageService`; usar o mesmo controle.
