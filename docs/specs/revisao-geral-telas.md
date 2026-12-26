# Revisão geral das telas do Hub

- **Estado:** Entregue, exceto Banco de Dados e Evidências; falta validar com sistemas reais
- **Módulos:** todos
- **Decisões relacionadas:** nenhuma nova; as escolhas estão em "O que mudou de lugar ou de regra"

## Problema

As telas cresceram em épocas diferentes. A mesma opção era editada em dois lugares, alguns controles não faziam nada, cada
tela tinha um cabeçalho próprio e falhas apareciam como lista vazia. A abertura e a tela de início foram refeitas e o
interior ficou para trás.

## Regras que valem daqui em diante

- **Cada ajuste é editado em um lugar só.** O que a pessoa mexe durante o uso fica na própria tela e vale na hora. O que
  descreve a máquina ou a conta fica em Configurações e vale ao salvar. Quem não é dono mostra o valor e leva até lá.
- **Um nome por tela**, em `utils/appPages.ts`: menu, aba, busca, título e Ajuda leem dali.
- **Um cabeçalho** (`PageHeader`), com o tour e as ações no mesmo lugar.
- **Falha nunca vira lista vazia** (`LoadState`), e ação que apaga ou para algo pede confirmação.

## O que mudou de lugar ou de regra

### Configurações

- Salvar grava só o que a pessoa mudou, sobre o que está no disco. Antes a tela regravava tudo e desfazia o que outras
  telas tinham salvo; as camadas da Integração podiam sumir nesse caminho.
- Importar configurações pede confirmação. A importação continua sem restaurar todas as chaves da exportação completa
  (ferramentas de backup, distro do Karaf, perfis de ambiente, fontes de log e módulos desligados). Já era assim.
- Só se editam na tela dona: conexões de banco, sugestão depois do print, telemetria do APM no Karaf e fontes de log. A
  seção Logs deixou de existir.
- As fontes de Qualidade e os interruptores da preparação do debug saíram porque nada no código os lia. Os valores
  continuam no `config.json`.
- Portas vigiadas ficam em "Ambiente de debug", o download de rotinas do Azure em "WinThor & CCW" e o relatório de erros
  da integração em Rastreio de Integração, no Monitor do WSH.
- Lista de portas vazia é respeitada, sem voltar ao padrão.
- A versão padrão do CCW é uma só, 37.00. Quem tem "30" gravado precisa trocar à mão, porque não dá para saber se foi escolha.
- O portal WTA tem um endereço só (`src/shared/webPortal.ts`): com a porta padrão ou sem porta, segue o endereço do WTA. Uma porta
  própria é mantida com aviso, até a pessoa ativar outro ambiente do WinThor.

### Navegação

- Os nomes das telas ficaram mais curtos e iguais em menu, aba, busca e título. "Validação de Cenários" virou "Cenários" e o
  grupo "Banco de Dados & Backups" virou "Dados".
- O menu Qualidade segue a ordem do trabalho. O indicador "Online", que era fixo no código, saiu.
- Alt+N e Ctrl+K não agem com um diálogo aberto.

### Telas

- Karaf: saíram a aba Bundles dos diagnósticos e o botão Serviços (801) do gerenciador de bundles, repetidos de outras telas.
- Rotina 801: o endereço próprio virou exceção; o normal é usar o das Configurações.
- Parar um único container não pergunta; em lote, grupo ou compose, pergunta.
- Test Runners começa vazio, sem exemplos que pareciam testes de verdade.
- Os tokens que a aba de payload guardava no navegador são apagados.

### MCP e REST

- `test_runner_list` não devolve mais exemplos quando nada foi salvo.
- Salvar requisição em coleção inexistente, `collections.json` ilegível, status do compose e APM no modo web devolvem erro em
  vez de sucesso ou lista vazia.
- Parar um perfil devolve `success: false` quando alguma etapa não para.
- A configuração sem segredos ganhou `hasApiKey`.

### Testes

- A suíte roda numa pasta de dados temporária (`src/testDataDir.ts`). Antes, os testes do Deploy gravavam execuções falsas
  no histórico do `config.json` real de quem rodava a suíte.

## O que ficou de fora

- **Banco de Dados (T142 a T145) e Evidências:** os arquivos estavam em uso por outras entregas. Também faltam ali o
  cabeçalho padrão e a cópia pelo utilitário único.
- **Docker:** se `docker ps` falha, o serviço ainda devolve lista vazia.
- **Git no modo navegador:** uma falha ainda aparece como "nada pendente".
- **Sistemas reais:** Karaf, RDP, Zephyr e as ações destrutivas do Docker não foram exercitados de verdade.

## Lista de achados

### Configurações

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T001 | Configurações: barra Salvar | Salvar em Configurações desfaz o que outras telas gravaram | alta | Corrigido na validação |
| T002 | Preparação do debug | As opções da preparação não mudam nada | alta | Corrigido |
| T003 | Várias seções | A mesma opção é editada em Configurações e na tela dona, com regras de salvar diferentes | alta | Corrigido |
| T004 | Qualidade & QA | Fontes de Qualidade pedem token e não alimentam nada | alta | Corrigido |
| T005 | WinThor & CCW | Versão padrão do WinThor vira 30 sem ninguém escolher | alta | Corrigido |
| T006 | WinThor & CCW | Não dá para digitar vírgula nas extensões | média | Corrigido na validação |
| T007 | WinThor & CCW | Campos voltam ao padrão enquanto a pessoa apaga | média | Corrigido |
| T008 | Configurações: barra Salvar | Descartar não desfaz tudo na tela | média | Corrigido na validação |
| T009 | Caminhos & IDE | Preset grava na hora, mas a barra diz que falta salvar | média | Corrigido |
| T010 | Configurações: abertura | Falha ao carregar mostra valores padrão como se fossem os seus | média | Corrigido |
| T011 | Portas & acesso remoto / Preparação do debug | Lista esvaziada volta cheia | média | Corrigido |
| T012 | Preparação do debug | Adicionar cria um serviço ou processo falso já ligado | média | Corrigido |
| T013 | Karaf / Visão geral | Karaf em container ainda cobra pasta no Windows | média | Corrigido |
| T014 | Visão geral | Importar substitui e grava sem perguntar | média | Corrigido |
| T015 | IA & LLM | Excluir motor ou servidor MCP não pede confirmação | média | Corrigido na validação |
| T016 | IA & LLM | Avisos e nomes do formulário de motor enganam | média | Corrigido na validação |
| T017 | Uso & privacidade | A seção se contradiz sobre salvar e sobre o que sai da máquina | alta | Corrigido na validação |
| T018 | Portas & acesso remoto / WinThor & CCW | Endereço do portal WTA em dois campos que podem divergir | média | Corrigido na validação |
| T019 | Integração ponta a ponta | Conexão do PDV aparece duas vezes e há um painel de erros no meio dos ajustes | média | Corrigido |
| T020 | Git & Azure DevOps | Seção de Git carrega os ajustes de download de rotinas | média | Corrigido |
| T021 | Várias seções e Ajuda | Textos mandam para seções que não existem mais | média | Repetido de outro item |
| T022 | Menu de seções | Quinze seções com fronteiras confusas | média | Corrigido na validação |
| T023 | Várias seções | Dois desenhos de cartão e campo convivem | média | Corrigido na validação |
| T024 | Karaf / Logs | Caixas explicativas repetem o que a tela já diz | baixa | Corrigido |
| T025 | Banco & Backup | Sete campos copiados, um executável sem campo e resumo parcial | baixa | Corrigido |

