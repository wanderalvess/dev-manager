# Plano: diagnosticar a queda de um WTA do INFR-Docker sem depender de investigação manual

Status: fases 1 a 3 implementadas (commits `70700f25` e `ccefef7c`; caixas abaixo não foram marcadas na época). A fase 4 é do INFR-Docker. Decisões usadas: D1 só comando para copiar.

## 1. Contexto: o que aconteceu em 2026-12-08

Um WTA em Docker parecia "travado na subida". A investigação manual levou várias rodadas de comandos pedidos ao usuário.
O que se descobriu, em ordem:

| # | Achado | Como foi visto |
|---|--------|----------------|
| 1 | O container **não estava travado: caía** (`Exited (1)`, ~90 s depois do start). | `docker inspect` (`ExitCode`, `FinishedAt`). |
| 2 | O PID 1 do entrypoint é `exec tail -F data/log/*.log`. Com `rootLogger.level = TRACE`, o Karaf rotaciona o log de 32 MB várias vezes por segundo (~800 mil linhas em ~30 s). O `tail` falha com `Bad file descriptor` / `cannot seek`, sai com 1 e leva o container. | Linhas `tail:` no `docker logs`, filtrando `DEBUG`/`TRACE`. |
| 3 | Corrigido trocando `log4j2.rootLogger.level` para `INFO` em `etc/org.ops4j.pax.logging.cfg`. | `docker cp` + `sed` com o container parado. |
| 4 | Hipótese descartada: lock de linha em `PCPARAMFILIAL` bloqueando a atualização da rotina 132 (`v$session` sem `blocking_session`, `v$locked_object` vazio). | Consulta somente leitura no Oracle. |
| 5 | Um erro de pool de conexões e bundles em `Failure` eram de **outra instância**: o console aberto em `localhost:8101` pertencia a outro ambiente (a porta do host é publicada por outro container). | `docker ps -a` mostrou quem publica 8101. |
| 6 | Um `Exited (137)` do Oracle era `docker stop` (SIGTERM no log), não falta de memória (`OOMKilled=false`). | Fim do log do Oracle. |
| 7 | Um WTA tinha `DB_USER`/`DB_PASSWORD` vazios no ambiente; o entrypoint sai com 1 em `validate_env`. | `docker inspect` das variáveis (senha mascarada). |
| 8 | O início do log se perdeu: `json-file` com `max-size 50m` e `max-file 5`. | `docker inspect` (`HostConfig.LogConfig`). |

Efeito: o `docker logs --tail 30` do Hub só mostraria ruído de JSP em TRACE, e o Hub não lê `ExitCode`, `OOMKilled` nem
`FinishedAt`. Tudo isto teria sido uma tela só.

## 2. Restrições do projeto que valem aqui

- Lógica pura em `src/shared/infr*.ts` com `.test.ts` ao lado; serviços em `src/main/services/infr/` (AGENTS.md, seção
  "Ambientes WinThor").
- Comando destrutivo aparece só para copiar; o Hub nunca o executa. Ligar/reiniciar container já é feito por botão
  (`InfrEnvCheckService.fixContainer`), alterar arquivo dentro do container não.
- Senhas, tokens e `usuário:senha@` nunca saem: tudo passa por `maskDiagnostic`/`maskEnvText` (`infrDiagnostic.ts`).
- Sem caminhos de usuário chumbados; rótulos de UI genéricos.
- Cada capacidade de service nova precisa existir nos três entry points (Electron, servidor, MCP) e, se for ferramenta
  MCP, entrar em `docs/MCP_TOOLS.md`. Verificar se o check do INFR já é exposto nos três antes de começar.
- Os caminhos do WTA (`/opt/pcsist/produtos/winthor`, `etc/org.ops4j.pax.logging.cfg`, `bin/client`) vêm do
  `entrypoint.sh` do INFR-Docker lido em 2026-12-08. São suposição documentada, como as do ADR 0004.

## 3. O que já existe e será estendido (não duplicar)

| Módulo | O que já faz | O que falta |
|--------|--------------|-------------|
| `infrEnvCheck.ts` / `InfrEnvCheckService` | Estado, health, reinícios, `StartedAt`, imagem, portas, `docker logs --tail 30`, bundles travados. | `ExitCode`, `OOMKilled`, `FinishedAt`, `State.Error`; log sem ruído; linhas do entrypoint. |
| `infrPostCheck.ts` | Itens "ok/warn/fail/wait" com botão de correção. | Itens "por que caiu" e "nível de log". |
| `infrDiagnostic.ts` | Relatório de suporte mascarado. | Mesmos dados novos no relatório. |
| `infrAiKnownFailures.ts` | 13 falhas conhecidas usadas no prompt da IA. | Entradas novas e refino do item 11. |
| `infrEnvStart.ts` | Sobe Oracle, espera saudável, sobe WTA, espera API. | Captura de log da subida e pré-checagem do ambiente. |
| `infrCheckCommands` | Comandos de verificação copiáveis. | Comandos do Karaf do ambiente certo e de leitura do Oracle. |

