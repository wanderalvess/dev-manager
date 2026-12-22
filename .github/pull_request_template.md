## O que muda

<!-- O comportamento que mudou para o usuário ou para o código, em frases curtas. Não liste arquivos. -->

## Por quê

<!-- Problema ou pedido que motivou. "Closes #123" se este PR encerra a issue, "Refs #123" se é só uma parte. -->

- Nível ([PROCESSO.md](https://github.com/wanderalvess/dev-manager/blob/main/docs/PROCESSO.md#2-qual-caminho-seguir)): <!-- 0 ajuste, 1 melhoria, 2 spec, 3 spec e decisão -->
- Spec ou decisão: <!-- link, obrigatório nos níveis 2 e 3 -->

## Como testar

<!-- Passos para quem revisa reproduzir. Diga também o que NÃO foi validado (ex.: "não testado contra o Azure real"). -->

## Prints

<!-- Tela nova ou alterada: tema claro e escuro. Apague a seção se não houver UI. -->

## Checklist

- [ ] `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam localmente
- [ ] O PR faz uma coisa só e respeita o escopo da spec e as decisões do módulo
- [ ] Lógica nova está no service / em função pura, com teste ao lado
- [ ] Arquivos com até 300 linhas, quando possível (recomendação; `npm run check:file-size` mostra os maiores)
- [ ] Entrada de caminho, comando ou URL validada com os utilitários de `src/main/utils`
- [ ] Segredo novo coberto pela criptografia do `config.json`; tool MCP nova classificada em `toolSafety.ts`
- [ ] Central de Ajuda atualizada (funcionalidade visível ao usuário)
- [ ] Novidade em `changelog/<assunto>.md`, escrita para o usuário (se ele percebe a mudança)
- [ ] `docs/MCP_TOOLS.md` atualizado (se mexeu em tool MCP)
- [ ] Sem URL interna, credencial ou dado real (o repositório é público)
- [ ] Se mexeu em empacotamento, módulos nativos ou `scripts/`: rodei `npm run pack`
