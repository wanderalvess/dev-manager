# Processo: da ideia ao merge

Como uma mudança nasce, é decidida e entra na `main` quando várias pessoas (e assistentes de IA) trabalham ao mesmo
tempo. O [CONTRIBUTING.md](../CONTRIBUTING.md) explica **como** escrever código, commit e PR; este documento define **o
que precisa existir antes do código, quem decide e como não atropelar o trabalho do outro**.

## 1. Onde cada coisa mora

Cada pergunta tem um lugar só. Se a mesma informação estiver em dois, vale o da tabela.

| Pergunta | Documento | Vida útil |
| :--- | :--- | :--- |
| O que queremos e quem está fazendo? | **Issue** no GitHub | Fecha com o PR que entrega |
| O que será construído e como saber que está pronto? | **Spec** em [docs/specs/](specs/README.md) | Congela ao ser entregue |
| Por que escolhemos este caminho e não outro? | **Decisão** em [docs/decisions/](decisions/README.md) | Permanente; só é substituída |
| Quais regras valem para todo o código? | [AGENTS.md](../AGENTS.md) | Sempre atual |
| Quem responde por cada parte? | [docs/MODULOS.md](MODULOS.md) | Sempre atual |
| O que mudou para o usuário? | [changelog/](../changelog/README.md) até a release; depois, [CHANGELOG.md](../CHANGELOG.md) | Permanente |

- **Plano de execução não é documento próprio.** As etapas ficam na seção "Entregas" da spec ou na issue. Não crie
  `docs/plano-*.md`, `docs/proposta-*.md` nem itens novos no `TODO.md`.
- **Andamento fica na issue**, não na spec. A spec só muda de estado.

## 2. Qual caminho seguir

Comece de cima e pare na primeira linha que servir.

| Nível | Quando | O que precisa antes do código |
| :--- | :--- | :--- |
| **3. Spec + decisão** | É nível 2 **e** há uma escolha difícil de desfazer ou que contraria uma decisão aceita | Spec e decisão aceitas |
| **2. Spec** | Qualquer gatilho da lista abaixo | Issue e spec aceita |
| **1. Melhoria** | Muda o que o usuário vê, dentro de um módulo só | Issue com critério de aceite |
| **0. Ajuste** | Correção pequena, texto, teste, refatoração sem mudar comportamento | Nada: PR direto |

**Gatilhos do nível 2** (basta um):

- tela, aba ou módulo novo;
- mexe na regra de negócio de mais de um módulo do [mapa](MODULOS.md);
- muda um contrato: formato do `config.json`, rota REST, nome ou parâmetro de tool MCP, JSON de uso;
- executa comando, grava em banco ou escreve em sistema externo (Jira, Zephyr, Azure, WTA) de um jeito novo;
- guarda ou transmite credencial;
- dependência nova no `package.json` ou módulo nativo;
- não cabe em um PR revisável de uma vez.

Correção urgente em produção é sempre nível 0. Se ela exigir uma escolha importante, a decisão é registrada em seguida.

## 3. O fluxo

```mermaid
flowchart LR
  A[Issue] --> B{Nível}
  B -->|0 ou 1| E[Branch e PR rascunho]
  B -->|2 ou 3| C[PR só com a spec<br/>e a decisão]
  C -->|aceita| E
  C -->|recusada| X[Fecha com o motivo]
  E --> F[CI verde]
  F --> G[Merge na main]
  G --> H[PR de release]
  G --> I[Validação no ambiente real]
```

1. **Issue.** Descreva o problema antes da solução. Procure se já existe uma igual.
2. **Triagem.** O responsável do módulo confirma o nível e o módulo. Só então alguém se atribui.
3. **Assumir.** Quem vai fazer se coloca em *Assignees*. Issue com responsável não é pega por outra pessoa sem
   combinar. Parou de trabalhar nela? Remova-se.
4. **Spec (níveis 2 e 3).** Um PR só de documentação, revisado e mesclado **antes** do código. Discordância aparece
   quando mudar ainda é barato.
5. **Código.** Branch a partir da `main` atual e **PR em rascunho logo no primeiro push**: é assim que os outros veem
   em quais arquivos você está mexendo.
6. **Merge.** Com o CI verde, o autor mescla. Quando pedir revisão antes: seção 5.
7. **Validação real.** Ver a seção 6.

## 4. Trabalhar em paralelo sem colisão