## 4. Fase 1: dados de parada e catálogo (baixo risco, sem tela nova)

- [ ] **1.1 Causa da parada.** Ampliar o `format` do `docker inspect` em `InfrEnvCheckService.check` com
  `ExitCode`, `OOMKilled`, `FinishedAt` e `State.Error` (este por último, pode conter `|`). Novos campos opcionais em
  `InfrContainerCheck` e leitura em `parseEnvCheckOutput`.
- [ ] **1.2 Log útil com TRACE.** Trocar `--tail 30` por `--tail 2000 | grep -vE '\| (DEBUG|TRACE) +\|' | tail -n 30`
  (com `cut -c1-300`). Seção nova `@@entry` com as linhas do entrypoint (`\[(OK|WARN|ERRO|AGUARDANDO)\]`) e as linhas
  `tail:`.
- [ ] **1.3 Catálogo.** Acrescentar, cada uma com sintoma, causa, o que fazer e `pattern`:
  - 14 "WTA cai sozinho com o log em TRACE": `tail: .* (Bad file descriptor|cannot seek)`,
    `has been replaced;\s+following new file`, `Recursive call to appender PaxOsgi`.
  - 15 "Pool de conexões não criado": `Falha ao criar Pool de Conex`, `Could not determine driver to use`, `ORA-\d{5}`.
    Dizer que bundles em `Failure` em cascata (autenticação primeiro) costumam ser consequência.
  - 16 "Variável obrigatória não definida": `Variável obrigatória '.*' não definida` (recriar com o `wta.env`).
  - Refinar o 11: 137 só é memória com `OOMKilled=true`; com `SIGTERM received` / `Stopping container` no log foi
    `docker stop`.
- [ ] **1.4 Testes.** `infrEnvCheck.test.ts` (campos novos, campo `Error` com `|`, ausência dos campos) e
  `infrAiKnownFailures.test.ts` (um caso por padrão, com as linhas do anexo A, sem host nem usuário reais).

Pronto quando: o relatório do check mostra código de saída, `OOMKilled` e `FinishedAt` do container parado e o fim do
log sem DEBUG/TRACE; o prompt da IA cita as falhas 14 a 16.

## 5. Fase 2: verificação proativa e "por que caiu?"

- [ ] **2.1 Nível de log como risco.** Ler `etc/org.ops4j.pax.logging.cfg` com
  `docker cp <container>:<caminho> - | tar -xO` (funciona com o container parado) e extrair
  `log4j2.rootLogger.level`. Em `postChecks`, `warn` para `TRACE`/`DEBUG`, com a explicação do item 14.
- [ ] **2.2 Correção do nível de log.** Mostrar os comandos para copiar (backup, `sed`, `docker cp` de volta, `chown`
  opcional), sem o Hub executar. Ver decisão D1.
- [ ] **2.3 "Por que caiu?"** Função pura em `infrPostCheck.ts` (ou módulo novo `infrExitCause.ts`) que combina estado,
  linhas do entrypoint, erros `tail:`, nível de log e o estado do Oracle do mesmo ambiente. Tabela de decisão:

  | Sinais | Veredito | Próximo passo |
  |--------|----------|---------------|
  | 137 + `OOMKilled=true` | Memória do WSL | Item 11 do catálogo. |
  | 137 sem OOM + SIGTERM no log | Parada manual (`docker stop`) | `docker start`. |
  | 1 + `[ERRO] Variável obrigatória` | Ambiente incompleto | Recriar com o `wta.env` correto. |
  | 1 + `tail:` com erro + nível TRACE/DEBUG | Rotação do log derruba o container | Item 2.2. |
  | 255 e Oracle do mesmo ambiente parou perto do mesmo `FinishedAt` | Reinício do Docker/WSL | `docker start`, oracle primeiro. |
  | Outro | Causa não identificada | Mostrar o que foi lido e oferecer o relatório de suporte. |
- [ ] **2.4 Relatório de suporte.** `diagnosticProbeScript` passa a incluir os dados da 1.1, 1.2 e 2.1, sempre pela
  máscara existente. Variáveis do container entram só pelo `maskEnvText`.
- [ ] **2.5 Karaf do ambiente certo.** Novos comandos em `infrCheckCommands`:
  - `karaf-client`: `docker exec -it wta-<nome> <WTA_HOME>/bin/client` (não depende da porta do host).
  - `oracle-locks`: sessões e objetos bloqueados do Oracle do ambiente (somente leitura, copiável).
  Mostrar as portas publicadas por ambiente no check (o dado já é lido) com um aviso quando a porta SSH do Karaf do
  host pertence a outro ambiente.
- [ ] **2.6 Testes.** Uma linha de tabela por caso na função pura; fixtures do anexo A.

Pronto quando: ao abrir o check de um ambiente parado, a tela diz a causa provável e o próximo passo para os casos
da tabela, sem pedir comando ao usuário.