### Ambiente Dev, Containers, Ambiente WinThor e Karaf

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T026 | Containers > Snapshots WSL | Desregistrar distro apaga o disco virtual inteiro com um clique | alta | Corrigido na validação |
| T027 | Containers > Docker Compose | Down com -v apaga volumes sem confirmação e a opção pode estar escondida | alta | Corrigido |
| T028 | Containers (cabeçalho) e Ambiente WinThor | Escolher um grupo no select já inicia os containers; desligar distro não confirma | alta | Corrigido na validação |
| T029 | Editor de perfil > etapa Karaf | Porta de debug da etapa Karaf é descartada ao salvar | alta | Corrigido |
| T030 | Karaf > Gerenciador de bundles | Erro de ação em lote ou recompilação some imediatamente | alta | Corrigido |
| T031 | Karaf > Features > Catálogo | Desinstalar feature pelo Catálogo não pede confirmação e não atualiza os bundles | alta | Corrigido |
| T032 | Karaf > Gerenciador de bundles | Espera de inicialização pode nunca terminar e Parar não encerra o Karaf embutido | alta | Corrigido |
| T033 | Ambiente Dev > trilha e cartões de etapa | Estado das etapas aparece errado | média | Corrigido na validação |
| T034 | Ambiente Dev > ações da etapa | Subir, Parar e Reiniciar aparecem em etapas em que não fazem sentido | média | Corrigido |
| T035 | Ambiente Dev | Falhas ao salvar perfil, iniciar e parar são engolidas | média | Corrigido na validação |
| T036 | Ambiente Dev > etapa de serviço | Serviço fora da lista monitorada parece sempre parado | média | Corrigido |
| T037 | Karaf > Log | Digitar a quantidade de linhas dispara um comando por tecla | média | Corrigido |
| T038 | Karaf > Instalar/atualizar bundle | Opção de iniciar após instalar não vale na atualização e a checagem falha calada | média | Corrigido |
| T039 | Karaf > Gerenciador de bundles | Ação em lote atinge bundles escondidos pelo filtro | média | Corrigido |
| T040 | Containers > Grupos | Parar grupo ignora a distro e a ordem inversa | média | Corrigido |
| T041 | Containers > Docker Compose | Sem arquivo há cinco botões mortos, e erro no Status some | média | Corrigido na validação |
| T042 | Containers | Três botões para criar grupo e dois nomes para a mesma coisa | média | Corrigido na validação |
| T043 | Containers > Lista e filtros | Dois selects Ambiente lado a lado e vazio com orientação errada | média | Corrigido na validação |
| T044 | Ambiente Dev | Mesma ação em vários lugares e Parar tudo escondido | média | Corrigido |
| T045 | Ambiente Dev | Etapas com três nomes, contagens diferentes e tipos em jargão | média | Corrigido |
| T046 | Karaf & OSGi | Ferramentas repetidas e iniciar Karaf com vários nomes | média | Corrigido na validação |
| T047 | Karaf > Features | Abas Instaladas e Catálogo se sobrepõem e mostram contagem zero falsa | baixa | Corrigido |
| T048 | Ambiente Dev, Karaf, Containers, Ambiente WinThor | Cabeçalhos próprios, margens desencontradas e tour diferente em cada tela | média | Corrigido na validação |
| T049 | Ambiente Dev > Diagnóstico | Matar processo e parar todos os serviços sem confirmação; painel vazio sem orientação | média | Corrigido |
| T050 | Editor de perfil, Compose, Gerenciador de bundles | Campos e botões sem nome acessível | baixa | Corrigido na validação |
| T051 | Ambiente Dev e Karaf > Memória da JVM | Estado e consultas que ninguém usa | baixa | Corrigido |

