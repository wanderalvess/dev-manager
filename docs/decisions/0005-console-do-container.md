# 0005 — Console do container no Hub

- **Data:** 2026-12-09
- **Plano:** `docs/plano-tela-containers.md`, fase C

## Problema

O terminal do container abria numa janela externa (`wt.exe` + `docker exec -it`). Para os comandos do dia a dia
(listar bundles, ver nível de log, sessões do Oracle) era mais rápido ter um console dentro do Hub, com sugestões.
Mas executar texto do usuário dentro de um container é perigoso, e o servidor HTTP/MCP do Hub não tem login.

## Decisões

1. **Console sem TTY.** Cada comando roda como `docker exec <id> <shell> -lc "<comando>"` (`dockerExec.ts`). Não
   serve para programas interativos (vim, `sqlplus` sem `-s`); para eles continua o botão "Abrir no Windows Terminal".
   O terminal interativo de verdade (xterm.js + node-pty) fica para um spike (C5).
2. **Texto livre só no Electron.** O canal `docker:exec` aceita comando livre porque só o próprio app chama o IPC.
3. **Servidor HTTP e MCP só rodam leitura do catálogo, por id.** `POST /api/docker/containers/:id/exec` e a tool
   `docker_run_read_command` recebem o id da sugestão, nunca o texto (`resolveReadOnlyExec`). No navegador o campo
   de comando fica desabilitado.
4. **Risco por item do catálogo** (`shared/containerCommandSuggestions.ts`): leitura roda com um clique; "altera o
   container" pede `requestConfirm`; destrutivo nunca roda pelo Hub, só aparece para copiar.
5. **Limites.** Id validado por `isValidContainerId`, shell só `bash|sh|zsh`, comando até 4.000 caracteres, saída
   até 2 MB e 60 s, cancelável. Processos de `exec` e `logs -f` são encerrados ao sair do app.
6. **Segredos.** Saída copiada passa por `maskDiagnostic`; itens marcados `maskOutput` (ex.: `env`) só mostram a
   saída já mascarada.

## Suposições

- O WTA do INFR-Docker fica em `/opt/pcsist/produtos/winthor` (`WTA_HOME`, conferido em `linux-winthor/common/entrypoint.sh`).
- O WSH fica em `/opt/winthor-integracao-core` (`WSH_HOME`, `wsh-winthor/Dockerfile`); o catálogo dele vem do `entrypoint.sh` (processos java e socat, variáveis do WTA, arquivos gerados no boot, manifesto do jar e `dbConfig.properties` com a senha mascarada).
- A imagem do WSH é `eclipse-temurin:8-jre-jammy` com `unzip` e `socat`; não tem garantia de `ps`, por isso o catálogo lê `/proc`.
- O Oracle (`oracle-winthor/11.2.0.2-xe`) termina a imagem como `root`, e `sqlplus / as sysdba` só funciona como `oracle`: os comandos do catálogo usam `su -p oracle -c "$ORACLE_HOME/bin/..."`, como o `01_env_check.sh` do INFR-Docker. Como o Hub também usa uma imagem Oracle Free que já entra como `oracle` e não tem `su`, o catálogo roda direto quando o usuário já é `oracle` e usa `su -p oracle` só quando é root.
- **WSL:** `wsl -d <distro> -- docker exec ...` passa os argumentos por um shell do WSL, que expande `$VAR`, `$(...)` e crases no host (testado em 2026-12-09: `$(id -un)` voltava o usuário do WSL e `v$session` virava `v`). O console usa `wsl --exec`, que não passa por esse shell (`withoutHostShell`).
- Testado em 2026-12-09 num container Oracle Free real via WSL (exec, cancelamento, `docker logs -f` e máscara do `env`); a interface do Electron e o WTA não foram exercitados.
