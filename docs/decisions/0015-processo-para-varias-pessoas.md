# 0015 — Spec antes do código e responsável por módulo

- **Data:** 2026-12-22
- **Estado:** Aceita; o item 2 foi substituído pela [0016](0016-spec-como-registro.md)
- **Implementação:** parcial (documentos, modelos e proteção da `main` prontos; responsáveis e ritmo de release pendentes)
- **Validação:** pendente (nenhuma mudança passou pelo fluxo ainda)
- **Decisores:** mantenedor

## Problema

O Hub foi feito por uma pessoa com assistentes de IA, e muitas pessoas vão passar a contribuir ao mesmo tempo. Situação
em 2026-12-22:

- Specs, planos e propostas estavam em quatro lugares, sem índice e com estados que não batiam com o código.
- O guia exigia PR e revisão, mas a `main` não tinha nenhuma proteção no GitHub.
- Não havia responsável por módulo nem regra de quem aceita o quê.
- Dos últimos 60 PRs mesclados, 54 alteraram o `CHANGELOG.md` e 33 o `helpData.tsx`.

## Decisão

1. Quatro níveis de mudança. Spec só a partir do nível 2, por gatilhos objetivos ([PROCESSO.md](../PROCESSO.md)).
2. Spec aceita num PR próprio, antes do código, com o número da issue no nome.
3. Issue para o andamento, spec para o escopo, decisão para o porquê. Planos soltos deixam de ser criados.
4. Cada módulo tem um responsável ([MODULOS.md](../MODULOS.md)); a base compartilhada fica com o mantenedor.
5. "Implementado" e "validado no sistema real" são registrados separadamente.

## Alternativas descartadas

| Alternativa | Por que não |
| :--- | :--- |
| Spec para toda mudança | Trava correção pequena, e as pessoas passam a contornar o processo |
| Só issues, sem spec no repositório | O assistente de IA lê o repositório, e a revisão do texto linha a linha se perde |
| Branch `develop` | Mais um lugar para divergir; a `main` já é publicável e a release sai por tag |
| Mover os documentos antigos para `docs/specs/` | Quebra links em código, decisões e histórico, sem ganho; foram indexados |

## Consequências

- Mudança grande demora mais para começar. Em troca, o desacordo aparece antes do código.
- Com módulos vagos, o mantenedor é o gargalo do aceite das specs. Distribuir responsáveis é o que destrava.
- Rever em três meses: se as specs estiverem sendo escritas depois do código, os gatilhos estão errados.

## Proteção da `main`

Ativa desde 2026-12-22 (regra "Proteger main" no GitHub): PR obrigatório e check `verify` verde, sem
force-push nem exclusão. Não exige aprovação: com o CI verde, quem tem o papel *Write* mescla o próprio PR. O mantenedor
preferiu não deixar PR parado à espera de revisor, sabendo que pode entrar código que ninguém mais leu. Push direto é
bloqueado até para administradores, que só podem ignorar o check dentro de um PR.

## Pendente do mantenedor

1. **Nomear responsáveis**, começando por Rotinas, Ambiente WinThor e Evidências, os mais movimentados.
2. **Escolher um ritmo de release** (por exemplo, duas por semana). Hoje sai uma versão por funcionalidade, com vários
   PRs disputando número de versão no mesmo dia.
3. **Reavaliar a revisão obrigatória** se entrarem erros que uma segunda leitura teria pego.

## Melhorias candidatas

Fora desta decisão. Cada uma vira issue se for aceita.

| Prioridade | Melhoria | Ganho |
| :--- | :--- | :--- |
| 1 | CHANGELOG em fragmentos: um arquivo por PR, reunidos na release | Acaba com o conflito mais frequente. **Feito** ([spec](../specs/251-changelog-em-fragmentos.md)) |
| 2 | Versão lida do `package.json` na Ajuda e no MCP, sem número fixo no código | Tira 5 edições manuais de cada release. **Feito** |
| 3 | `check:file-size` falhar para arquivo novo acima de 300 linhas | A regra hoje só avisa |
| 4 | Decompor `src/mcp/index.ts` por assunto | Terceiro arquivo mais disputado |

A melhoria 3 foi descartada pelo mantenedor em 2026-12-22: as 300 linhas são recomendação, não bloqueio.