### Deploy, Git, Rotinas e Servidores

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T052 | Deploy: Cadeia multi-módulos | 'Executar Cadeia Completa' executa o perfil que estava ativo antes, não a cadeia criada | alta | Corrigido |
| T053 | Deploy: Cadeia multi-módulos | A etapa de Karaf da cadeia sai com versão fixa 1.0.0-SNAPSHOT | alta | Corrigido |
| T054 | Serviços (801) | Endereço do WTA ainda não salvo já é o destino da instalação | alta | Corrigido na validação |
| T055 | CCW / Configurações > CCW | Versão padrão do WinThor vira '30' quando nunca foi configurada | alta | Corrigido |
| T056 | Git: alterações pendentes | Trocar de repositório rápido pode mostrar os arquivos do repositório anterior | média | Corrigido |
| T057 | Git: alterações pendentes e Commit | Falha do git aparece como 'árvore de trabalho limpa' | média | Corrigido |
| T058 | Git: Branch por tarefa | Busca de tarefas sem resultado ou com falha não diz nada | média | Corrigido na validação |
| T059 | Git: Pull Request | Branch de destino das Configurações é ignorada ou sobrescreve a escolha da pessoa | média | Corrigido |
| T060 | Git: cabeçalho | 'Sincronizar todos' não sincroniza com o remoto | média | Corrigido |
| T061 | Git: Commit | Mensagem digitada para um repositório reaparece em outro | baixa | Corrigido na validação |
| T062 | Serviços (801) | 'Testar conexão' mexe nas contagens da lista | média | Corrigido |
| T063 | 801: Versão fora da lista | Cancelar a confirmação apaga o que foi digitado | média | Corrigido |
| T064 | 801: Versão fora da lista | Modal fala em Karaf local, mas a instalação padrão vai pela API do WTA | média | Corrigido na validação |
| T065 | Serviços (801) / Configurações > WTA | Dois endereços de WTA podem divergir sem aviso | média | Corrigido na validação |
| T066 | Servidores RDP | 'Abrir no Windows' não faz nada em conexão rápida que falhou | média | Corrigido |
| T067 | Servidores RDP | Clicar num servidor sem sessão não o seleciona quando há outra aba aberta | média | Corrigido |
| T068 | Servidores RDP | Carregando ou com erro, a lista diz 'Nenhuma conexão ainda' | média | Corrigido |
| T069 | Catálogo de Rotinas | Sem a pasta configurada, o mesmo aviso aparece três vezes com dois botões iguais | média | Corrigido |
| T070 | Catálogo de Rotinas | Erro ao ler as rotinas vira lista vazia | média | Corrigido na validação |
| T071 | CCW: Histórico & Rollback | Diz que não há backup antes de procurar | média | Corrigido |
| T072 | CCW: Árvore CCW | Cookie da CCW pedido de novo, sem dizer que já há um salvo | média | Corrigido |
| T073 | Deploy: editor de etapas | Habilitar a etapa aparece duas vezes na mesma tela | média | Corrigido |
| T074 | Deploy | Controles repetidos e muitos nomes para etapa ligada ou desligada | média | Corrigido na validação |
| T075 | Deploy: lista de etapas | Motivo da falha é guardado mas não aparece, e o progresso começa negativo | média | Corrigido |
| T076 | Deploy: Cadeia multi-módulos | Reordenar ou adicionar camada perde 'Deploy Karaf' em silêncio | média | Corrigido |
| T077 | Rotinas, Deploy e Git (cabeçalhos) | Três cabeçalhos feitos à mão, cada um com tamanho e ícone diferentes | baixa | Corrigido |
| T078 | CCW, Deploy e Git (formulários e modais) | Campos e botões sem nome acessível | baixa | Corrigido |
| T079 | CCW, 801, Git e RDP (textos) | Jargão e nomes que não dizem o que o botão faz | baixa | Corrigido |
| T080 | Deploy, CCW e Git (hooks) | Código sem uso nos hooks | baixa | Corrigido |

### Logs, APM e Rastreio de Integração

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T081 | APM & Traces | Atalhos do APM continuam ativos nas outras telas | alta | Corrigido |
| T082 | Logs em Tempo Real | Pausar não pausa o log | alta | Corrigido |
| T083 | Logs: Gerenciar Fontes de Log | Procurar... não faz nada ao cadastrar a primeira fonte | alta | Corrigido |
| T084 | Logs em Tempo Real | Codificação Windows-1252 deixa o log sempre vazio | alta | Corrigido na validação |
| T085 | Logs em Tempo Real | Remover todas as fontes deixa o log antigo e LIVE TAIL na tela | alta | Corrigido |
| T086 | Logs e APM x Configurações | Salvar Configurações desfaz o que foi mudado em Logs e no APM | alta | Corrigido |
| T087 | APM: Dashboard | Filtrar da query lenta sempre leva a lista vazia | alta | Corrigido |
| T088 | APM: Traces Explorer | Busca sem resultado aparece como 'Aguardando telemetria' e sem como limpar o filtro | alta | Corrigido |
| T089 | APM: Traces Explorer | Contagens 'Todos', 'Top Lentos', espectro e aba mudam conforme o filtro | média | Corrigido na validação |
| T090 | APM & Traces | Serviço escolhido em Traces filtra o Dashboard escondido e prende o seletor | média | Corrigido |
| T091 | APM: Dashboard | Atalhos do Dashboard e do Top Lentos herdam filtros antigos | média | Corrigido |
| T092 | APM: detalhe do trace | Trace carregando, com falha ou já descartado aparece como OK | média | Corrigido |
| T093 | APM & Traces | 'Pausar captura' só congela a tela | média | Corrigido |
| T094 | APM & Traces | Lixeira apaga todos os traces sem confirmar | média | Corrigido |
| T095 | APM: Traces Explorer | Filtros de lentidão repetidos e com cortes diferentes | média | Corrigido |
| T096 | Logs em Tempo Real | Navegar entre erros destaca a linha errada quando há filtro | média | Corrigido |
| T097 | Logs em Tempo Real | Ir para a linha não funciona se ela estiver filtrada | média | Corrigido |
| T098 | Logs: Zerar no Disco | Falha ao zerar o arquivo é silenciosa | média | Corrigido |
| T099 | Logs em Tempo Real | Fonte escolhida não é lembrada e volta sozinha | média | Corrigido |
| T100 | Logs e Configurações > Logs | Cadastro de fontes de log existe em dois lugares, com regras diferentes | média | Corrigido na validação |
| T101 | APM: Como Conectar e Configurações > Karaf | Ligar o agente APM editável em dois lugares | média | Corrigido |
| T102 | Logs em Tempo Real | Tela sem título visível e cabeçalho difícil de entender | média | Corrigido |
| T103 | APM & Traces | Tela sem título e resumo do cabeçalho repetido no Dashboard | média | Corrigido |
| T104 | APM: receptor aguardando ou indisponível | Com a porta fechada, a tela ainda oferece o teste e tem texto cifrado | média | Corrigido |
| T105 | APM: detalhe do trace | Mesma régua HTTP/Java/JDBC desenhada duas vezes | média | Corrigido |
| T106 | APM: Dashboard | Cores de latência se contradizem no mesmo cartão | baixa | Corrigido |
| T107 | Rastreio de Integração: Monitor do WSH | Sem conexão configurada, a tela manda clicar em Buscar | média | Corrigido |
| T108 | Rastreio de Integração: Monitor do WSH | Busca vazia não lembra que o filtro padrão é só erros | média | Corrigido |
| T109 | Rastreio de Integração x Configurações | Log de erros da integração está escondido em Configurações | média | Corrigido na validação |
| T110 | Rastreio de Integração: Rastrear lote | Ajuda dos campos com jargão de implementação | baixa | Corrigido |
| T111 | Logs em Tempo Real | Número da linha não é o do arquivo | baixa | Corrigido |
| T112 | Logs em Tempo Real | Controles sem nome acessível, ícone enganoso e estado vazio com cores fixas | média | Corrigido |
| T113 | Logs: Diagnóstico de Exceções | Vazio do filtro diz que não há anomalia | baixa | Corrigido |
| T114 | Logs e APM | Código morto e regra copiada | baixa | Corrigido |

