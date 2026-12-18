## O que muda

<!-- O comportamento que mudou para o usuário ou para o código, em frases curtas. Não liste arquivos. -->

## Por quê

<!-- Problema ou pedido que motivou. Link da issue, se houver (Refs #123). -->

## Como testar

<!-- Passos para quem revisa reproduzir. Diga também o que NÃO foi validado (ex.: "não testado contra o Azure real"). -->

## Prints

<!-- Tela nova ou alterada: tema claro e escuro. Apague a seção se não houver UI. -->

## Checklist

- [ ] `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` passam localmente
- [ ] Lógica nova está no service / em função pura, com teste ao lado
- [ ] Nenhum arquivo alterado passou de 300 linhas (`npm run check:file-size`)
- [ ] Entrada de caminho, comando ou URL validada com os utilitários de `src/main/utils`
- [ ] Segredo novo coberto pela criptografia do `config.json`; tool MCP nova classificada em `toolSafety.ts`
- [ ] Central de Ajuda atualizada (funcionalidade visível ao usuário)
- [ ] Entrada em `## [Não lançado]` no CHANGELOG, escrita para o usuário
- [ ] `docs/MCP_TOOLS.md` atualizado (se mexeu em tool MCP)
- [ ] Sem URL interna, credencial ou dado real (o repositório é público)
- [ ] Se mexeu em empacotamento, módulos nativos ou `scripts/`: rodei `npm run pack`