- **Uma issue, uma branch, um responsável.** Trabalho grande vira várias issues, cada uma entregável sozinha.
- **Branch curta.** Traga a `main` (`git merge origin/main`) todo dia. Branch de uma semana é sinal de que a issue
  deveria ter sido dividida.
- **Refatoração separada.** Mover ou dividir arquivo vai num PR próprio, avisado na issue.
- **Fora do seu módulo, avise.** Precisou mudar um arquivo de outro responsável? Peça a revisão dele.
- **PR que depende de outro** diz isso na primeira linha da descrição.

### Arquivos disputados

Medido nos últimos 60 PRs mesclados até 2026-12-22. São os pontos de conflito mais prováveis.

| Arquivo | PRs | Regra |
| :--- | :--- | :--- |
| `CHANGELOG.md` | 54 | Não edite: crie um arquivo em [changelog/](../changelog/README.md). Só o PR de release altera o `CHANGELOG.md` |
| `helpData.tsx` | 33 | Texto de módulo vai no card em `components/help/modules/`; FAQ, em `components/help/faq/` |
| `src/mcp/index.ts` | 30 | Tool nova nasce em `src/mcp/tools/<assunto>Tools.ts`; aqui, só o registro |
| `package.json` e lock | 28 | Versão só no PR de release. No conflito do lock, aceite o da `main` e refaça a instalação da dependência |
| `src/shared/types.ts` | 11 | Tipos novos em `src/shared/<assunto>Types.ts` |
| `src/preload/index.ts` | 11 | API nova em `src/preload/<assunto>Api.ts` |
| `src/server/index.ts` | 8 | Rota nova em `src/server/routes/<assunto>Routes.ts` |

## 5. Quem decide

| Papel | Decide |
| :--- | :--- |
| **Autor** | Como implementar dentro da spec e das regras do `AGENTS.md` |
| **Responsável do módulo** | Nível da issue e aceite da spec do módulo |
| **Mantenedor** | Aceite das decisões (nível 3), releases, desempate |

- **Spec que toca mais de um módulo** precisa do aceite de todos os responsáveis.
- **O merge do código depende só do CI verde.** Ninguém precisa aprovar, e o autor pode mesclar.
- **Peça revisão mesmo assim** quando mexer no módulo de outra pessoa, em arquivo sensível do
  [CODEOWNERS](../.github/CODEOWNERS), em comando executado, escrita em banco ou credencial. O CI não percebe esses erros.
- **Spec e decisão continuam precisando de aceite, e o aceite é o merge do PR delas**, feito ou pedido por quem aceita: o
  responsável do módulo ou, na decisão, o mantenedor. Ninguém precisa escrever "Aceita". Merge feito por outra pessoa não
  vale como aceite; o GitHub não o bloqueia, é uma regra do time. Conversa em chat ou reunião vira comentário na issue ou
  no PR; o que não está escrito no repositório não foi decidido.
- **Decisão aceita vale até ser substituída.** Quem discorda abre outra decisão, não um PR que a ignora.
- **Mudou de rumo no meio?** Atualize a spec no mesmo PR do código. Se a mudança atinge o escopo ou os critérios de
  aceite, peça novo aceite antes de continuar.

## 6. Pronto e validado são coisas diferentes

Boa parte do Hub fala com sistemas que o CI não tem (WinThor, Azure, Zephyr, Terminal Server).

**Pronto para o merge:** critérios de aceite atendidos, CI verde, Ajuda atualizada e novidade em `changelog/`.

**Validado:** alguém usou contra o sistema real. Quando isso não aconteceu antes do merge:

1. o PR diz o que não foi validado;
2. a spec ou a decisão fica com validação **simulada** ou **pendente**;
3. uma issue fica aberta com o roteiro do teste, para quem tem o ambiente.

## 7. Assistentes de IA

- O assistente segue os mesmos níveis. Se o pedido cair no nível 2 ou 3 e não houver spec aceita, ele escreve a spec
  primeiro, em vez de começar pelo código.
- Uma tarefa, uma branch, um worktree. Duas sessões nunca escrevem na mesma pasta.
- Quem abriu o PR responde por ele, tenha ou não escrito o código.
- O assistente não aceita spec nem decisão por conta própria e não aprova PR. Ele só faz o merge quando a pessoa pede, e
  só depois disso atualiza o estado.