### API Studio, Documentação, Backups e Banco de Dados

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T115 | API Studio: Body | Digitar no Body restaura a requisição antiga e pode sobrescrever a errada | alta | Corrigido |
| T116 | API Studio: Requisições | Salvar diz que salvou quando a coleção foi excluída, e nada é gravado | alta | Corrigido na validação |
| T117 | API Studio: barra lateral | Excluir coleção, requisição e histórico sem confirmação | alta | Corrigido |
| T118 | API Studio: Headers da resposta, cURL e diagnóstico por IA | Texto escuro sobre fundo escuro nos temas claros | alta | Corrigido |
| T119 | API Studio: modal cURL | cURL copiado sai com { {host}} sem resolver | média | Corrigido |
| T120 | API Studio: modal cURL | Importar cURL está pronto, mas não há como chegar nele | média | Corrigido |
| T121 | API Studio: Requisições | Trocar de requisição descarta edições sem avisar e mantém a resposta anterior | média | Corrigido |
| T122 | API Studio: Histórico | Requisição restaurada do histórico perde a coleção de origem | média | Corrigido |
| T123 | API Studio: barra lateral | Filtro ignora requisições fora de pasta e não age no Histórico | média | Corrigido |
| T124 | API Studio: Auth | 'Herdar' e 'Token WinThor' são a mesma opção | média | Corrigido |
| T125 | API Studio: Editor Swagger | Servidor digitado e autorização continuam ao abrir outro documento | média | Corrigido |
| T126 | API Studio: geral | Botões de ícone sem nome e ações da árvore só no hover | baixa | Corrigido |
| T127 | Backups: Executar e Arquivos | Digitar a pasta não recarrega a lista de arquivos | alta | Corrigido |
| T128 | Backups: Agendamento | Indicador 'agendamento ativo' mostra o formulário, não o que foi salvo | média | Corrigido na validação |
| T129 | Backups: Agendamento | Salvar fica desabilitado sem explicar que falta a pasta | média | Corrigido |
| T130 | Backups: Arquivos e Histórico | Erro ao ler vira 'Nenhum arquivo de backup encontrado' | média | Corrigido |
| T131 | Backups: topo da página | Dois cabeçalhos para a mesma conexão, com nomes diferentes e bolinha sempre verde | média | Corrigido |
| T132 | Backups: Agendamento, Arquivos e Webhooks | 'Restore Drill', 'scratch' e cron exposto confundem | média | Corrigido na validação |
| T133 | Documentação: Escrever, a partir do código | Trocar de área perde o mapeamento e os textos editados | alta | Corrigido |
| T134 | Documentação: Escrever, a partir do código | Depois de publicar, não dá para publicar uma correção | média | Corrigido na validação |
| T135 | Documentação: Documentos | Busca mostra resultado antigo sob o termo novo e esconde falha | média | Corrigido |
| T136 | Documentação: Configurar e modal de fontes | As mesmas configurações em dois lugares | alta | Corrigido |
| T137 | Documentação: Configurar | 'Atualizar sozinho' não vigia pastas adicionadas depois | média | Corrigido |
| T138 | Documentação: modal de fontes | Remover ou ligar uma fonte não atualiza os documentos nem avisa | média | Corrigido |
| T139 | Documentação: modais de fontes e envio | Excluir Confluence, Jira, pasta ou destino sem confirmação | média | Corrigido na validação |
| T140 | Documentação: modelo de busca, ajuda e envio | Textos com jargão, botão inexistente e estado do modelo errado | média | Corrigido na validação |
| T141 | Documentação: menu e leitor | Nome cortado no menu e rótulos sem sentido no leitor | baixa | Corrigido |
| T142 | Banco de Dados: resultados | Ordenar DESC no menu da coluna ordena ASC | média | Corrigido depois |
| T143 | Banco de Dados: editor SQL | Explain Plan envia o editor inteiro, não a consulta selecionada | média | Corrigido depois |
| T144 | Banco de Dados: modal de conexão | Modo Thick não desmarca quando há pasta informada | média | Corrigido depois |
| T145 | Banco de Dados: explorador lateral | Falha ao listar views e procedures aparece como lista vazia | média | Corrigido depois |

### Qualidade

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T146 | Jira & Zephyr > Prompt | Copiar prompt não funciona no app desktop | alta | Corrigido |
| T147 | Jira & Zephyr > Publicar | Trocar de issue mantém nome do ciclo e chaves da issue anterior | alta | Corrigido |
| T148 | Configurações > Qualidade e Homologação | Fontes de qualidade são uma configuração que nada lê | alta | Corrigido |
| T149 | Test Runners | Runners de exemplo voltam depois de excluídos | média | Corrigido |
| T150 | Test Runners | Interromper mostra mensagem que diz o contrário | média | Corrigido na validação |
| T151 | Validador Regressivo > Templates | Template padrão excluído volta no próximo início | média | Corrigido |
| T152 | Validador Regressivo | Lista de bancos aceita conexão que não é Oracle | média | Corrigido |
| T153 | Homologação e Validador Regressivo | 'Exportar' só copia e sempre anuncia sucesso | média | Corrigido |
| T154 | TAUT | Falha ao abrir o Cypress some e o rodapé mostra a execução anterior | média | Corrigido |
| T155 | TAUT, Test Runners, Validador Regressivo, Homologação | Erro ao carregar é engolido e parece lista vazia | média | Corrigido na validação |
| T156 | Validador Regressivo > Obter Payload | Token de autorização salvo em texto puro e selo 'JSON Válido' fixo | média | Corrigido |
| T157 | Validador Regressivo > Editor de template | Descrição e JSON de exemplo não podem ser editados | média | Corrigido |
| T158 | Modais do runner e do cenário | Esc descarta o que foi digitado e a pasta só entra por digitação | média | Corrigido |
| T159 | Validador Regressivo | Mesma ação em dois botões e muitos nomes para a mesma coisa | média | Corrigido |
| T160 | Homologação | Botão com ícone de atualizar substitui a matriz inteira por exemplos | média | Corrigido |
| T161 | Homologação > Prontidão | Percentuais e recomendações não refletem os testes | média | Corrigido na validação |
| T162 | Homologação | Relatório sai com Responsável e Versão testada sempre vazios | baixa | Corrigido |
| T163 | TAUT | Título repetido, caixas dentro de caixas e promessa de IA inexistente | média | Corrigido na validação |
| T164 | Homologação, Regressivo, Runners, TAUT, Cenários, Testar pela issue | Quatro versões de cabeçalho para a mesma área | média | Corrigido |
| T165 | Menu Qualidade | Nove itens sem ordem de uso e nomes que mudam entre menu, aba e título | média | Corrigido |
| T166 | TAUT e Test Runners | Dois consoles para o mesmo motor de execução | baixa | Corrigido na validação |
| T167 | Test Runners | Abrir um log do histórico durante a execução mistura as saídas | baixa | Corrigido na validação |
| T168 | Jira & Zephyr > Publicar | Instrução de configurar o servidor repetida e remoção sem confirmar | baixa | Corrigido na validação |
| T169 | Configurações > Qualidade e Evidências | Preferência do que fazer depois do print em dois lugares | baixa | Só leitura em Configurações; o resto fica com Evidências |
| T170 | Validador Regressivo, Test Runners, Validação de Cenários | Propriedades sem uso, botão de copiar refeito e nome antigo do produto | baixa | Corrigido |

