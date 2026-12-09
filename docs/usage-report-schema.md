# Contrato do relatório de uso (schema v1)

Contrato entre o Hub Manager e o Portal Tech V&D (épico [#11](https://github.com/wanderalvess/dev-manager/issues/11), issue [#14](https://github.com/wanderalvess/dev-manager/issues/14)). Os dois caminhos de envio, a **API do Portal** e o **arquivo JSON**, levam exatamente o mesmo payload. O código de referência está em [`src/shared/usageReport.ts`](../src/shared/usageReport.ts) (`buildUsageReport` monta e `validateUsageReport` valida).

## Privacidade

Só contadores e durações. O relatório **nunca** leva SQL, caminhos, nomes de schema ou banco, prompts, respostas da IA, credenciais, nome ou e-mail. `module` e `action` seguem o padrão `^[a-z0-9][a-z0-9_-]{0,47}$` (uma chave fora disso é descartada, não "limpa"), e o validador rejeita qualquer campo que não esteja na lista abaixo. O Portal deve aplicar a mesma regra ao receber.

## Formato

```json
{
  "schemaVersion": 1,
  "installId": "123e4567-e89b-42d3-a456-426614174000",
  "role": "qa",
  "appVersion": "1.96.0",
  "periodStart": "2026-11-10",
  "periodEnd": "2026-12-09",
  "generatedAt": "2026-12-09T15:00:00.000Z",
  "days": [
    {
      "date": "2026-12-09",
      "savedMinutes": 42,
      "mcpCallsByRisk": { "read": 3, "write": 0, "destructive": 1 },
      "counters": [
        { "module": "environment", "action": "pipeline-one-click", "origin": "ui", "runs": 2, "ok": 2, "failed": 0, "totalMs": 4000 }
      ]
    }
  ]
}
```

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `schemaVersion` | número | Sempre `1` nesta versão. Mudança incompatível sobe o número. |
| `installId` | UUID | ID aleatório da instalação, criado no primeiro uso. Não identifica a pessoa. |
| `role` | `"dev"`, `"qa"` ou `"both"` | Papel escolhido (issue #15). **Ausente** enquanto a pessoa não escolheu. |
| `appVersion` | texto | Versão do Hub Manager. |
| `periodStart`, `periodEnd` | `AAAA-MM-DD` | Janela do relatório: os últimos 30 dias, contando hoje. |
| `generatedAt` | ISO 8601 | Quando o relatório foi gerado. |
| `days[]` | lista | Só os dias com uso dentro da janela, em ordem crescente. |
| `days[].date` | `AAAA-MM-DD` | Dia local da máquina. |
| `days[].counters[]` | lista | Uma linha por módulo, ação e origem (`ui`, `rest` ou `mcp`). Para tools MCP, `action` é o nome da tool. |
| `counters[].runs`, `ok`, `failed` | inteiro ≥ 0 | Execuções, sucessos e falhas. |
| `counters[].totalMs` | inteiro ≥ 0 | Soma das durações, em milissegundos. |
| `days[].savedMinutes` | inteiro ≥ 0 | Tempo economizado no dia (issue #13), em minutos. Nunca negativo. |
| `days[].mcpCallsByRisk` | objeto | Chamadas de tools MCP no dia por nível de risco: `read`, `write` e `destructive`. |

## Idempotência

Cada envio leva a janela inteira (30 dias). O Portal deve **substituir** o registro de cada par `installId` + `date` pelo mais recente: reenviar o mesmo dia não duplica nada, e é assim que a fila de reenvio funciona (o app só lembra que o último envio falhou).

## Caminho 1: API do Portal

```
POST {url}/api/v1/hub-usage
Content-Type: application/json
X-Api-Key: <chave>
```

- Corpo: o JSON acima. Resposta `2xx` = recebido; qualquer outra coisa conta como falha.
- O app envia **uma vez por dia e ao abrir**. Em falha, tenta de novo com espera crescente: 1 min, 5 min, 30 min, 2 h e depois a cada 6 h.
- A chave fica criptografada em repouso. Nunca vai no código: o repositório é público.
- Fica desligado até a URL e a chave serem configuradas, e nada é enviado com a contagem de uso desligada.

## Caminho 2: JSON compartilhado

- **Exportação manual** (Configurações → Uso & privacidade → Exportar JSON): `hub-usage-<installId>-<AAAA-MM-DD>.json`.
- **Pasta compartilhada (opcional)**, por exemplo `\\servidor\hub-metricas\`: o app grava e atualiza o próprio arquivo, `hub-usage-<installId>.json`, uma vez por dia, sem tocar nos de outras pessoas.
- O arquivo entra no Portal por upload na página de adoção (admin).

## Ver antes de enviar

Configurações → Uso & privacidade → **Ver o que será enviado** mostra o JSON exato. A tool MCP `usage_get_report` devolve o mesmo conteúdo, somente leitura.
