# Cada PR escreve sua novidade sem conflitar com os outros

- **Issue:** [#251](https://github.com/wanderalvess/dev-manager/issues/251)
- **Estado:** Rascunho
- **Autor:** @wanderalvess
- **Módulos:** base compartilhada (build e release)
- **Decisões relacionadas:** [0015](../decisions/0015-processo-para-varias-pessoas.md)

## Problema

Todo PR com mudança visível escreve no mesmo trecho do `CHANGELOG.md`, a seção `[Não lançado]`. Dos 60 PRs mesclados até
2026-12-22, 54 alteraram esse arquivo. Com várias pessoas:

- cada merge deixa os outros PRs abertos em conflito;
- ao resolver o conflito, um item pode parar numa versão já lançada. Já houve commit só para corrigir isso ("notas do RDP
  voltam para Não lançado").

## Escopo

**Entra:**

- cada PR cria um arquivo próprio em `changelog/`, em vez de editar o `CHANGELOG.md`;
- um comando reúne os arquivos na seção da versão, no PR de release;
- o CI recusa arquivo fora do formato;
- guias, template de PR e `AGENTS.md` atualizados.

**Não entra:**

- mudar o formato do `CHANGELOG.md` ou o modal **Novidades da versão**: os dois continuam como estão;
- reescrever versões antigas;
- gerar o texto a partir dos commits: o CHANGELOG é escrito para o usuário, e os commits, para quem desenvolve;
- escolher o número da versão ou alinhar os números fixos no código (outra melhoria da decisão 0015).

## Como vai funcionar

**No PR de funcionalidade**, a pessoa cria `changelog/<assunto-curto>.md`, com as mesmas subseções de hoje:

```markdown
### Corrigido
- **Rollback**: a mensagem de sucesso sumia na hora. Agora fica na tela.
```

O nome é livre, em kebab-case; o da branch, sem o prefixo, costuma servir. Um arquivo pode ter mais de uma subseção.
Mudança que o usuário não percebe não precisa de arquivo.

**No PR de release**, depois de subir a versão no `package.json`:

```powershell
npm run changelog:release
```

O comando:

1. lê a versão do `package.json` e usa a data do dia;
2. junta os itens dos arquivos e os que ainda estiverem em `[Não lançado]`;
3. cria `## [X.Y.Z] - AAAA-MM-DD` com as subseções na ordem Adicionado, Alterado, Corrigido, Segurança, Removido;
4. apaga os arquivos já reunidos e mostra o que entrou.

Dentro de cada subseção vêm primeiro os itens de `[Não lançado]` e depois os arquivos em ordem alfabética, para o resultado
ser sempre o mesmo. Quem fecha a versão pode reordenar e ajustar o texto antes do commit.

**Quando dá errado**, o comando não altera nada e diz o arquivo e o motivo:

- a versão já existe no `CHANGELOG.md`;
- não há nenhum item para lançar;
- algum arquivo está fora do formato.

**Formato válido:** só as cinco subseções conhecidas, cada uma com ao menos um item iniciado por `- `, sem título de versão
e sem texto fora de subseção. O `changelog/README.md` explica o formato e é ignorado pelo comando.

## Critérios de aceite

- [ ] Dados dois PRs com arquivos diferentes em `changelog/`, quando um é mesclado, então o outro não entra em conflito
      por causa do CHANGELOG.
- [ ] Dados arquivos válidos e itens em `[Não lançado]`, quando rodo `npm run changelog:release`, então todos aparecem uma
      única vez na seção nova, e os arquivos são apagados.
- [ ] Dado um arquivo inválido, quando rodo o comando, então nada é alterado e a mensagem aponta o arquivo e o motivo.
- [ ] Dada uma versão que já existe, quando rodo o comando, então ele se recusa e nada é alterado.
- [ ] Dado um item com várias linhas ou sublista, quando ele é reunido, então o texto fica idêntico ao original.
- [ ] Dado um PR com arquivo fora do formato, quando o CI roda, então o check `verify` falha.
- [ ] Dada uma seção criada pelo comando, quando rodo `npm run release:notes`, então as notas saem com todos os itens.
- [ ] As versões antigas do `CHANGELOG.md` não mudam em nenhum byte.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | Nenhum. Modal, notas da release, instalador, Docker e `release.yml` continuam lendo o `CHANGELOG.md` |
| Modo Web/Docker e MCP | Não se aplica |
| Segurança | Nenhuma entrada externa; o comando só escreve em `CHANGELOG.md` e `changelog/` |
| Métrica de uso e Central de Ajuda | Não se aplica: nada muda para o usuário |

Ao rodar o Hub pelo código-fonte, as novidades ainda não lançadas deixam de aparecer no modal até o PR de release.

## Entregas

1. **Comando e validação.** Funções puras com teste, `changelog:release` e `changelog:check`, passo no `ci.yml` e
   `changelog/README.md`. Inofensivo sozinho: `[Não lançado]` continua funcionando.
2. **Virada.** `CONTRIBUTING.md`, `AGENTS.md`, `docs/PROCESSO.md`, `docs/RELEASE.md` e template de PR passam a pedir o
   arquivo. PR já aberto pode manter o item em `[Não lançado]`, porque o comando reúne os dois.

## Validação

- **Automática:** testes das funções de leitura, validação e junção, incluindo quebras de linha do Windows (CRLF).
- **Real:** o primeiro PR de release depois da virada, conferindo o modal **Novidades da versão** no app instalado.
  Depende do mantenedor.

## Perguntas em aberto

Nenhuma muda o escopo. Para o mantenedor confirmar no aceite:

1. **O CI deve exigir o arquivo em todo PR `feat` e `fix`?** Recomendação: não. Muitos `fix` são internos; o item do
   checklist e a revisão bastam. Rever se as novidades começarem a faltar.
2. **O CI deve recusar edição direta do `CHANGELOG.md` fora da release?** Recomendação: não. Corrigir o texto de uma
   versão antiga é legítimo.