### Menu, busca, Ajuda, Integrações e avisos

| Nº | Tela | Problema | Gravidade | Situação |
| :--- | :--- | :--- | :--- | :--- |
| T171 | Suporte e feedback › Meus feedbacks | A confirmação de 'Apagar tudo' abre atrás do modal | alta | Corrigido |
| T172 | Avisos rápidos (toasts) sobre Suporte e Primeiro acesso | Mensagens de erro ficam escondidas atrás dos modais de tela cheia | alta | Corrigido |
| T173 | Cabeçalho, menu lateral e popover de status | 'Online' e pontos verdes são fixos, não medem nada | alta | Corrigido |
| T174 | Cabeçalho › Recarregar | O botão Recarregar não recarrega a maioria das telas | alta | Corrigido |
| T175 | Busca Ctrl+K | Enter pode abrir o item errado | alta | Corrigido |
| T176 | Busca Ctrl+K | Falha ao abrir rotina some em silêncio | alta | Corrigido |
| T177 | Busca Ctrl+K | Jira & Zephyr não aparece na busca | média | Repetido de outro item |
| T178 | Busca Ctrl+K | O campo promete buscar o que não busca, e escolher um repositório só abre o Git | média | Corrigido na validação |
| T179 | Integrações | A aba Integrações nunca é restaurada | média | Corrigido |
| T180 | Integrações › cartões Jira e Confluence | O cartão ignora o token compartilhado e manda para a tela errada | alta | Corrigido na validação |
| T181 | Integrações › cartão Fontes de teste | Mostra como ativa uma sincronização que não existe | média | Repetido de outro item |
| T182 | Integrações › Monitorar uma API | O monitor continua chamando a API depois de sair da tela | média | Corrigido |
| T183 | Tela de início | Voltar ao Início e clicar no botão principal pode levar a outra tela | média | Corrigido |
| T184 | Atalhos globais | Alt+N e Ctrl+K agem por trás de modal aberto e da tela de início | média | Corrigido |
| T185 | Ajuda › botão '?' das telas | O '?' contextual só funciona na primeira vez | média | Corrigido |
| T186 | Ajuda › rever o tour de boas-vindas | Rever o tour apaga preferência, grava caminhos e muda de tela | média | Corrigido |
| T187 | Aviso de atualização e toasts | O cartão de atualização cobre os avisos | média | Corrigido |
| T188 | Seletor compacto (<1024px) | Integrações não existe na navegação em janela estreita | média | Corrigido |
| T189 | Menu lateral e cabeçalho | Início e Configurações aparecem duas vezes; Ajuda só num ícone | média | Corrigido |
| T190 | Menu, busca, Ajuda e títulos das páginas | Cada módulo tem vários nomes, copiados à mão em quatro listas | alta | Corrigido na validação |
| T191 | Textos que citam Configurações (avisos, onboarding, Ajuda) | Os textos mandam para seções de Configurações que não existem com aquele nome | alta | Corrigido |
| T192 | Ajuda › Visão geral, Guia dos módulos e Atalhos | A Ajuda está incompleta e fora de ordem | média | Corrigido na validação |
| T193 | Ajuda › Visão geral | Abertura com frases vazias e cartões que o teclado não alcança | média | Corrigido na validação |
| T194 | Ajuda › Sobre & diagnóstico | Instruções de build e versões erradas para o usuário final | média | Corrigido |
| T195 | Consistência entre as páginas | PageHeader existe, mas só uma página usa | alta | Corrigido |
| T196 | Consistência entre as páginas › botão de tour | O mesmo botão de tour tem quatro aparências e lugares diferentes | média | Corrigido |
| T197 | Autenticação (qualidade) e Ajuda | O nome antigo 'Dev Manager' ainda aparece para o usuário | baixa | Corrigido |
| T198 | Popover de status | 'Central de Diagnósticos & Ajuda' não abre o diagnóstico | baixa | Corrigido |
| T199 | Novidades | Selo 'Atual' na versão errada e botão de voltar repetido | baixa | Corrigido |
| T200 | Pergunta de papel | A pergunta pode abrir por cima de Novidades | baixa | Corrigido |
| T201 | Toasts, Ctrl+K e popover de status | Controles sem nome ou papel para teclado e leitor de tela | baixa | Corrigido |
| T202 | Primeiro acesso | Passos de boas-vindas antigos sem uso | baixa | Corrigido |

## Telas analisadas

