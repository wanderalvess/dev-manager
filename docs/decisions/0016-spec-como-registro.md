# 0016 — Spec é registro e não espera aceite

- **Data:** 2026-12-23
- **Estado:** Aceita
- **Implementação:** feita (documentos ajustados neste PR)
- **Validação:** pendente (rever junto com a 0015)
- **Decisores:** mantenedor
- **Spec ou issue:** nenhuma. Substitui o item 2 da [0015](0015-processo-para-varias-pessoas.md)

## Problema

A 0015 pedia a spec aceita num PR próprio antes do código. Na prática o trabalho parava duas vezes, uma para o aceite e outra
para o merge, mesmo quando a pessoa que pediu a mudança era a mesma que aceitava. O valor da spec é saber depois o que foi
feito e por quê, e isso não depende da parada.

## Decisão

1. A partir do nível 2, a spec continua obrigatória e é escrita **antes** do código.
2. Ela vai **no mesmo PR** do código e não espera aceite.
3. O código só para se faltar uma resposta que mude o escopo.
4. Decisão (nível 3) não muda: continua num PR próprio, com aceite do mantenedor.

## Alternativas descartadas

| Alternativa | Por que não |
| :--- | :--- |
| Manter o aceite prévio | Atrasa quem já decidiu fazer |
| Deixar de escrever spec | Perde o registro do escopo, do que ficou de fora e do que falta validar |
| Tirar também o aceite da decisão | Ela trata do que é difícil de desfazer; ali a parada se paga |

## Consequências

- Discordância de escopo aparece no PR do código, quando mudar custa mais. Quem mexe no módulo de outra pessoa avisa no PR.
- O PR fica maior, com a spec e o código juntos.
- Rever se houver retrabalho por escopo errado que uma leitura da spec teria evitado.

## O que não foi validado

O efeito com várias pessoas no mesmo módulo: até aqui, quem pede e quem aceita foi quase sempre a mesma pessoa.
