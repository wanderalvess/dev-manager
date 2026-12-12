# Plano dos vídeos do Hub Manager

Dois vídeos: **apresentação** (vender a ideia) e **como usar** (tutorial prático).
Idioma: pt-BR. Gravação sugerida: OBS, 1920x1080, 30 fps, tema escuro do app, dados fictícios.

## Vídeo 1: Apresentação (2 a 3 min)

**Público:** gestores, outros devs e time de QA/suporte do WinThor.
**Mensagem:** "Um painel só para preparar ambiente, depurar, implantar e testar, e a IA (Lynn/MCP) usa as mesmas ferramentas."

| Tempo | Cena | Narração (resumo) | Tela |
|---|---|---|---|
| 0:00 | Problema | Subir ambiente WinThor/Karaf é manual: parar serviços, matar processos, abrir IDE, subir debug, caçar log. | Tela dividida com vários terminais e janelas |
| 0:20 | Solução | Hub Manager: Electron + React, tudo em um painel. | Logo e tela inicial |
| 0:35 | Ambiente 1 clique | Pipeline: parar serviços, liberar portas, abrir IDE, subir Karaf debug. | Aba Ambiente, monitor de portas |
| 1:00 | Banco e APM | Database Studio (Oracle/Postgres/MySQL), Statement Tracer com binds, traces. | Tracer capturando SQL com binds |
| 1:25 | Karaf e Git | Deploy de features Maven, diagnóstico OSGi, branch por tarefa no Azure. | Karaf Deploy, Git/Azure |
| 1:50 | Containers e WinThor local | Containers WTA/WSH/PDV (Docker/WSL), troca de versão. | Tela Containers |
| 2:15 | IA e MCP | Lynn no Hub e servidor MCP: Claude Code usa as mesmas automações. | Chat com a Lynn, `docs/MCP_TOOLS.md` |
| 2:40 | Evidências e QA | Evidências para Jira/Zephyr, plano de teste a partir da tarefa. | Tela Evidências |
| 2:55 | Fechamento | Onde baixar, onde pedir ajuda. | Slide final com link |

## Vídeo 2: Como usar (8 a 12 min, em capítulos)

Cada capítulo pode ser um vídeo curto separado (1 a 3 min) com marcadores no YouTube.

1. **Instalação e primeiro uso:** baixar o release, abrir, Configurações (pastas, IDE, Karaf), Ajuda.
2. **Pipeline de 1 clique:** configurar, rodar, ver o console OSGi e comandos `bundle:list`/`log:tail`.
3. **Navegação rápida:** Ctrl+K (Quick Launcher), Alt+0..9.
4. **Database Studio:** criar conexão, inspetor, snippets, histórico.
5. **Statement Tracer:** iniciar captura, abrir binds, "Copiar SQL" e "Usar no Editor".
6. **Backups de banco:** executar, agendar com cron, retenção, restaurar.
7. **Karaf Deploy:** features/repos Maven, snapshot/diff, memória JVM.
8. **Git e Azure DevOps:** sincronizar, diff, criar branch por tarefa.
9. **Rotinas (.EXE/.PC):** download, histórico, rollback.
10. **Logs e APM:** tail, analisador de exceções, waterfall de traces.
11. **Containers e ambiente WinThor:** subir WTA/WSH, trocar versão (ver `docs/MANUAL.md`).
12. **Evidências e QA:** gerar evidência, anexar no Jira, Zephyr.
13. **IA e MCP:** configurar `.mcp.json`, pedir uma ação ao Claude Code/Lynn.

Formato de cada capítulo: objetivo em 1 frase, demo ao vivo, dica/erro comum, resumo em 1 frase.

## Produção

- **Roteiro:** escrever narração por capítulo antes de gravar; ler em voz alta para medir tempo.
- **Dados:** perfil limpo do app, banco/containers de demonstração, sem senhas, tokens ou nomes de clientes visíveis (conferir Configurações, logs, Jira).
- **Gravação:** tela do app em 1080p, zoom (Ctrl+scroll) nas partes pequenas, cursor destacado, atalhos exibidos na tela.
- **Áudio:** microfone externo, narração gravada separada, trilha leve só na apresentação.
- **Edição:** cortar esperas (builds, downloads) com aceleração 4x e legenda "acelerado"; títulos por capítulo; legendas em pt-BR.
- **Ordem de trabalho:** 1) fechar roteiros, 2) preparar ambiente demo, 3) gravar capítulos 1 a 5 (mais estáveis), 4) gravar o restante, 5) gravar a apresentação por último, reaproveitando cenas.
- **Publicação:** YouTube não listado ou pasta interna; link no README e na tela Ajuda.

## Pendências a decidir

- Público principal (interno do time ou aberto)?
- Quem narra e se haverá voz/avatar da Lynn?
- Onde hospedar (YouTube, Drive, SharePoint)?
- Pode usar Canva (disponível aqui) para abertura, encerramento e miniaturas.