| Tela ou aba | Situação encontrada |
| :--- | :--- |
| Configurações: barra Salvar, menu lateral e busca | Refazer o salvamento: grava o rascunho inteiro e desfaz o que outras telas gravaram. Busca íntegra: todo campo indexado tem alvo na tela. |
| Visão geral | Boa base. Corrigir checklist (Karaf em container), importar sem confirmação e resumos parciais. |
| Caminhos & IDE | Desenho antigo; presets gravam na hora mas a barra acusa pendência. |
| Karaf | Modo container mostra e cobra campos que não valem; textos longos, caixas dentro de caixa e APM duplicado. |
| WinThor & CCW | Desenho novo, bom. Corrigir campos que não deixam apagar, vírgula nas extensões e versão CCW trocada para 30. |
| Integrações & Tokens | Função correta; nome genérico que se confunde com a tela Integrações. Desenho antigo. |
| Git & Azure DevOps | Mistura Git com download de rotinas; excesso de texto e caixa explicativa repetida. |
| Banco & Backup | Conexões duplicam a tela Banco de Dados; executáveis repetem o mesmo campo 7 vezes. |
| Janela de conexão de banco (aberta por Banco & Backup) | Deve ter um só dono: a tela Banco de Dados, que grava na hora. |
| IA & LLM | Funciona; dois estados de nomes parecidos (ativo e habilitado), aviso de salvar errado e exclusão sem confirmar. |
| IA & LLM: formulário de motor | Título e botão de motor novo nunca aparecem. |
| IA & LLM: servidores MCP e Base de Conhecimento | Remover servidor sem confirmação, lixeira sem nome, cores fora dos tokens. |
| Qualidade & QA | TAUT útil; Evidências duplicada; Fontes de Qualidade não alimentam nada e devem sair. |
| Preparação do debug | As opções principais não têm efeito. Manter só as listas de serviços e processos. |
| Portas & acesso remoto | Porta do portal duplica o endereço do WTA; lista de portas não pode ficar vazia. |
| Logs | Só repete a tela Logs. Remover a seção ou deixar um atalho. |
| Integração ponta a ponta | Repete a conexão do PDV e traz um painel de erros que não é configuração. |
| Navegação & aparência | Clara; três níveis de caixa nos módulos e cartões de papel muito largos. |
| Uso & privacidade | Seção mais longa e contraditória: diz que nada sai daqui e que aplica na hora, mas não é bem assim. |
| Uso & privacidade: prévia do relatório de envio | Manter; é o que dá confiança antes de enviar. |
| Ambiente Dev (página) | Funciona, mas a trilha de etapas mostra estado errado e falhas somem sem aviso. Ações do perfil repetidas na barra, nos cartões e no modal. |
| Ambiente Dev > Diagnóstico (serviços, portas, processos) | Título não corresponde ao conteúdo, abre vazio sem explicar, e Matar/Parar todos rodam sem confirmar. |
| Ambiente Dev > Saúde da máquina (SystemHealthDashboard) | Usável; mesma memória mostrada três vezes e falha posterior à primeira leitura não aparece. |
| Editor de perfil (modal e tipos de etapa) | Tem defeito sério: porta de debug do Karaf não é salva. Rótulos sem ligação com os campos e tipos com nome técnico. |
| Karaf & OSGi (página) | Só lança modais; console aberto por três caminhos e o mesmo iniciar com nomes diferentes. Sem PageHeader. |
| Karaf > Gerenciador de bundles | Erros de ação somem na hora, espera de início pode não terminar e a seleção em lote atinge linhas ocultas. |
| Karaf > Instalar/atualizar bundle | Bom fluxo; opção de iniciar não vale na atualização e a checagem falha calada. |
| Karaf > Features (Instaladas, Catálogo, Repositórios) | Desinstalar pelo Catálogo não pede confirmação; abas Instaladas e Catálogo se sobrepõem. |
| Karaf > Log | Cada tecla no número de linhas dispara um comando no Karaf; cores fora dos tokens. |
| Karaf > Diagnóstico por ID/feature | Repete ações da tabela de bundles e do modal de features, com rótulos em inglês. |
| Karaf > Memória da JVM | Sem problema relevante; só o atalho Esc tratado em dobro. Cartões e rodapé não aprofundados. |
| Terminal & Console (painel global) | Bem resolvido (abas, histórico, tail, expandir). Só cores cruas nas abas e na barra do shell. |
| Ambiente WinThor (página, Docker e local) | A mais bem estruturada da área; com Docker parado repete Iniciar Docker. WinthorGuide e painéis de instalação local não aprofundados. |
| Containers (página e cabeçalho) | Muitos controles concorrentes no topo; escolher um grupo no select já inicia os containers. Margens desencontradas. |
| Containers > Docker Compose | Down com volumes apaga dados sem confirmar; sem arquivo escolhido mostra cinco botões mortos. |
| Containers > Grupos | Três botões de criar grupo; parar um grupo de outra distro age no runtime errado. |
| Containers > Lista e filtros | Lista, tabela compacta e seleção em bom estado; dois selects Ambiente lado a lado e vazio com texto errado no modo Windows. |
| Containers > Logs e Console do container | Boa tela (níveis, ao vivo, busca, cópia mascarada). Sem achado relevante; aba Console não aprofundada. |
| Containers > Snapshots WSL | Defeito grave: Desregistrar apaga a distro inteira com um clique. |
| Containers > Salvar grupo, Remover, Limpar parados | Sem achado relevante; remoções pedem confirmação. |
| Containers > Manutenção Oracle, utilitários WTA e WSH | Estrutura de abas adequada; conteúdo interno das abas lido só em parte. |
| Containers > Assistente INFR-Docker | Bem dividido em telas com volta ao início; só a estrutura principal foi lida, as abas internas não foram aprofundadas. |
| Servidores RDP (lista + área de sessões) | Funciona, mas tem um botão morto na conexão rápida, seleção que não muda com outra aba aberta e lista que parece vazia quando falhou ao carregar. |
| RDP: modal Conexão rápida | Bom; rótulos ligados aos campos. O problema aparece só quando a sessão rápida falha. |
| RDP: modais Nova conexão/servidor e Grupo | Funcionam; misturam 'conexão' e 'servidor' para a mesma coisa. |
| RDP: opções de gravação | Funciona; o botão 'Onde salvar' abre três opções (o que gravar, destino e qualidade). |
| Catálogo de Rotinas: aba Rotinas (lista e detalhe) | Útil, mas o topo é pesado: sem a pasta configurada o mesmo aviso aparece três vezes. Erro de leitura vira 'nenhuma rotina'. |
| Rotinas: modal Atalhos | Título repetido e caixa dentro de caixa; quatro colunas espremidas. |
| Rotinas: aba Objetos (814) | Sem defeito confirmado nesta leitura. |
| Rotinas: aba Serviços (801) | Lista e plano bons; o endereço do WTA em digitação já vale como destino da instalação, o que é perigoso. |
| 801: painel Endereço do WTA | Refazer: precisa separar rascunho de endereço ativo e usar rótulos simples. |
| 801: modal Versão fora da lista | Texto fala de Karaf local, mas o padrão instala pela API do WTA; cancelar a confirmação apaga o que foi digitado. |
| 801: log de execução | Funciona; mostra 'Processando' sem nome. |
| CCW: aba Download CCW | Funciona; versão padrão pode vir errada (30) das Configurações. Campos sem rótulo ligado. |
| CCW: aba Azure (versão liberada) | Boa, a mais bem cuidada do modal. |
| CCW: aba Arquivo Local | Funciona; botão final com nome interno ('Instalar no Prod'). |
| CCW: aba Árvore CCW | Pede o mesmo cookie que já existe nas Configurações e não avisa que há um salvo. |
| CCW: aba Histórico & Rollback | Diz que não há backup antes de procurar. |
| CCW: aba Atualização em Lote | Funciona; linguagem técnica ('Telemetria', 'Batch Download'). |
| Build Delphi (modal) | Bom; sem defeito relevante. |
| Deploy: página e lista de etapas | Funciona, com controles repetidos e cinco nomes para etapa ligada/desligada. O motivo da falha não aparece na etapa. |
| Deploy: modal Cadeia multi-módulos | Quebrado no botão principal: executa o perfil anterior, e a etapa de Karaf sai com versão fixa. |
| Deploy: modal Montar fila | Bom; falha ao aplicar não é avisada. |
| Deploy: editor de perfil/etapas | Completo; repete a opção de habilitar a etapa duas vezes na mesma tela e fecha sem perguntar. |
| Deploy: modal Histórico | Funciona; o X não tem nome acessível. |
| Git: página (lista de repositórios, branch, alterações) | Visual limpo; pode mostrar arquivos de outro repositório e diz 'tudo limpo' quando o git falha. |
| Git: painel de Pull Request | Bom passo a passo; a branch padrão das Configurações nem sempre é respeitada. |
| Git: modal Branches | Bom. |
| Git: modal Commit | Bom; a mensagem de um repositório reaparece no outro. |
| Git: modais Diff e Histórico | Bons; X sem nome acessível. |
| Git: modal Branch por tarefa | A busca não diz quando não achou ou falhou. |
| Git: modal Artefatos do Azure | Funciona; trocar de build rápido pode mostrar artefatos do anterior. |
| Terminal/console (components/terminal) | Funciona; vários botões só de ícone dependem de title e o de maximizar não tem nome algum. |
| Logs em Tempo Real | Refazer cabeçalho e corrigir comportamento: Pausar não pausa, Procurar não faz nada numa fonte nova, Windows-1252 nunca funciona, remover todas deixa o log antigo na tela. |
| Logs: barra de busca e níveis | Útil, mas o salto para a linha falha quando há filtro e o realce do erro cai na linha errada. |
| Logs: modal Gerenciar Fontes de Log | Duplica a aba Logs das Configurações com outras regras, e as duas podem se sobrescrever. |
| Logs: painel Diagnóstico de Exceções | Aproveitável. Estado vazio engana quando o vazio vem do filtro; faltam nomes acessíveis e tokens. |
| Logs: confirmação Zerar no Disco | A falha é silenciosa: o diálogo fecha e nada avisa. |
| APM: Dashboard | Bom com dados. Herda sem avisar o serviço filtrado em Traces; o botão Filtrar da query lenta sempre dá zero. |
| APM: receptor aguardando ou indisponível | Jargão e comando de teste oferecido com a porta fechada. |
| APM: Traces Explorer | Barra com filtros repetidos e contagens que mudam com o filtro; o estado vazio de busca diz que não há telemetria. |
| APM: detalhe do trace | Bom conteúdo, mas repete a mesma régua de tempo e mostra OK enquanto carrega ou quando o trace sumiu. |
| APM: modal Como Conectar | Mistura configuração e instruções; agente automático duplicado em Configurações > Karaf. |
| Rastreio de Integração: Monitor do WSH | Melhor tela da área. Ajustar o vazio sem configuração, o vazio sem resultado e o termo rota/fluxo. |
| Rastreio de Integração: Online do PDV | Funcional. O catálogo é longo e vem depois da busca, o que está certo; sem defeito de comportamento achado. |
| Rastreio de Integração: Pré-voo | Ok. Veredito claro e estado vazio com próximo passo. |
| Rastreio de Integração: Rastrear lote | Ok. Há jargão de implementação na ajuda dos campos. |
| Banco de Dados: conexões e explorador lateral | Boa. Falha ao listar views/procedures aparece como lista vazia. |
| Banco de Dados: editor SQL e barra de transação | Sólida; o desfazer (Ctrl+Z) funciona após troca externa do texto. Só o Explain Plan ignora seleção e comando atual. |
| Banco de Dados: resultados, Explain, Tracer e Histórico | Boa. O menu da coluna ordena errado (ASC e DESC fazem a mesma coisa). |
| Banco de Dados: modais Conexão, Descrever tabela, Variáveis, Salvar consulta, Ver célula | Bons. Na Conexão, a caixa do Modo Thick fica presa em marcado. |
| Backups: Executar | Funciona, mas digitar a pasta não recarrega os arquivos dela. |
| Backups: Agendamento | Confusa: Salvar bloqueado sem dizer o motivo, indicador de ativo que não reflete o salvo, frequência e cron repetidos. |
| Backups: Arquivos | Precisa de correção: pode mostrar arquivos de outra pasta e tratar erro como vazio; jargão de restore drill. |
| Backups: Histórico | Útil; erro de leitura vira lista vazia e a duração sai em ms. |
| Backups: Webhooks | Ok; gravação sem tratamento de erro. |
| API Studio: Requisições (barra, Params, Headers, Auth, Body) | Tem os piores defeitos da área: digitar no Body restaura uma requisição antiga e Salvar pode dizer que salvou sem gravar. |
| API Studio: barra lateral (Coleções e Histórico) | Exclui sem confirmar, filtro incompleto e ações só no hover. |
| API Studio: resposta (Body, Headers) e diagnóstico por IA | Texto ilegível nos temas claros nas áreas com fundo fixo escuro. |
| API Studio: modal cURL | Copia com { {variáveis}} sem resolver; a importação existe e não tem entrada. |
| API Studio: modais Ambientes e Importar Postman | Bons; faltam rótulos em alguns botões de ícone. |
| API Studio: Editor Swagger | Boa; o servidor digitado e a autorização passam para o próximo documento aberto. |
| Documentação: Documentos (busca e catálogo) | Boa base; a busca mostra resultado antigo com título novo e esconde falha. |
| Documentação: Perguntar | Boa; limpar a conversa durante a resposta deixa a resposta solta. |
| Documentação: Escrever, a partir de uma issue | Boa; o rascunho sobrevive à troca de área. |
| Documentação: Escrever, a partir do código | Perde o trabalho ao trocar de área e não permite publicar de novo após editar. |
| Documentação: Código × TDN (Resumo, Ligar páginas, Divergências) | Sem defeito relevante confirmado. |
| Documentação: Configurar | É o melhor lugar para as opções; repete quase tudo do modal de configurações. |
| Documentação: modal Gerenciar fontes (Pastas, Fontes, IA) | Duplicado com Configurar; excluir fonte não pede confirmação e mudanças não reindexam. |
| Documentação: modal Enviar para outro sistema | Jargão técnico e nome diferente do botão que o abre. |
| Documentação: modal Ajuda do modelo | Manda clicar em um botão que não existe. |
| Documentação: leitor Markdown | Funciona; rótulo 'Seção Principal' em todo H1 e numeração de listas recomeçando em 1. |
| Homologação (matriz) | Confusa: selo e banner de fontes sem efeito, exportar que só copia, botão de restaurar exemplos com cara de atualizar. |
| Homologação > Prontidão | Números e recomendações enganam: progresso ignora falhas e o texto para o PO é fixo. |
| Homologação > modal Novo/Editar cenário | Funciona; Esc descarta o que foi digitado e os rótulos não estão ligados aos campos. |
| Validador Regressivo (execução) | Útil, mas com ações repetidas, nomes misturados e lista de bancos que aceita não Oracle. |
| Validador Regressivo > Gerenciar templates e editor | Template padrão excluído volta; descrição e JSON de exemplo não podem ser editados. |
| Validador Regressivo > modal Obter Payload | Guarda token em texto puro e mostra 'JSON Válido' sem validar. |
| Test Runners | Base boa; exemplos excluídos voltam, mensagem de interrupção trocada e erro de carga vira lista vazia. |
| Test Runners > modal do runner | Esc descarta o formulário; pasta só por digitação; tempo limite invisível. |
| TAUT (Cypress) | Resultado da abertura do Cypress se perde, status pode ficar em 'Detectando' para sempre e o cabeçalho se repete. |
| TAUT > Intake CSV | Promete IA que não existe e usa jargão interno. |
| TestComplete (logs, cenários, roteiro, configurações) | Recente e coerente. Nenhum defeito encontrado no que foi lido; não mexer. |
| Validação de Cenários | Boa; só nome antigo do produto e botão de copiar próprio. |
| Testar pela issue | Fluxo bom, cabeçalho e margens fora do padrão. Partes menores (casos manuais, ciclo, instalação) não foram lidas por completo. |
| Evidências | Nenhum defeito real encontrado no que foi lido; o fim da página e os modais não foram lidos por completo. Área em alteração por outra pessoa. |
| Jira & Zephyr > Publicar | Ao trocar de issue no mesmo projeto, mantém nome de ciclo e chaves da anterior. |
| Jira & Zephyr > Prompt para o Copilot | O botão principal, Copiar, falha calado no app desktop. |
| Configurações > Qualidade | O cadastro de fontes não é usado por nada; a preferência de captura repete a da tela Evidências. |
| Conjunto das 9 telas | São etapas distintas, não fundir. Falta papel claro e vocabulário único; no menu, Testar pela issue e Evidências vêm depois das ferramentas de automação. |
| Casca do app (App.tsx, AppPageHost, modais globais) | Estrutura boa, mas as camadas (z-index) dos modais e avisos se contradizem e escondem confirmações e erros. |
| Tela de início (integração com a casca) | Visual novo e coerente; o estado de 'voltar' só é marcado pelo botão Entrar. Componentes internos não foram revisados a fundo. |
| Menu lateral | Agrupamento claro; repete Início e Configurações do cabeçalho, não tem Ajuda e mostra um ponto verde sem significado. |
| Cabeçalho | Repete itens do menu lateral, mostra 'Online' fixo e o Recarregar promete mais do que faz. |
| Seletor compacto de módulos (<1024px) | Falta Integrações; o botão vira 'Módulos' quando se está nela. |
| Faixa de abas | Lógica sem defeito encontrado, exceto Integrações, que nunca é restaurada. O popover da aba (TabPopover) não foi lido. |
| Busca Ctrl+K | Falta uma tela, a seleção pode apontar para o item errado e a falha ao abrir rotina some em silêncio. |
| Popover de status e rede | 'Online' e verde são fixos no código; os dados de rede e o copiar são úteis. |
| Integrações | Boa ideia de painel único, mas Jira/Confluence olham o lugar errado. Avaliada só pelo código: a captura mostra Ambiente Dev. |
| Integrações › Monitorar uma API | Continua consultando depois de sair da tela, ao contrário do que o próprio comentário diz. |
| Ajuda › Visão geral | Pesada, com frases de propaganda e lista de módulos desatualizada. |
| Ajuda › Guia dos módulos | Numeração fora de ordem e módulos sem cartão. |
| Ajuda › Guias passo a passo | Nenhum achado próprio; cita seções de Configurações por nomes antigos. |
| Ajuda › Resolver problemas | Conteúdo útil; vários caminhos de Configurações e o nome 'Dev Manager' estão velhos. |
| Ajuda › Atalhos & dicas | Tabela não bate com os atalhos reais (falta Alt+I). |
| Ajuda › Sobre & diagnóstico | Mostra material de desenvolvedor e versões erradas ao usuário final. |
| Suporte e feedback (Enviar / Meus feedbacks) | 'Apagar tudo' parece quebrado porque a confirmação abre atrás; erro de envio fica escondido. |
| Novidades | Funciona; selo 'Atual' pode ir para a versão errada na busca e há botão repetido. |
| Aviso de atualização | Ocupa o mesmo canto dos avisos rápidos e os cobre. |
| Avisos rápidos (toasts) | Camada baixa demais; ficam atrás de modais de tela cheia. Falta nome no botão de fechar. |
| Confirmação / aviso global | Bom componente, na camada errada quando chamado de dentro do Suporte. |
| Pedido de confirmação MCP | Fluxo e tratamento de erro corretos; herda a camada z-50 e fica atrás dos modais altos. |
| Primeiro acesso (wizard) | Fluxo bom; os avisos de erro ficam atrás dele. |
| Tour guiado | Navegação correta; rever o tour mexe em preferências e muda a pessoa de tela. |
| Pergunta 'tutoriais por tela' | Clara; reaparece sem necessidade ao rever o tour. |
| Pergunta de papel | Clara; pode abrir por cima de Novidades e cita seção com nome antigo. |
| Consistência entre as páginas | Pior ponto visual: PageHeader só em 1 página, quatro formas de botão de tour, nomes diferentes entre menu, título e Ajuda. |
