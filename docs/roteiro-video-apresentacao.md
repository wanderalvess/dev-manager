# Roteiro de narração: vídeo de apresentação do Hub Manager

Duração alvo: ~3 min (cerca de 400 palavras, ritmo calmo). Narração em pt-BR. Detalhes de cenas e tempos em `plano-videos.md`.

## 0:00 – O problema (20 s)
**Tela:** vários terminais, IDE, gerenciador de serviços e logs abertos ao mesmo tempo.

> Todo dia começa igual. Parar serviços, matar processo que travou a porta, abrir a IDE, subir o Karaf em debug, procurar o erro no log. São dezenas de passos manuais, e basta esquecer um para perder a manhã.

## 0:20 – A solução (15 s)
**Tela:** logo e tela inicial do Hub Manager.

> Este é o Hub Manager: um painel desktop que reúne e automatiza essas tarefas para quem desenvolve e testa no ecossistema WinThor.

## 0:35 – Ambiente em um clique (25 s)
**Tela:** menu Infraestrutura & Ambiente, tela Ambiente Dev (Alt+1), botão do pipeline, scanner de portas.

> Com um clique, ele para os serviços, libera as portas, abre a sua IDE e sobe o servidor em modo debug. O monitor mostra em tempo real quais portas estão em uso e por qual processo, e o console OSGi fica ali mesmo, no painel.

## 1:00 – Banco e APM (25 s)
**Tela:** Banco de Dados (Alt+2) com Statement Tracer e binds; APM & Traces (Alt+0), waterfall.

> No Database Studio você consulta Oracle, Postgres e MySQL. O Statement Tracer captura o SQL que o sistema executa, com os parâmetros reais, e entrega a consulta pronta para rodar, sem ligar trace no log. E o APM mostra onde cada requisição gastou tempo.

## 1:25 – Karaf e Git (25 s)
**Tela:** Karaf & OSGi, Deploy & Esteiras (Alt+4), Git & Azure DevOps (Alt+5).

> Faça o deploy de features Maven no Karaf, compare snapshots e diagnostique problemas de OSGi. No Git e Azure DevOps, sincronize repositórios, veja diferenças e crie a branch de cada tarefa.

## 1:50 – Containers e WinThor local (25 s)
**Tela:** menu Infraestrutura, telas Containers e Ambiente WinThor.

> Precisa de um WTA, WSH ou PDV para testar? Os containers e o ambiente WinThor local sobem pelo próprio Hub, e a troca de versão deixa de ser um procedimento de uma tarde.

## 2:15 – IA e MCP (25 s)
**Tela:** Assistente IA; `.mcp.json` com um assistente externo chamando as ferramentas.

> O Assistente IA responde com base na documentação dos seus projetos, e pode usar o motor da Lynn, a plataforma de IA da TOTVS. O servidor MCP embutido permite que assistentes como o Claude Code usem as mesmas automações do Hub.

## 2:40 – Evidências e QA (15 s)
**Tela:** menu Qualidade & Homologação: Evidências e Jira & Zephyr.

> Para o teste, o Hub gera as evidências e anexa ao Jira e ao Zephyr, a partir da própria tarefa.

## 2:55 – Fechamento (10 s)
**Tela:** slide final com o link de download e da Ajuda.

> Hub Manager: menos tempo preparando o ambiente, mais tempo resolvendo o problema. Baixe a versão mais recente e comece pela central de ajuda.

---

## Notas de gravação
- Cada bloco foi escrito para caber no tempo indicado; leia em voz alta e ajuste cortando adjetivos, não informação.
- Nomes de telas conferidos com o menu do app (`headerNavConfig.ts`); falta só conferir botões ao gravar. Não abri o app rodando.
- A Lynn (ADR 0007): parte 1 (motor do Assistente IA) em andamento, ainda sem teste com chave real; o MCP do Hub no servidor está pendente. Só grave a cena da Lynn depois de validar a conexão, senão mostre apenas o Assistente IA e o MCP local (`.mcp.json`).
- O README cita um "Quick Launcher (Ctrl+K)", mas não confirmei no código; fica fora da narração.