## 6. Fase 3: captura da subida e pré-checagem

- [ ] **3.1 Captura do log da subida.** Quando o Hub sobe um ambiente (`InfrStartEnvService`), abrir
  `docker logs -f --timestamps` em segundo plano e gravar em arquivo na pasta de dados do app, reconectando com
  `--since` enquanto o plano de subida estiver ativo (o `-f` termina quando o container para). Encerrar em pronto,
  falha ou tempo esgotado. Limites: tamanho e retenção; por padrão gravar sem DEBUG/TRACE e guardar só a contagem
  das linhas filtradas (um WTA em TRACE passa de 100 MB em minutos). Expor "abrir pasta" e "copiar caminho". O arquivo
  exportado passa por `maskDiagnostic`. Ver decisão D2.
- [ ] **3.2 Pré-checagem do ambiente existente.** Antes de ligar o WTA: variáveis `DB_*` definidas (mostrar só
  "definida/vazia", nunca o valor), `DB_HOST` resolve na rede do container do Oracle do ambiente, o serviço/SID existe
  no listener, o Oracle está saudável. Reaproveitar `infrEnvStart.ts` e o padrão de `infrPreflight.ts` (que hoje serve
  só à criação de versão nova).
- [ ] **3.3 Testes.** Funções puras de decisão com `vi.fn()` para os dublês; um caso por falha da pré-checagem.

## 7. Fase 4: fora deste repositório (INFR-Docker)

O Hub só detecta e orienta. As correções de raiz são de quem mantém o INFR-Docker:

- Imagem com `rootLogger.level = INFO` por padrão (e rotação maior ou por tempo).
- `entrypoint.sh`: o processo principal não pode ser um `exec tail -F` sem proteção; uma falha do `tail` não deveria
  derrubar o container nem o Karaf.
- `update_db_params`: hoje roda a cada boot, com erros escondidos por `2>/dev/null`, e sobrescreve parâmetros da
  tabela de parâmetros por filial. Registrar os erros e avaliar se deve rodar só na primeira execução.
- `HEALTHCHECK` do WTA (porta e rota de login), para o Docker mostrar o estado real.
- `max-size`/`max-file` do `json-file` maiores, ou envio do log para arquivo persistente.

## 8. Decisões em aberto

- **D1** Correção do nível de log: só comando para copiar (recomendado, alinhado à regra do projeto) ou botão que o Hub
  executa com confirmação?
- **D2** Captura de log: pasta de dados do app ou campo em Configurações? Retenção e tamanho máximo? Gravar DEBUG/TRACE
  só sob opção?
- **D3** Confirmar com o dono do INFR-Docker os caminhos assumidos (seção 2) e se mudam entre versões do WTA.
- **D4** Expor a causa da parada também pelo servidor e pelo MCP (e entrar em `docs/MCP_TOOLS.md`)?

## 9. Riscos

- `execWsl` tem `maxBuffer` de 8 MB e o check, timeout de 60 s: manter a saída filtrada e curta.
- `docker cp ... -` depende do `tar` da distro; tratar ausência como "não foi possível ler", sem falhar o check inteiro.
- Os padrões de log vêm de uma versão do WTA/INFR-Docker; manter os testes com trechos reais evita regressão silenciosa.
- O catálogo só ajuda se for conferido: cada entrada nova exige o trecho do log que a motivou.

## 10. Como validar

- `npm test` e o que o CI roda (lint → typecheck → test → ...), em cada fase.
- Fase 1 e 2: testes com as fixtures do anexo A; conferir o relatório num ambiente parado.
- Fase 3: subir um ambiente de teste e confirmar que o arquivo de captura tem o início da subida.
- Ao implementar: acrescentar um adendo ao `docs/decisions/0004-ambientes-winthor-infr-docker.md` (o que o Hub passa a
  ler, por que a correção do log é comando copiável) e registrar o que ainda não foi validado.

## Anexo A: trechos reais para fixtures (sem host, usuário nem senha)

```
tail: '/opt/pcsist/produtos/winthor/data/log/2026-12-08_winthor.3.log' has been replaced;  following new file
tail: /opt/pcsist/produtos/winthor/data/log/2026-12-08_winthor.3.log: cannot seek to offset 0: Bad file descriptor
2026-12-08 14:30:49,252 EclipseGeminiBlueprintExtenderThread-1 ERROR Recursive call to appender PaxOsgi
java.lang.RuntimeException: Falha ao criar Pool de Conexões para o tenant 'OracleDatabase [hostname=<host>, port=1521, dbusername=<usuario>, schema=<schema>, extraParams={loja=<loja>, empresa=<empresa>}]'
org.osgi.service.cm.ConfigurationException: null : Could not determine driver to use. Specify either osgi.jdbc.driver.class or osgi.jdbc.driver.name
Stopping container.
SIGTERM received, shutting down database!
[ERRO] Variável obrigatória 'DB_USER' não definida no wta.env.
log4j2.rootLogger.level = TRACE
```
