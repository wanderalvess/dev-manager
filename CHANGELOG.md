# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

Cada versão abaixo corresponde a um commit específico em `main`, do `v1.0.0` até aqui — tags criadas retroativamente sobre o histórico já existente (sem reescrever nenhum commit).

## [Não lançado]
### Corrigido
- **Download que caía no meio travava para sempre**: se a conexão caísse durante uma resposta (por exemplo, ao baixar uma rotina do Azure), a tela ficava em "Instalando" até fechar o app. Agora o Hub avisa que a conexão caiu e deixa tentar de novo.
- **Testar pela issue: etapas da instalação**: durante o download as três etapas não aparecem mais girando juntas; o backup e a instalação só começam depois que o arquivo chega.
- **Testar pela issue: o envio mostra o comentário que foi ao Jira**: quando um anexo falhava, a tela mostrava como publicado um texto com a lista de anexos, que não era o comentário gravado.
- **Testar pela issue: mensagens do envio**: quando o anexo falha mas o comentário é publicado, o erro do Jira não diz mais "Nada foi publicado ainda"; e o aviso de ciclo do Zephyr em falta explica que ele é informado na etapa Casos.
- **Testar pela issue: acertos vistos na tela**: depois de um envio parcial o botão principal passa a dizer **Enviar o que falta**; o campo **Dados de teste** vazio não parece mais preenchido com "Cliente, pedido, parâmetros"; o tipo da issue (História, Bug...) volta a aparecer na etapa Issue; e a trilha diz quantos casos estão prontos em vez de "caso 2 de 2" com o caso 1 aberto.

## [1.126.0] - 2026-12-25
### Adicionado
- **Abas**: um ponto na aba avisa quando a página está gravando a tela, executando deploy, testes ou consulta, ou com alterações pendentes, mesmo com outra tela na frente.
- **Banco de Dados**: comparar a estrutura das tabelas entre duas bases. Mostra as tabelas que só um lado tem e, nas outras, o que muda em colunas, chave primária e índices. O SQL para igualar o destino abre no editor, sem executar e sem apagar nada. Fica no botão da lateral e no botão direito da tabela.
- **Rotinas**: o detalhe mostra em que etapa a abertura está (sessão no WTA, banco, WinThor Start e rotina). Se ela parar, aparece o motivo e "Como resolver", com o botão certo para cada caso.
- **Ambiente WinThor**: o assistente do ambiente local agora também instala o WinThor. Escolha a pasta compartilhada pelo time ou um zip dela: o Hub copia para C:\Winthor sem apagar nada, confere o que falta e deixa pronto o texto do chamado de ativação.

### Alterado
- **Banco de Dados**: a barra do editor cabe em uma linha. Em janela estreita, a conexão fica em cima e os botões menos usados viram só o ícone.
- **Banco de Dados**: o Explain Plan usa a seleção ou o comando sob o cursor, como o Executar. Antes ia o editor inteiro.
- **Busca rápida (Ctrl+K)**: abrir uma rotina por ela agora também confere o que a rotina exige do banco. Se faltar algo, aparece a mesma janela da tela Rotinas, com **Atualizar e abrir**, em qualquer tela do Hub.
- **Rotinas**: quando a rotina para em "Acesso não permitido" por falta da view de sessão, a ajuda mostra onde criá-la na rotina 500. Se o ID do banco não confere (PC-0060), ela orienta o chamado de ativação.
- **Rotinas**: quando a rotina não abre porque falta o Oracle Client de 32 bits, o Hub diz isso e traz o texto do chamado pronto para copiar.

### Corrigido
- **Banco de Dados**: no menu da coluna do resultado, ordenar do maior para o menor ordenava ao contrário.
- **Banco de Dados**: falha ao listar views, procedures e outros objetos aparecia como lista vazia. Agora mostra o erro e o botão de tentar de novo.
- **Banco de Dados**: no cadastro da conexão Oracle, o Modo Thick não desmarcava quando havia uma pasta informada.
- **Containers, grupos**: se o arquivo dos grupos não pudesse ser lido, a tela mostrava a lista vazia e o próximo salvar apagava todos. Agora o Hub diz qual arquivo não abriu e não grava nada por cima.
- **Containers, pasta de snapshots**: quando a pasta não pode ser salva, a tela avisa.
- **Busca rápida**: rotina que parava num aviso, ou sem a janela confirmada, não dizia nada. Agora o aviso aparece.
- **Rotinas**: a janela de programas fora do padrão `PCSISnnnn`, como o `PCINF000`, também é reconhecida, e a ajuda lembra de fechar a rotina parada antes de tentar de novo.
- **Objetos de banco (814)**: com o WTA fora do ar no meio da atualização, a mensagem diz isso em vez de "ainda pode estar atualizando".
- **Rotinas**: o Hub dizia "aberta" assim que o pedido era aceito, mesmo quando a rotina parava num aviso ou fechava em seguida. Agora ele confere o log do WinThor Start e a janela e, se faltar uma DLL, diz qual e traz o texto do chamado.
- **Rotinas**: abertura demorada não é mais dada como falha em 8 segundos. A espera agora vai até 55 segundos.
- **Objetos de banco (814)**: atualizações com mais de 5 minutos apareciam como falha com o WTA ainda trabalhando. Agora o Hub acompanha até 10 minutos e confere a versão no banco.
- **Salvar sem falha escondida**: consultas SQL salvas, webhooks de backup, perfis de deploy, atalhos de Rotinas e a opção "depois do print" das Evidências mudavam na tela mesmo quando a gravação falhava, e o valor antigo voltava depois. Agora o Hub diz que não salvou e por quê, e o formulário continua aberto.
- **API Studio, Evidências, servidores MCP e feedback**: a gravação espera quando outro programa está com o arquivo aberto, e uma queda no meio não deixa o arquivo pela metade.
- **Banco de Dados, excluir conexão**: tirar o backup agendado da conexão excluída não desfaz mais ajustes de backup feitos em outra tela.

### Segurança
- **Rotinas**: os dados da sessão, com token e senha do banco, não são mais escritos no log do Hub ao abrir uma rotina.

## [1.125.0] - 2026-12-24
### Adicionado
- **Conectar ao assistente**: em Configurações › Integrações & Tokens, um clique registra as ferramentas do Hub no VS Code, no IntelliJ (GitHub Copilot) ou no Claude Code. O Hub testa o servidor antes, guarda uma cópia do arquivo do VS Code e do IntelliJ e não mexe nos outros servidores. Dá para conectar em somente leitura.

### Alterado
- **Banco de Dados, janela da conexão**: Salvar, Cancelar e Testar Conexão ficam sempre à vista, junto do resultado do teste. Os campos foram reorganizados para rolar menos.
- **Listas laterais**: Servidores, Banco de Dados, API Studio e Git têm o mesmo topo: título, ações, "Nova" e, no canto direito, recolher. API Studio e Git também passam a recolher a lista.
- **Menu**: recolher o menu lateral foi para o topo, ao lado da versão, com o mesmo ícone das listas.

### Corrigido
- **Banco de Dados, salvar conexão**: quando outro programa estava com o arquivo de configurações aberto, a gravação falhava sem aviso: a tela mostrava o nome novo e o antigo voltava depois. Agora o Hub tenta de novo e, se não conseguir, diz que a conexão não foi salva.
- **Banco de Dados, conexão nova**: ao trocar o tipo, o nome sugerido acompanha. Antes, uma conexão PostgreSQL podia ficar salva como "Oracle Local".

## [1.124.1] - 2026-12-24
### Corrigido
- **Rotinas, Objetos de banco (814)**: atualizar um objeto falhava sempre com "HTTP 400", inclusive no botão **Atualizar e abrir**. O Hub agora envia o pedido no formato que o WTA espera.
- **Rotinas, Objetos de banco (814)**: quando o WTA recusa a atualização, a tela mostra o motivo e as dependências que faltam, em vez de só o código HTTP.

## [1.124.0] - 2026-12-24
### Adicionado
- **Banco de Dados, buscar no código:** a lupa na lateral procura um texto em procedures, functions, packages, triggers e views, e mostra as linhas em destaque. No botão direito da tabela, **Onde aparece no código...** responde quem mexe nela.
- **Banco de Dados, objetos inválidos (Oracle):** a lista mostra por que cada objeto não compila, com a linha do erro, e recompila os marcados na ordem certa, com progresso e botão de parar.
- **Banco de Dados**: comparar uma tabela ou um registro entre duas bases, ou entre duas filiais da mesma base. No botão direito, **Comparar com outra base ou filial...** mostra o que é diferente e o que falta em cada lado. Só lê os bancos.
- **Banco de Dados**: a partir da comparação, gerar o SQL que iguala o destino (aberto no editor, sem executar) e exportar as diferenças em CSV.
- **Banco de Dados**: botão direito (ou **⋯**) em qualquer tabela da lateral: ver dados, contar registros, inserir registro, gerar SELECT, INSERT, UPDATE ou DELETE com as colunas da tabela, e copiar nome, colunas ou DDL.
- **Banco de Dados**: formulário para inserir, editar ou duplicar um registro, com as colunas obrigatórias primeiro, busca de valores nas chaves estrangeiras e o comando à vista antes de gravar.
- **Banco de Dados**: erro do banco agora vem com **Copiar erro**, **Copiar erro e SQL** e **Como resolver**. No ORA-02291, por exemplo, mostra a tabela onde falta cadastrar e abre o formulário já preenchido.
- **Banco de Dados**: copiar a linha da grade como INSERT ou UPDATE e exportar o resultado como INSERTs.
- **Banco de Dados, importar CSV ou Excel:** no botão direito da tabela, **Importar CSV ou Excel...** liga as colunas pelo nome, confere todas as linhas e grava tudo ou nada. A linha que o banco recusar aparece com o número dela no arquivo e o motivo. Também dá para abrir os `INSERT` no editor.
- **Banco de Dados**: ir de um registro a outro pela grade. A seta na célula (ou o botão direito) abre em outra aba o cliente, o produto ou o pedido daquela linha, mesmo quando o banco não declara a chave estrangeira.
- **Banco de Dados**: **Ver tabelas que usam este valor**, no botão direito da célula, lista as tabelas ligadas àquele registro e abre as linhas dele em cada uma.
- **Banco de Dados**: tabelas favoritas no topo da lateral (estrela) e as últimas consultadas logo abaixo, guardadas por conexão.
- **Banco de Dados:** o cadastro da conexão ganhou o **Tempo limite das consultas**. O padrão é 60 segundos e vai até 30 minutos, para banco lento.
- **Banco de Dados, travas:** a aba **Travas** mostra qual sessão está segurando a tabela, quem espera por ela, há quanto tempo e o SQL de cada uma. Funciona com o comando do editor preso e avisa quando a trava é de uma aba do próprio Hub (Oracle e PostgreSQL).

### Alterado
- **Banco de Dados**: a lista de tabelas carrega sozinha ao escolher a conexão e se atualiza depois de um CREATE, ALTER ou DROP.
- **Banco de Dados**: clicar numa tabela já mostra os dados, sem apagar o que estava escrito no editor (nesse caso abre outra aba). Clicar numa coluna insere o nome onde está o cursor.
- **Banco de Dados**: a largura da lateral pode ser arrastada, e o texto de erros, histórico e DDL pode ser selecionado.
- **Banco de Dados**: a aba de consulta mostra o nome da tabela em vez de só um número.
- **MCP, nome do servidor**: os comandos e exemplos da Ajuda agora registram o servidor como `hub-manager`, o mesmo nome dos comandos `/mcp__hub-manager__...`. Quem já registrou como `dev-manager` continua funcionando. Para trocar no Claude Code, rode `claude mcp remove dev-manager --scope user` e registre de novo com o comando da Ajuda.
- **Ambiente Dev**: Subir, Parar e Reiniciar ficam no topo, as outras ações foram para o menu Perfil e há um único "Editar etapas".
- **Containers**: grupos se criam, sobem e param só no painel Grupos. Escolher um grupo no cabeçalho não liga mais nada sem querer.
- **Containers**: sem arquivo, o Docker Compose mostra só o botão "Escolher docker-compose.yml". As opções ganharam nome por extenso.
- **Containers**: os filtros dizem o que são (Estado, Tipo, Ordenar por), e a lista vazia explica o motivo conforme o Docker escolhido.
- **Containers**: as contagens só aparecem depois da primeira leitura, em vez de mostrar zero enquanto carrega.
- **Menu**: cada tela tem um nome só no menu, na busca, no título e na Ajuda. Os nomes antigos continuam valendo na busca.
- **Menu**: o grupo de Banco de Dados e Backups agora se chama "Dados".
- **Menu**: Início, Ajuda e Configurações ficam na barra lateral e não se repetem no topo.
- **Atualizar**: o botão do topo recarrega mais telas e diz quando só atualiza serviços e repositórios.
- **Ajuda**: os problemas comuns vêm logo no começo, há guias de Karaf, Ambiente WinThor e Backups, e a busca fica no topo.
- **Novidades**: "Instalada" marca a sua versão e "Mais recente" a última lançada, mesmo com a busca preenchida.
- **Configurações**: todas as seções têm o mesmo desenho, usam a largura da tela e têm nomes de campo mais curtos. O nome da tela, a busca e o menu ficam à esquerda; a seção começa no topo.
- **Configurações, Visão geral**: mostra primeiro o que falta, com o botão que resolve; o que está pronto cabe em uma linha.
- **Configurações, Navegação & aparência**: o tema vem primeiro e as prévias seguem o modo claro ou escuro escolhido.
- **Configurações, Uso & privacidade**: os relatórios de impacto, uso e IA ficam recolhidos, abaixo dos ajustes.
- **Configurações**: cada ajuste fica num lugar só. Conexões de banco, telemetria do Karaf, fontes de log e a sugestão depois do print são alteradas na própria tela, com um botão que leva até lá.
- **Configurações**: as portas vigiadas foram para "Ambiente de debug", junto de serviços e processos, e as rotinas do Azure DevOps para "WinThor & CCW".
- **Configurações, WinThor & CCW**: o portal WTA tem um endereço só. Se a porta que você usava for outra, ela é mantida e a tela avisa. Escolher outro ambiente em WinThor leva o portal junto.
- **Configurações, IA & LLM**: "Usar este" escolhe o motor e "Disponível" liga ou desliga. A tela mostra quando a chave já está salva.
- **Configurações**: importar um arquivo, remover um motor de IA e remover um servidor MCP pedem confirmação.
- **Documentação**: "Gerenciar fontes" ficou só com Pastas e Git e Confluence e Jira. Ao fechar, os documentos se atualizam uma vez só.
- **Documentação**: o trabalho de "A partir do código" continua lá quando você troca de área, e mapear de novo pergunta antes de descartar o que você editou.
- **Backups**: a tela avisa quando há alterações não salvas, e a frequência do agendamento é escolhida em uma lista.
- **API Studio**: trocar de requisição com alterações não salvas pede confirmação. "Usar no Validador Regressivo" copia o JSON para você colar lá.
- **Git**: "Sincronizar todos" virou "Reler repositórios", porque só lê as pastas deste computador. Stash e Pop viraram "Guardar alterações" e "Recuperar".
- **Rotinas (CCW)**: a Árvore CCW usa o cookie salvo nas Configurações. Restaurar ou excluir uma cópia pede confirmação com o nome do arquivo.
- **Serviços (801)**: a tela segue o endereço do WTA das Configurações e avisa quando está usando outro, com "Voltar ao padrão".
- **Servidores**: a tela ganhou o mesmo cabeçalho das outras, e as opções da gravação ficaram em "Opções de gravação". Sem nenhum cadastro, ela convida a criar a primeira conexão.
- **Rotinas**: o aviso de WTA fora do ar ocupa uma linha só e, sem rotina na pasta, a lista usa a largura toda.
- **Deploy**: o botão principal diz quantas etapas vão rodar, como "Executar 2 etapas", e fica desligado quando nenhuma está marcada.
- **Deploy**: cada etapa tem uma única caixa, "Incluir na execução do perfil", e a lista tem um "Marcar todas". Uma etapa que falha mostra o motivo embaixo do nome.
- **Deploy**: na cadeia multi-módulos, "Instalar a última camada no Karaf" vale para o projeto que estiver por último, mesmo depois de reordenar.
- **Deploy**: Histórico e Karaf viraram ícones no topo, e a descrição do perfil foi para o cartão das etapas.
- **Karaf**: os botões de iniciar agora são "Iniciar Karaf" e "Iniciar em outra janela", e os diagnósticos ficaram só com o que não se faz em Bundles.
- **Karaf**: em Bundles, a barra de seleção avisa quantos itens marcados estão escondidos pelo filtro.
- **Logs**: os arquivos abertos ficam numa barra só, e cadastrar, trocar ou remover um arquivo é feito na própria tela.
- **Logs**: zerar o arquivo e remover da lista pedem confirmação com o nome do arquivo e o que acontece.
- **APM & Traces**: as abas agora são "Visão geral" e "Traces", e os controles de lentidão viraram um só: "Mais lentos primeiro", com faixas de duração clicáveis.
- **APM & Traces**: o agente do Karaf é ligado em "Como conectar", dentro da tela.
- **Rastreio de Integração**: o relatório de erros saiu das Configurações e fica no Monitor do WSH, em "Erros mais frequentes".
- **Rastreio de Integração**: sem o Oracle do WSH, a tela mostra uma orientação só, com o botão "Escolher conexão".
- **Rastreio de Integração**: quando a busca por erros não acha nada, o botão "Ver todos os status" refaz a busca.
- **Configurações, Qualidade**: o cadastro de fontes de teste saiu, porque nenhuma tela usava. O que já estava salvo não foi apagado.
- **Validador Regressivo**: menos botões e os mesmos nomes em toda a tela. "Usar este" volta com o template escolhido, e a descrição e o JSON de exemplo podem ser editados.
- **TAUT**: o projeto aparece em uma linha, e as ações são "Rodar sem abrir janela", "Abrir Cypress" e "Gerar roteiro".
- **Test Runners e TAUT**: o mesmo console e o mesmo resumo nas duas telas. Interromper pede confirmação.
- **Homologação**: restaurar os exemplos só aparece com a matriz vazia, e a tela não mostra mais uma sincronização que não existe.

### Corrigido
- **Banco de Dados (PostgreSQL):** coluna do tipo `interval` aparecia como `{"days":1}`, e o INSERT copiado dela não rodava. Agora aparece como no banco.
- **Copiar**: no aplicativo instalado, vários botões de copiar (entre eles o do DDL) não copiavam nem avisavam. Agora copiam e, se falhar, dizem.
- **Banco de Dados**: **Aplicar** na grade executava de novo todo o texto do editor, que já podia ser outro comando. Agora repete só a consulta da grade.
- **Banco de Dados**: em janelas menores o botão **Executar** ficava fora da tela. Agora a barra quebra em linhas.
- **Banco de Dados (Oracle):** se a rede ou a VPN caía no meio de uma consulta, o Hub esperava para sempre e as tabelas, o assistente e o que mais usasse a conexão ficavam travados. Agora ele desiste no tempo limite, avisa o motivo e abre outra conexão.
- **Banco de Dados (PostgreSQL e MySQL):** a aba do editor cortava a consulta aos 60 segundos. Agora ela só para no **Cancelar**, como no Oracle.
- **Banco de Dados (MySQL):** a consulta que passava do limite continuava rodando no servidor e segurava as outras telas. Agora ela é interrompida.
- **Banco de Dados (PostgreSQL):** quando o banco reiniciava ou encerrava uma conexão parada, o Hub no modo Web e o MCP caíam junto. Agora a próxima consulta abre outra conexão.
- **Banco de Dados (MySQL 8):** conectar sem SSL mostrava um aviso do driver em inglês. Agora a mensagem diz para marcar **Usar SSL/TLS na conexão**.
- **Banco de Dados**: tabelas com mais de 300 colunas, como PCPRODUT e PCCLIENT, vinham cortadas na lista de colunas, no formulário de registro e nos modelos de SQL. Agora vêm completas.
- **Ambiente WinThor**: "Excluir distro" e "Desligar distro" agora pedem confirmação e dizem o que se perde.
- **Containers**: derrubar um compose pede confirmação, e apagar os volumes vale só para aquela vez.
- **Containers**: parar um grupo troca para a distro dele e desliga na ordem inversa, com o banco por último.
- **Ambiente Dev**: o estado de cada etapa é o mesmo na trilha e nos cartões, e "Estado desconhecido" aparece quando não deu para verificar.
- **Ambiente Dev**: a porta do Karaf escolhida na etapa é mantida ao salvar e usada ao iniciar.
- **Ambiente Dev**: quando salvar o perfil, parar um serviço ou encerrar um processo falha, a tela mostra o erro.
- **Avisos**: confirmações e mensagens de erro aparecem sempre na frente das janelas, sem ficar sob o cartão de atualização.
- **Busca rápida**: Enter abre o item certo, escolher um repositório já o seleciona no Git e falha ao abrir rotina mostra o erro.
- **Integrações**: Jira e Confluence mostram o estado do token cadastrado, e o botão leva à seção certa.
- **Tour**: rever o tour não apaga as suas escolhas nem muda de tela.
- **Papel QA**: a ordem das telas de Qualidade no menu não muda mais; as recomendadas só ganham destaque.
- **Configurações**: salvar não desfaz mais o que você mudou em outras telas.
- **Configurações, Integração**: as camadas cadastradas não somem mais quando outra configuração é salva.
- **Configurações**: se a leitura falhar, a tela mostra o erro em vez de valores padrão.
- **Configurações**: os campos não voltam ao padrão enquanto você digita, listas esvaziadas continuam vazias e "Descartar" desfaz tudo.
- **Configurações, Karaf**: com o Karaf em container, a tela não cobra mais a pasta no Windows.
- **Configurações, WinThor & CCW**: a versão do WinThor não vira mais 30 sozinha.
- **API Studio**: quando as coleções não abrem, a tela mostra o motivo em vez de uma lista vazia.
- **API Studio**: um arquivo de ambientes com defeito não é mais trocado pelo ambiente padrão: a tela mostra o motivo e o arquivo fica como está.
- **API Studio**: o que você digita enquanto a requisição é salva não se perde.
- **Documentação**: falha ao salvar um destino de envio aparece na tela.
- **Backups**: falha ao ler a pasta ou o histórico mostra o motivo em vez de dizer que não há backups.
- **Documentação**: com "Atualizar sozinho" ligado, uma pasta adicionada depois também passa a ser acompanhada.
- **Documentação**: a busca mostra o texto que você buscou, avisa quando falha e oferece "Tentar de novo".
- **Documentação**: remover pasta, Confluence, Jira ou destino de envio pede confirmação com o nome.
- **Documentação**: listas numeradas interrompidas por um código continuam no número certo.
- **Git**: quando o git falha, a tela mostra o motivo em vez de dizer que não há nada pendente. Trocar de repositório não mostra mais os arquivos nem a mensagem de commit do anterior.
- **Git**: a branch de destino do Pull Request segue as Configurações até você escolher outra.
- **Git**: a busca de tarefas diz se não achou nada, se falta configurar o Jira ou o Azure DevOps, ou por que falhou.
- **Git**: o commit de um repositório que ainda está sendo enviado não fecha mais a janela de commit aberta para outro.
- **Serviços (801)**: ao instalar pelo console, o plano mostra como destino o Karaf das Configurações, e não o endereço do WTA.
- **Avisos**: as mensagens de erro citam o nome atual das seções das Configurações.
- **Rotinas**: a lista diz se a pasta não foi configurada, não existe mais ou está vazia, com um botão para resolver.
- **Servidores**: falha ao carregar não aparece mais como lista vazia, e clicar em um servidor destaca o servidor certo.
- **Servidores**: em uma conexão rápida que falhou, "Abrir no Windows" não fazia nada. Agora o botão é "Salvar conexão".
- **Deploy**: executar uma cadeia recém-criada podia rodar o perfil que estava aberto antes dela.
- **Deploy**: a cadeia instalava no Karaf sempre a versão 1.0.0-SNAPSHOT. Agora usa a versão do pom.xml do projeto e registra o repositório antes de instalar.
- **Karaf**: o erro de uma ação em Bundles sumia em segundos. Agora fica na tela, e o que falhou continua selecionado.
- **Karaf**: desinstalar uma feature pelo Catálogo mostra o mesmo aviso de impacto da lista de instaladas.
- **Karaf**: uma falha ao ler histórico, detalhes ou features aparece como erro, e não mais como lista vazia.
- **Logs**: linhas que chegavam com o console pausado não se perdem mais.
- **Logs**: quando o arquivo é trocado por um novo com o mesmo nome, o novo é lido desde a primeira linha.
- **APM & Traces**: a tela aberta com milhares de traces ficou mais leve.
- **APM & Traces**: a contagem das faixas de duração bate com a lista, e falha ao carregar aparece como erro, não como lista vazia.
- **Rastreio de Integração**: falha ao ler os fluxos ou o histórico aparece com o motivo, não como lista vazia.
- **Jira & Zephyr**: trocar de issue não leva mais o nome do ciclo nem os casos da anterior. É preciso carregar o projeto de novo, e remover um caso preenchido pede confirmação.
- **Validador Regressivo**: o token da busca de payload não fica mais salvo, a lista mostra só bancos Oracle e o template padrão excluído não volta.
- **Test Runners**: os runners de exemplo não voltam depois de excluídos, e abrir um log do histórico não se mistura com a execução atual.
- **Test Runners e TAUT**: interromper termina a execução mesmo quando um processo do teste fica para trás.
- **Cenários**: falha ao ler, baixar ou apagar o histórico mostra o erro, em vez de uma lista vazia.
- **TAUT e Jira & Zephyr**: sem projeto ou servidor, a tela mostra no centro o que falta e o botão para resolver.
- **TAUT**: se o Cypress não abrir, a tela avisa e não mostra o resultado da execução anterior.
- **Qualidade**: quando uma lista não carrega, a tela mostra o erro e "Tentar de novo". "Copiado" só aparece quando o texto foi mesmo copiado.

## [1.123.0] - 2026-12-24
### Adicionado
- **Documento de Spike**: em **Evidências → Spikes**, o resultado de um estudo vira um documento padrão em PDF ou HTML. O veredito e a conclusão em uma frase saem logo depois da capa, antes das análises, junto com as dúvidas da issue e o que precisa de decisão do PO e do SME.
- **Achados com grau de prova**: cada achado diz se foi comprovado no banco, visto só na API, lido no código ou ainda não verificado, e aponta as evidências da sessão que o sustentam.
- **Criação pela issue**: informando a issue, o título, a descrição e as horas previstas e gastas vêm do Jira.
- **Logo e rodapé do documento**: em **Configurações → Qualidade → Documento de Spike**, cada pessoa informa a imagem do logo e o texto do rodapé, que ficam só na máquina dela.
- **Publicar o Spike no Jira**: o PDF e os anexos marcados (auditorias, payloads) vão para a issue depois de uma prévia. O comentário é escolhido na hora: resumo da conclusão inteiro, só o veredito com a frase, ou nenhum, e o texto pode ser editado. Com seção obrigatória vazia, a publicação é barrada e a prévia diz o que falta.
- **Spike pelo assistente (MCP)**: o roteiro `documento_spike` lê a issue e o material do estudo, registra as evidências e monta o rascunho do documento. A revisão, o PDF e a publicação no Jira continuam com você, na tela.

### Corrigido
- **Rotinas, Objetos de banco (814)**: a confirmação mostrava `00.00.00.000` quando o objeto ainda não existia no banco. Agora mostra "não instalado", como na lista.

## [1.122.0] - 2026-12-23
### Adicionado
- **Rotinas, Serviços (801)**: os serviços do Karaf do WTA agora ficam na tela Rotinas, um por linha, com a versão instalada e a de destino. Antes de instalar, o Hub mostra as dependências que vão junto e bloqueia quando nenhuma versão atende. Depois, consulta o WTA de novo para confirmar se a versão mudou.
- **Rotinas**: botão para conferir o que uma rotina exige do banco sem precisar abri-la.

### Alterado
- **Rotinas**: a tela passa a ter três áreas, Rotinas, Objetos de banco (814) e Serviços (801), com a lista à esquerda e o detalhe à direita. Trocar a versão de uma rotina (CCW, Azure, arquivo ou histórico) fica no detalhe dela. Atalhos abre pelo botão no topo.
- **Karaf & OSGi e Deploy**: o catálogo da 801 agora leva para Rotinas, Serviços (801).
- **Serviços (801)**: a instalação passa a usar a API do WTA por padrão e sempre pede confirmação. O Console Karaf continua como opção.

### Corrigido
- **Serviços (801)**: pelo Console Karaf, o Hub podia registrar o repositório de outra versão do mesmo serviço.

## [1.121.0] - 2026-12-23
### Adicionado
- **Abrir rotina**: o Hub confere no WTA os objetos de banco que a rotina exige, a mesma lista do aviso "É necessário
  atualizar as rotinas abaixo". Se faltar algo, mostra só esses objetos, com a versão instalada e a exigida, e o botão
  **Atualizar e abrir**.

### Alterado
- **Baixar e atualizar rotinas**: a janela ficou bem mais larga e todas as abas aparecem sem rolar para o lado. Na aba
  Azure, o pedido fica à esquerda e as releases e builds encontradas à direita.

### Corrigido
- **Rotina 814**: a tela mostrava sempre os mesmos dois objetos de banco, mesmo quando o WinThor pedia outros. Agora ela
  serve para procurar qualquer objeto do WTA, por um ou vários nomes, e escolher o que atualizar.
- **Rotina 814**: depois de atualizar, o Hub confere no WTA se a versão instalada mudou e avisa quando não mudou.

## [1.120.0] - 2026-12-23
### Adicionado
- **Abas de páginas abertas**: cada página aberta ganha uma aba abaixo do cabeçalho, para alternar com um clique. Ctrl+clique no menu abre em outra aba sem sair da atual; o × ou a rodinha do mouse fecham; o botão direito fecha as outras ou as da direita; arraste para reordenar. As que não cabem ficam em **+N telas**. Fechar a aba não apaga o que estava na página.
- **API Studio → Editor Swagger**: um editor no estilo do editor.swagger.io dentro do Hub. Cole um Swagger 2.0 ou OpenAPI 3 (JSON ou YAML), abra um arquivo ou importe por URL, e a documentação aparece ao lado, com os erros apontados na linha. **Executar** chama a API pelo próprio Hub (sem bloqueio de CORS), usando as variáveis e o token do ambiente, e **Copiar cURL** leva a mesma chamada para o terminal.

### Alterado
- **Abertura nova: o Hub se monta na sua frente**: em vez do logo no centro, a abertura mostra o Hub como um conjunto de cubos, um por área do app. Cada cubo ganha a cor do tema quando a área fica pronta, com o nome ao lado, e no fim o conjunto pousa na tela de início e vira os seus atalhos. Dura o mesmo tempo de antes e o `Esc` continua pulando.
- **Tela de início redesenhada**: os módulos mais usados na semana viram uma colmeia de cubos, cada um abrindo a sua aba; a hora aparece em destaque, com o clima ao lado; e o dia fica num painel só, à direita. Em **Ambientes**, cada ambiente WinThor é uma torre de cubos, um andar por container (banco, WTA e WSH), verde quando está rodando. Em janela estreita os atalhos viram uma lista.
- **Menu lateral com grupos que abrem e fecham**: Infraestrutura, Observabilidade, Banco de Dados, Desenvolvimento e Qualidade viraram pastas. O grupo da página em que você está abre sozinho, o de Favoritos já vem aberto e o que você abrir ou fechar fica salvo. Com o menu recolhido aparece um ícone por grupo, e clicar nele abre o menu já naquele grupo.
- **Integrações e Configurações** ficam fixas no pé do menu, sempre à vista, e a página ativa ganhou destaque na cor do tema.

### Corrigido
- **Painel web: tela sem carregar fora de `localhost:3000`**: ao abrir o painel por IP, nome da máquina ou outra porta, o CSS e o JavaScript voltavam com erro 403. Agora o próprio endereço do painel é aceito (fora de `localhost`, só com `API_KEY` definida), sem precisar de `ALLOWED_ORIGINS`.

### Segurança
- **Painel web: chave de API testada pelo WebSocket**: errar a chave na conexão em tempo real não contava para o bloqueio de tentativas, só nas rotas REST. Agora os dois dividem o mesmo limite, e um acerto no meio não devolve tentativas a quem está errando (atrás de NAT ou do Docker todos chegam com o mesmo IP).
- **Painel web: proteção contra clickjacking**: outra página não consegue mais abrir o painel dentro de um iframe. As respostas também deixaram de anunciar o Express e as da API não ficam em cache.
- **Painel web: aviso de chave fraca**: ao subir exposto na rede com uma `API_KEY` curta ou repetitiva, o servidor avisa no log e sugere como gerar uma forte.
- **Script injetado não roda na interface**: o app empacotado e o painel web só executam os scripts que saíram do build. Antes, HTML injetado num texto exibido (log, resposta de API, documento) poderia rodar com acesso às funções do Hub.
- **Janela do app só abre a própria interface**: arrastar um arquivo `.html` para a janela não o carrega mais com acesso às funções do Hub.
- **Dependências**: `mysql2` (injeção de SQL), `ws` (queda por consumo de memória), `electron-updater` e `hono` atualizados para as versões corrigidas.
- **Imagem Docker**: `config.json`, chaves e pastas de dados locais ficam fora do contexto de build.

## [1.119.0] - 2026-12-23
### Adicionado
- **TestComplete: passo a passo dos cenários**: informe a pasta do projeto em **Configurações** e veja como reproduzir à mão cada cenário, com os SQLs de antes, as teclas e os campos, os valores esperados no banco e os comandos para voltar ao normal. O Hub só lê os arquivos do projeto e nunca executa comandos que alteram o banco.
- **TestComplete: biblioteca e roteiro**: a lista de cenários mostra passos, tabelas conferidas e quem altera o banco, com busca por tabela ou planilha e filtros por rotina, projeto e pasta do plano. Marque vários e veja o roteiro na ordem que quiser.
- **TestComplete: exportar o passo a passo**: salve o cenário ou o roteiro em HTML (abre sem internet e imprime em PDF) ou em Markdown, com os nomes de campo e os valores que você ajustou.
- **TestComplete: rodar e comparar**: ligue o banco do projeto a uma conexão Oracle ou PostgreSQL do Hub e, na conferência do cenário, rode o SELECT e veja esperado x obtido, campo a campo. Só consultas, quando você clica.
- **TestComplete: da falha ao passo a passo**: em cada cenário com falha de um log, **Ver passo a passo** abre o cenário do projeto para reproduzir à mão. O Hub pergunta a rotina da suíte uma vez só.

## [1.118.1] - 2026-12-23
### Corrigido
- **Ambiente WinThor**: "Abrir o portal do WTA" levava a uma página 404. Agora abre o endereço certo, no ambiente local e no Docker.
- **Ambiente WinThor**: Subir WinThor, no ambiente local, espera o login do WTA responder antes de ligar o WSH. Antes bastava a porta abrir, e o WSH subia cedo demais.
- **Ambiente WinThor**: parar o WTA local espera até 4 minutos antes de dizer que não parou; eram 90 segundos.

## [1.118.0] - 2026-12-23
### Adicionado
- **Ambiente WinThor → Docker**: ao subir um ambiente, o Hub reconhece quando o WTA travou na subida e o reinicia sozinho, até 2 vezes. Em Verificar ambiente, essa causa aparece com o botão de reiniciar.
- **Servidores (RDP): recolher a lista de conexões**: **Recolher lista**, no rodapé da lista, a troca por uma faixa estreita e deixa mais espaço para a sessão. Cada servidor aparece com a sigla do nome e o estado da conexão; clicar seleciona e duplo clique conecta. A escolha fica salva neste computador.
- **TestComplete**: tela nova em Qualidade que lê os logs `.mht` do TestComplete. Com um log, mostra a aprovação, o resultado por área, onde as falhas se concentram, os campos com valor diferente do esperado e a lista de cenários com falha. Com dois ou mais, mostra também a evolução e o que passou a falhar ou a aprovar entre as execuções.
- **TestComplete**: botão **Exportar** no resultado, em HTML, Markdown e JSON. O HTML é um arquivo só e abre sem internet. O relatório leva todas as execuções lidas, o que mudou entre elas, as causas e a lista completa de falhas, na pasta dos logs ou em outra, e o Hub pergunta antes de substituir um arquivo.
- **TestComplete**: **Comparações recentes** na tela de escolha, com os 20 últimos resultados. Reabre sem ler os logs de novo, mesmo que o `.mht` tenha saído do lugar, e **Apagar todas** limpa a lista.
- **TestComplete**: **Abrir log completo** mostra no navegador o log original de cada execução, com as mensagens e as telas capturadas pelo TestComplete, só nesta máquina.

### Alterado
- **Documentação reorganizada, de oito áreas para quatro**: **Documentos** (ler, buscar, adicionar pasta), **Perguntar** (o único lugar com IA), **Escrever** (a partir de uma issue ou do código) e **Código × TDN** (resumo, ligar páginas e divergências). Fontes & índice virou **Configurar**, no rodapé do menu. Nenhuma função saiu.
- **Documentação: Perguntar começa pelos seus documentos**: a escolha entre **Meus documentos** e **Base compartilhada** fica no alto da tela, e o Hub lembra a última. Dá para copiar a resposta, perguntar de novo e ler a fonte no próprio Hub.
- **Documentação: Código × TDN com uma carga só**: Resumo, Ligar páginas e Divergências usam os mesmos dados e mudam juntas depois de importar. Sem a base compartilhada, aparece um aviso só, com o botão para conectar.
- **Documentação: Escrever e Configurar usam a largura da tela**: na issue, situação e solução ficam lado a lado. Em Configurar, as fontes ficam à esquerda, e a busca e a IA à direita, com os detalhes técnicos recolhidos.
- **Documentação sem documentos**: a tela diz o próximo passo e traz o botão dele, em vez de apontar para um botão que não estava ali.
- **Ambientes WinThor em largura total**: o assistente ocupa a janela, sem a coluna estreita no meio. Em telas
  largas, o **Início** mostra os ambientes com as tarefas ao lado; **Nova versão**, o formulário com **Antes de
  criar** ao lado; **Montar do zero**, a etapa da vez com as próximas ao lado; e **Verificar**, o estado com o log
  na altura da janela. Em telas menores, continua tudo empilhado.
- **Ambiente WinThor → Docker**: quando o WTA parou e o Hub não sabe quem o encerrou, a verificação agora mostra se aquela subida já tinha falhado no banco e o que conferir antes de ligar de novo.
- **Ambiente WinThor**: a tela começa pela escolha entre Ambiente local (Windows), Ambiente Docker ou Ver os dois, com o estado de cada um. Cada ambiente tem o próprio painel, com as ações e o próximo passo.
- **Assistente do ambiente local**: mostra as etapas em ordem, quem faz cada uma e o link para a seção do guia. Também confere os serviços da rotina 801 e a mensageria (Artemis) do WTA.
- **Assistente do ambiente local**: avisa quando o login do WTA não responde, com o botão que abre a configuração inicial, e instala os serviços da rotina 801 que faltam (2650, config e o 2660, opcional).
- **Assistente do ambiente local**: confere se o certificado sp01-ZEUS-CA está no Java do WSH e, se faltar ou estiver vencido, mostra o comando para importar.
- **Central de Ajuda**: o guia de montagem do ambiente WinThor explica como instalar o WTA e o WSH pelo Hub e o que fazer quando o WTA abre mas o login dá 404.

### Corrigido
- **Documentação: PDF, Word, Confluence e Jira abrem no leitor**: PDF e Word aparecem como texto legível. Páginas do Confluence e issues do Jira, que apareciam vazias, são lidas da origem.
- **Documentação: documento que não abre não aparece mais como vazio**: o leitor diz que não conseguiu ler e o que fazer. No Hub pelo navegador, pasta escrita com `/` também abre.
- **Ambiente WinThor → Docker**: a verificação do ambiente espera até 2 minutos pela leitura dos logs, em vez de desistir com 1 minuto quando o log do WTA é grande.
- **Ambiente WinThor → Docker**: ligar ou reiniciar um container pelo Hub espera até 5 minutos. Antes, um Docker lento aparecia como falha com o container ainda ligando.
- **Ambiente WinThor → Docker**: quando o WTA não termina de subir, o Hub avisa que pode ser preciso reiniciar mais de uma vez e aponta o módulo que falhou por estar em versão que não combina com os outros.
- **Ambiente WinThor → Docker**: com o login do WTA respondendo, um módulo atrasado no log aparece como aviso. Antes a verificação dizia que o login não subia.
- **Ambiente WinThor → Docker**: ao subir um ambiente, o Hub dá até 10 minutos para o WTA responder e mais 8 para o login. Antes desistia em 6 minutos no total.
- **Karaf em container**: o console do Karaf, a lista de features na atualização do WSH e o ensaio da Nova versão falhavam com "java command not found" em imagens do WTA sem Java no caminho. Agora usam o JDK do próprio WTA.
- **Ambiente WinThor**: com o banco em container ou em outro servidor, o ambiente local aparecia como "banco não instalado". Agora o Hub confere o banco que o WTA usa e não liga o WTA se ele não responder.
- **Rotina 801**: em "API WTA", registrar repositórios instalava os pacotes. Agora o Hub avisa que só o Console Karaf registra sem instalar.
- **Documentação: PDF sumia no aplicativo instalado**: arquivos `.pdf` das pastas e anexos em PDF do Confluence ficavam fora da lista e da busca, sem aviso. Clique em **Atualizar** para incluí-los.
- **Instalação do WTA sem telas** (Ambiente WinThor → Local): o banco é conferido antes de baixar os 420 MB do instalador, e não depois.
- **Instalação do WTA sem telas**: se já existe um JDK do WinThor que não é o Java 8, o Hub avisa e não instala, em vez de deixar o WTA falhar na subida.
- **Instalação do WTA sem telas**: o endereço do WTA também é acertado em banco identificado por SID. Quando o ajuste falha, o resultado mostra o motivo e o que trocar, sem reiniciar o serviço à toa.
- **Ambiente WinThor → Local**: uma falha do PowerShell ao ler os serviços aparece como erro, e não mais como "nenhum serviço instalado". A tela também atualiza mais rápido quando o banco do WSH está fora.
- **Conexão Oracle por SID**: não conectava em nenhuma tela do Hub (erro NJS-515). Agora conecta.
- **Ambiente WinThor → Local**: o Hub dizia que o banco do WSH não respondia mesmo com ele no ar, quando o próprio WSH tinha regravado o `dbConfig.properties`.

### Segurança
- **Ambiente WinThor → Local**: usuário e senha embutidos na URL do banco do WSH podiam aparecer na tela quando o WSH tinha regravado o arquivo. Agora são sempre descartados.

## [1.117.0] - 2026-12-22
### Adicionado
- **Documentação: botão Atualizar na Biblioteca**: procura arquivos novos, alterados ou apagados nas suas fontes e refaz a lista na hora. Só o que mudou é processado. Ao lado aparece há quanto tempo o índice foi atualizado.
- **Evidências: esperado x obtido na prova de SQL**: cole em **Resultado esperado** o cabeçalho e as linhas copiados do Excel. O Hub compara com o resultado da consulta, coluna a coluna, aprova ou reprova o passo e mostra no relatório cada valor diferente em vermelho, com o que era esperado.

### Alterado
- **Evidências: relatório mais fácil de ler**: o resultado de SQL sai em tabela, dividida em partes quando tem muitas colunas para caber no PDF. Os passos são numerados, cada tipo de prova tem a sua cor e, no HTML, a consulta e a requisição têm botão **copiar**.
- **Jira & Zephyr em largura total**: a tela deixou de ser uma coluna estreita. Em **Prompt para o Copilot**, os dados ficam à esquerda e o prompt com o envio à direita. Em **Publicar no Zephyr**, os casos ocupam a área principal, e a publicação e o ciclo ficam sempre à vista, ao lado.
- **Suporte e feedback num lugar só**: chamado e feedback viraram uma tela maior, em **Suporte e feedback**, no fim do menu lateral e no Ctrl+K. Os ícones de boia e balão saíram do cabeçalho; o balão continua só em janela estreita.
- **Feedback chega a quem mantém o Hub**: antes ficava só na sua máquina. Agora também vai para o Google Chat, sem o seu nome, a não ser que você marque **Quero me identificar**.
- **Seu nome já vem preenchido**: o formulário sugere o nome e o e-mail do Git da máquina, e você pode trocar antes de enviar.
- **Recarregar do topo vale para a tela aberta**: além de serviços e repositórios, o botão (e o **Recarregar esta tela** do `Ctrl+K`) relê os dados de Documentação, Docker, WinThor, Rotinas, APM e Integrações.

### Corrigido
- **Documentação: lista parada depois da reindexação automática**: com **Reindexar sozinho quando um arquivo mudar** ligado, o aviso aparecia, mas a lista só mudava ao reabrir o Hub.

## [1.116.0] - 2026-12-22
### Adicionado
- **Jira & Zephyr: criar casos e ciclos pelo Hub**: a aba **Publicar no Zephyr** cria os casos de teste de uma issue e o ciclo pelo servidor MCP do Zephyr, com as pastas, as prioridades e os campos que o projeto exige. **Sugerir casos com IA** é opcional e só preenche o rascunho.
- **Confirmação dos servidores MCP no Hub**: quando um servidor pede autorização, o Hub mostra o que será feito e as opções do próprio servidor, sem nada pré-marcado. Sem a sua resposta, nada é gravado.
- **Guia Casos e ciclos no Zephyr**: a Central de Ajuda, em **Guias passo a passo**, explica a preparação, a publicação, o ciclo e os erros mais comuns. A própria tela ganhou **Como funciona**, com atalho para a ajuda e para cadastrar o servidor.
- **Abrir chamado**: o botão de boia no cabeçalho envia um erro, dúvida ou sugestão direto para quem mantém o Hub, pelo Google Chat. A tela em que você está já vem escolhida, a versão do Hub vai junto se você deixar marcado, e no fim aparece um protocolo.
- **Documentação: gerar para o TDN**: informe a chave da issue e o Hub monta título, situação/requisito, solução e rótulos, cada um editável e com botão de copiar. O título sai no padrão do time sem usar IA; os textos usam a IA ligada no Hub, só com o que está na issue. Também abre pelo botão **Gerar documentação TDN** em Testar pela issue. O Hub não publica no TDN.

## [1.115.1] - 2026-12-22
### Corrigido
- **Servidores (RDP): escolher onde salvar a gravação**: a escolha de pasta do Windows podia ficar escondida atrás da sessão, com o Hub parado à espera dela. Agora a sessão some enquanto a escolha está aberta (também ao importar `.rdp`). O botão das opções passou a mostrar o texto **Onde salvar**, e **Escolher pasta…** virou botão, também em Evidências.

## [1.115.0] - 2026-12-22
### Adicionado
- **Testar pela issue: instalar junto as outras rotinas citadas**: quando a issue, as subtarefas ou as vinculadas citam outra rotina no mesmo ciclo, a etapa Versão avisa de onde ela veio e deixa instalar junto ou separado. Nada vem marcado, e o Hub mostra o que será substituído antes de instalar.
- **Servidores (RDP): opções por servidor**: o cadastro ganhou **Opções avançadas**, com área de transferência, impressoras e unidades de disco na sessão, áudio do servidor, onde valem Alt+Tab e a tecla Windows, e o que fazer se a identidade do servidor não for confirmada. Valem na aba do Hub e ao abrir pelo Windows. Unidades de disco vêm desligadas.
- **Servidores (RDP): conexão rápida**: o botão de raio na lista abre um servidor numa aba sem cadastrar (aceita `servidor:porta` e `DOMÍNIO\usuário`). **Salvar conexão**, na barra de abas, guarda na lista se você quiser.
- **Servidores (RDP): importar e exportar `.rdp`**: **Importar arquivo .rdp** preenche o cadastro a partir de um arquivo do Windows, para conferir e salvar; **Exportar .rdp**, ao editar, gera o arquivo sem a senha.
- **Servidores (RDP): `DOMÍNIO\usuário` no campo Usuário**: colar o login completo preenche o domínio sozinho.

### Alterado
- **Tela de início com novo visual**: a hora, a saudação, o **Voltar ao Hub** e o descanso ficam numa barra à esquerda, e os cartões à direita passam a ser independentes, com espaço entre eles. **Sua semana** separa os números do gráfico, **Este PC** muda de cor acima de 75% e de 90% de uso, e a pergunta sobre o tempo que você levava à mão ganhou destaque. A partir de 1280x720 cabe tudo sem rolar.
- **Servidores (RDP): aviso quando o servidor não é confirmado**: a sessão na aba do Hub conectava sem avisar quando o certificado do servidor não conferia. Agora avisa e pergunta, como o Área de Trabalho Remota do Windows; servidores com certificado próprio passam a mostrar o aviso na primeira conexão. Dá para mudar por servidor em **Opções avançadas**.

### Corrigido
- **Validação de Cenários: execução que sumia do histórico**: cerca de 1 em cada 3.000 execuções não era guardada, porque a proteção de dados pessoais confundia o identificador interno com um telefone. Agora toda execução entra no histórico.
- **Meu uso: cenário que nem rodou contava como sucesso**: um cenário de API inválido ou não encontrado somava um uso e aumentava o tempo economizado. Agora conta como falha. Pelo navegador e pela API do Hub, as ações que respondem com erro também deixam de contar como sucesso. O que já foi contado não muda.

## [1.114.0] - 2026-12-22
### Adicionado
- **Zephyr usa o token do Jira como reserva**: no Jira da empresa o token é o mesmo. Se o Zephyr estiver sem token, ou o dele for recusado, o Hub tenta o do Jira, só quando é o mesmo servidor.
- **Atalho para configurar os tokens**: a falta ou a recusa do token do Zephyr mostra **Abrir Integrações & Tokens** em Testar pela issue e em Evidências. Em Configurações, os cartões do Jira e do Zephyr explicam onde pegar o token e têm **Criar token no Jira**.

### Corrigido
- **Configurações: corrigir a URL não apaga mais o token**: mudar só o caminho (ex.: acrescentar `/rest/atm/1.0`) mantém o token salvo. Trocar o servidor continua apagando, por segurança, e agora a tela avisa.
- **Zephyr: basta o endereço do Jira**: com a URL sem o final `/rest/atm/1.0`, toda busca e envio do Zephyr falhava com "Unexpected token '<'", porque o Jira devolvia a tela de login. O Hub agora completa o endereço, inclusive quando é o link copiado de uma tela do Jira.
- **Zephyr: página da web no lugar dos dados**: quando o servidor devolve uma página (login, bloqueio ou manutenção), o Hub tenta de novo de outra forma e, se não resolver, diz o que veio, em vez de mostrar "Unexpected token '<'". A tela Casos não afirma mais que a issue não tem caso vinculado quando a busca falhou.
- **Zephyr: envio não confirmado não aparece como enviado**: se a resposta do envio do resultado ou do print for uma página da web, o Hub avisa para conferir o ciclo, em vez de marcar como enviado.
- **Testar pela issue: descrição legível**: a descrição não mostra mais a marcação do Jira (`*{*}`, crases, `h3.`); negrito e código aparecem formatados.
- **Testar pela issue: "Pular, já está instalada" segue para os casos**: o botão gravava a versão e ficava na mesma tela, parecendo não funcionar.
- **Testar pela issue: continuar com a versão escolhida**: se a versão marcada na lista não é a gravada no fluxo, **Continuar para os casos** espera você instalar ou pular, em vez de seguir com a antiga.
- **Versões da issue sem mistura**: a busca pela issue mostra só as versões entregues nela e nas subtarefas, da rotina do título. As de issues vinculadas, de outra rotina ou só da descrição ficam recolhidas em **Outras versões encontradas** e não tomam mais o lugar da versão da issue. Vale também em Rotinas.

## [1.113.0] - 2026-12-22
### Adicionado
- **Evidências: print num passo que já existe**: o passo sem imagem ganhou **Tirar print neste passo** e uma área para escolher, colar ou arrastar o print. Serve para os passos importados do Zephyr, sem criar outro passo.
- **Evidências: reenviar só o que faltou ao Zephyr**: a evidência lembra que já foi publicada, avisa antes de publicar de novo e oferece **Reenviar os prints que faltaram** no mesmo resultado.

### Alterado
- **Homologação: "pronto para liberar" só quando está**: item em andamento, bloqueado ou pendente conta como em aberto, e o resumo diz quantos são. Os itens vindos de execução automatizada mostram a data.
- **Validador Regressivo: valores do payload valem sozinhos**: colar o JSON já preenche as variáveis, sem depender do botão, e trocar de template mantém o que você digitou. O resultado mostra a conexão usada e avisa quando ficou desatualizado.
- **Jira & Zephyr**: o envio espera os campos obrigatórios (antes ia com marcadores como `{ISSUE}`), a lista de servidores é relida ao voltar para a tela e a página rola em janela baixa.
- **TAUT: filtro de tags**: o campo guarda só as tags digitadas, e o filtro usado na execução aparece logo abaixo. Antes, digitar com tags marcadas embaralhava o texto.
- **Evidências: campos e cores**: os textos do passo crescem com o conteúdo, e os avisos seguem as cores do tema, legíveis no claro e no escuro.

### Corrigido
- **Testes automatizados: resultado inventado**: execução sem nenhum teste não aparece mais como aprovada; mostra **Nenhum teste**. Maven com vários módulos e Cypress com vários specs somam tudo.
- **Testes automatizados e TAUT**: interromper um não derruba mais o outro, e uma segunda execução no mesmo lugar é recusada com aviso.
- **Validador Regressivo: passo que não verificou nada**: aparece como **Não verificado**, em vez de aprovado. Coluna que não existe no resultado reprova a regra.
- **Validador Regressivo: templates**: **Importar** aceita o arquivo do **Exportar Todos** e pergunta antes de substituir. Abrir **Gerenciar Templates** não apaga mais o payload e o resultado, e sair da edição com alterações pede confirmação.
- **Validação de Cenários**: trocar de aba não perde o que foi digitado nem o teste de bloqueio em andamento. O resultado da API diz de qual cenário é e avisa quando o cenário mudou depois.
- **Evidências: Reprovado marcado à mão**: editar uma prova não desfaz mais a decisão do QA.
- **Evidências: publicar no Jira de novo**: depois de uma falha no meio, só vai o que faltou, sem anexos repetidos.
- **Evidências: publicar no Zephyr**: a janela fica aberta com o motivo quando algo falha, e a conferência mostra o status certo de cada passo, inclusive dos criados à mão.
- **Evidências: abrir bug**: se um anexo falhar, o bug criado aparece com a lista do que faltou anexar. Antes parecia que não tinha sido criado.
- **Evidências: reexecução interrompida**: não diz mais que concluiu; mostra em que passo parou. Os dados de teste e o vínculo com o Zephyr vão para a nova evidência.
- **Evidências: atalho Ctrl+Shift+E**: usa a tela ou janela escolhida em **Capturar de** e avisa quando não consegue tirar o print.
- **Evidências: perda de conteúdo**: excluir passo ou prova pede confirmação, Esc e clique fora não fecham mais as janelas com texto digitado, e o recorte pendente entra ao salvar a imagem.
- **Nova evidência com chave do Zephyr**: o botão espera a busca terminar; antes dava para criar sem os passos.

## [1.112.2] - 2026-12-22
### Adicionado
- **Gravação de tela: escolher o que gravar e onde salvar**: em **Servidores (RDP) → Opções da gravação** dá para gravar outro monitor ou uma janela, além do monitor do Hub. Lá e em **Evidências**, **Escolher pasta…** define onde os vídeos ficam, e a gravação ganhou **Pausar/Continuar** e o tempo gravado. Em Evidências, o vídeo pode ir **Só numa pasta**, sem virar passo. A pasta e a qualidade ficam salvas e valem para as duas telas.

### Alterado
- **Testar pela issue, etapa Casos**: dá para marcar todos de uma vez e clicar em qualquer ponto da linha. O aviso de casos fora do ciclo virou um só, vale apenas para os marcados e segura o **Iniciar execução** antes do clique.
- **Testar pela issue, etapa Execução**: os campos do passo crescem com o texto, sem cortar o resultado esperado. Enquanto faltam passos, o destaque fica em **Próximo caso**, e não em **Ir para o envio**.
- **Testar pela issue, etapa Envio**: a tabela ganhou a coluna **Pendentes**, e tudo o que impede o envio aparece numa lista no topo.

### Corrigido
- **Testar pela issue: caso marcado sumia sem aviso**: quando o Hub não conseguia preparar um dos casos, seguia só com os outros. Agora a Execução mostra qual ficou de fora e por quê, e o envio espera você iniciar de novo ou desmarcar.
- **Testar pela issue: print que não subiu ao Zephyr**: o envio aparecia como completo e não havia como reenviar. Agora fica como **Enviado em parte**, com **Reenviar os prints que faltaram**, que anexa só eles no resultado já gravado.
- **Testar pela issue: mensagens que diziam que estava tudo certo**: com pendências, o Envio não mostra mais "Pronto para enviar", caso sem passos não conta como concluído, e a trilha sinaliza a Execução incompleta.
- **Evidências podia gravar a tela errada**: depois de uma gravação em Servidores (RDP), Evidências usava a tela escolhida lá. E, se a janela escolhida tivesse sido fechada, o Hub gravava um monitor no lugar; agora ele avisa e pede outra.
- **Gravação não se perde se o destino falhar**: se a evidência ou a pasta escolhida não puder receber o vídeo, ele vai para a pasta de gravações do Hub, com aviso.

## [1.112.1] - 2026-12-22
### Alterado
- **Testar pela issue, etapa Versão**: as versões agora vêm agrupadas por rotina, com a branch numa etiqueta. Sem os ciclos configurados, a lista mostra um aviso com atalho para **Configurações › Git & Azure DevOps** (antes ficava uma coluna com "—") e o rodapé diz que as builds são por ciclo. Ao salvar as Configurações, a busca é refeita sozinha. À direita, a versão escolhida e o botão **Baixar e instalar** vêm primeiro; digitar a versão ficou logo abaixo.
- **Botões principais desabilitados**: em todo o Hub, ficam em cinza neutro com o texto legível. Antes ficavam na cor do tema apagada, com texto escuro difícil de ler no tema escuro.

### Corrigido
- **Servidores MCP (Jira & Zephyr): editar um servidor importado**: a edição não apaga mais a pasta de trabalho (`cwd`) nem o vínculo com o arquivo de origem, então importar de novo atualiza o servidor em vez de duplicar.
- **Servidores MCP (Jira & Zephyr): pasta de trabalho no envio**: o `cwd` do servidor agora vai para o Copilot CLI; antes o **Testar** funcionava e o envio podia falhar.
- **Jira & Zephyr: "Abrir no Copilot interativo" falhava com `Failed to read MCP config file … ENOENT`**: a janela apagava a configuração temporária antes de o Copilot lê-la. Agora ela só é apagada quando o Copilot fecha, e um prompt com aspas chega inteiro.

## [1.112.0] - 2026-12-22
### Adicionado
- **Buscar de novo a atualização**: no quadro **Versão do Aplicativo**, o botão continua disponível depois que uma versão é encontrada ou baixada, para pegar uma que tenha saído em seguida.
- **Módulos favoritos**: em **Configurações → Navegação & aparência**, a estrela ao lado de cada módulo o leva para o grupo **Favoritos**, no topo do menu.

### Corrigido
- **Pergunta do papel (Dev/QA) cortada em janela baixa**: o quadro agora rola em vez de passar da tela.

## [1.111.1] - 2026-12-22
### Corrigido
- **Verificar ambiente: causa certa quando o WTA trava por causa do banco**: agora reconhece também o Oracle no ar que ainda não abriu o serviço (`ORA-12514` e parecidos), e separa disso o usuário ou a senha recusados e o host não encontrado, casos em que reiniciar o WTA não resolve. A lista de conferência passa a dizer a mesma causa do resumo.
- **Busca pela issue pai: versão repetida com e sem a rotina**: quando a issue pai citava a rotina ("rotina 2030") e a subtarefa trazia só a versão, a mesma versão aparecia em duas linhas. Agora a citação sem rotina assume a rotina da busca (ou a que cita a mesma versão) e fica uma linha só.

## [1.111.0] - 2026-12-21
### Adicionado
- **Servidores (RDP): sessões em abas dentro do Hub**: a tela foi refeita com a lista de conexões à esquerda (busca, grupos que abrem e fecham) e as sessões à direita, cada uma na sua aba, com **Reconectar**, **Desconectar** e **Tela cheia**. Duplo clique abre a sessão dentro do Hub, sem janela separada; se ela cair, a aba mostra o motivo e oferece **Reconectar**. A senha vai ao programa auxiliar só pela entrada padrão, sem aparecer em linha de comando nem em log. Fora do app desktop ou se a sessão embutida não abrir, o Hub abre o Área de Trabalho Remota do Windows como antes. A primeira vez compila o programa auxiliar (alguns segundos). Ainda não validado com uma sessão conectada de verdade (foco do teclado, aviso de certificado, escala de tela acima de 100%); avisos e menus soltos do Hub ficam atrás da sessão, que se esconde quando há diálogo aberto.
- **Servidores (RDP): gravar a tela**: o botão de câmera na barra de abas grava o monitor inteiro em que o Hub está, com a qualidade de Evidências. Ao parar, salva na pasta de gravações do Hub ou vira um passo de uma evidência à sua escolha.

## [1.110.1] - 2026-12-21
### Alterado
- **Verificar ambiente aponta o Oracle que recusou a conexão**: quando o WTA não termina de subir porque o Oracle recusou a conexão na subida, o resumo agora diz isso (e que reiniciar o WTA só adianta com o Oracle de pé), em vez de só "O WTA não termina de subir". O assistente de IA ganhou a falha conhecida correspondente.
- **Atualização do Hub sem passar pelo instalador**: **Reiniciar e atualizar** agora instala em silêncio e reabre o Hub sozinho, sem o assistente do instalador (pasta, progresso e tela final). A instalação inicial continua com o assistente. Vale a partir da versão que já traz essa mudança: a atualização que sai da versão atual ainda abre o assistente.

## [1.110.0] - 2026-12-21
### Adicionado
- **Testar pela issue (Qualidade)**: novo fluxo guiado, da issue do Jira ao envio dos resultados, em cinco etapas e com o andamento salvo (**Retomar um teste** na tela inicial, também no Ctrl+K).
  - **Issue**: informe a chave ou o link; o Hub mostra o resumo, o status e o responsável.
  - **Versão**: lista as versões citadas na issue, nas subtarefas e nas vinculadas, por branch; **Baixar e instalar** faz o backup da rotina, baixa pelo Azure e instala (só com o seu clique), ou **Pular, já está instalada**. Mostra a versão instalada na máquina e avisa se está desatualizada.
  - **Casos**: traz os casos do Zephyr vinculados à issue; você marca os que vai executar, informa o ciclo e o Hub avisa quando um caso não está nele (o Zephyr recusa o resultado). Casos fora da issue entram pela chave em **Informar casos à mão**.
  - **Execução**: um caso por vez, com o resultado de cada passo (Aprovado, Reprovado ou Bloqueado), o print colado com Ctrl+V no passo selecionado e **Abrir bug** no passo reprovado. Cada caso é uma evidência normal, também listada em Evidências.
  - **Envio**: confere o resumo e o comentário exato; depois da sua confirmação, grava um resultado por caso no Zephyr (com os prints) e **um só comentário** na issue do Jira, com o relatório em PDF de cada caso. Zephyr e Jira são independentes e dá para reenviar só o que falhou, sem duplicar resultado nem repetir o comentário.
  - Ainda não validado contra o Zephyr e o Jira reais. Sem botão para abrir a issue no Jira e sem andamento em porcentagem na instalação da versão por enquanto.
- **Evidências: colar o print num passo que já existe**: novo recurso interno usado pelo fluxo acima; o passo do caso do Zephyr recebe o print sem criar passo novo.
- **Evidências: os prints seguem para a execução no Zephyr**: ao **Publicar no Zephyr**, o modal traz a caixa **Anexar os prints à execução** (marcada). Cada print de passo vai como anexo da execução, com o número do passo no nome (`passo-2-total-do-pedido.png`). Se um print não subir, o resultado continua gravado e a tela diz qual faltou e por quê; se o Jira recusar o envio por XSRF ou Cloudflare, o Hub tenta outro User-Agent e segue com o que passar; depois de duas falhas seguidas (ou de um erro que não muda, como token, permissão ou endereço de anexo inexistente, HTTP 404), para de tentar e lista o resto como não anexado. Os prints são lidos do disco um por vez. Ainda não validado contra o Zephyr Scale real: anexo por passo (em vez de na execução) fica para depois de validar o endereço.
- **Evidências: passo Bloqueado**: o passo ganhou o resultado **Bloqueado**, ao lado de Aprovado e Reprovado, para o que não pôde ser executado. Publica `Blocked` no Zephyr (geral e por passo; reprovado tem prioridade sobre bloqueado) e aparece no relatório, no comentário do Jira e na descrição do PR. O filtro *Reprovados e pendentes* do relatório passou a incluir os bloqueados. Prova de API/SQL com regras que passam não transforma um passo bloqueado em aprovado (regras que reprovam ainda o reprovam), e o campo "O que aconteceu" pergunta por que o passo ficou bloqueado, porque vai como comentário no Zephyr.
- **Evidências: casos do Zephyr pela issue**: ao digitar uma issue do Jira em **Nova evidência**, o Hub busca os casos de teste do Zephyr vinculados a ela. Marque os que vai executar e **Criar evidências dos casos marcados** cria uma evidência por caso, com os passos, os dados de teste e o resultado esperado; o ciclo é informado ao publicar. Sem caso vinculado ou sem Zephyr configurado, nada aparece. Ainda não validado contra o Zephyr Scale real.

### Alterado
- **Testar pela issue: descrição e subtarefas na etapa Issue**: além de status e responsável, a etapa mostra a descrição da issue (com **ver mais**) e as subtarefas, cada uma com status e o botão para abrir no Jira.
- **Testar pela issue: Ctrl+Shift+E na etapa Execução**: com um passo selecionado, o atalho de captura de tela coloca o print nesse passo (ou troca o que já estava lá), sem criar passo novo. A falha da captura passa a avisar na tela.
- **Testar pela issue: progresso real da instalação**: ao **Baixar e instalar** a versão, a etapa Versão mostra a barra com a fase (baixando, extraindo, instalando) e os bytes baixados. Sem o tamanho total informado pelo Azure, a barra fica indeterminada, mas os bytes continuam aparecendo.
- **Testar pela issue: Abrir no Jira e contagem de uso**: a etapa **Issue** ganhou o botão **Abrir no Jira** (fluxos antigos ganham o botão ao buscar a issue de novo). **Iniciar execução** e o envio dos resultados passam a contar em **Uso e impacto**, com tempo de referência de 10 e 15 minutos de trabalho manual.
- **Rotinas › Azure: uma release por branch**: a lista **Releases liberadas** mostra só a mais recente de cada branch (as anteriores saem da lista, mas a versão ainda pode ser digitada em **Versão liberada**). O contador de branches escondidas não soma as releases antigas.
- **Evidências: contagem no comentário do Jira e na descrição do PR**: quando há passo bloqueado, a linha de resultado cita "N bloqueados" além de aprovados, reprovados e pendentes.

## [1.109.0] - 2026-12-21
### Adicionado
- **Conexões de banco também em Configurações**: em **Configurações › Banco & Backup** há um cartão **Conexões de banco de dados** com a lista das mesmas conexões da tela Banco de Dados e os botões para criar, editar (inclusive testar a conexão) e excluir. As mudanças valem ao clicar em **Salvar alterações**; a senha continua criptografada e, em branco ao editar, a salva é mantida. Excluir a conexão remove também a configuração de backup dela.
- **Duplicar conexão de banco**: botão **Duplicar** (ícone de cópia) na lista de conexões da tela Banco de Dados e no cartão de Configurações › Banco & Backup. Abre o formulário já preenchido com os dados da original e o nome "X (cópia)" ("cópia 2" se já existir), para você só trocar o que muda (banco, usuário, host). Não vira conexão padrão. A senha da original vai junto; se o Hub não a tiver na tela (versão web), ele a copia ao gravar, **desde que host e porta continuem os mesmos** (trocou o servidor, digite a senha). Nada é gravado até clicar em Salvar.
- **Modo Thick: o Hub acha o Oracle Instant Client e diz o que falta**: ao marcar o Modo Thick na conexão Oracle, aparece o bloco **O que precisa estar instalado**. Ele procura o Instant Client no PC (PATH, `ORACLE_HOME` e pastas `instantclient*` em `C:\`, `C:\oracle`, `Program Files\Oracle` e o mesmo em `D:`) e mostra as pastas achadas; um clique preenche o campo do diretório. Também confere o **Visual C++ Redistributable x64** e, quando falta algo, mostra o link de download. Explica que o Instant Client é um `.zip` (sem instalador), que o caminho certo é a pasta que contém o `oci.dll` e que, para Oracle 11g, vale o Instant Client 19c. Também na API REST (`GET /api/db/oracle-client`). Só no Windows.

### Corrigido
- **ORA-12545 ("target host or object does not exist") com passos para resolver**: o teste de conexão Oracle agora explica que o Hub não achou o servidor e lista o que conferir (campo Host, `ping`, usar o IP, host do alias do `tnsnames.ora`, VPN e porta), em vez de mostrar só o erro cru.
- **Janela de conexão de banco estreita**: o modal de Nova/Editar conexão ficou bem mais largo e passou a usar duas colunas (nome, host, porta, banco, usuário e senha lado a lado), sem precisar rolar tanto.

## [1.108.0] - 2026-12-21
### Corrigido
- **Busca pela issue pai (Rotinas › Azure): a última build de cada branch, sem repetir**: a lista mostrava todas as versões citadas e repetia a mesma versão quando aparecia em várias issues (ou escrita como `38.00.00.140` e `38.0.0.140`). Agora mostra **uma versão por branch** (Master, Develop, Suporte e, no período, Release), a citada no **comentário mais recente** (a última build quando a versão é regerada por defeito), com a branch marcada na linha. Ciclos que não são de nenhuma dessas branches ficam de fora. Em Configurações › Azure entram os campos **Ciclo da master** (ex.: 39) e **Ciclo da develop** (ex.: 40); o suporte vem da branch de suporte (`support/38.0` → 38) e a release da branch de release. Sem nenhum ciclo configurado, mostra a última de cada ciclo.

## [1.107.0] - 2026-12-20
### Adicionado
- **Servidores (RDP): Terminal Server em grupos, com login salvo**: nova tela em Infraestrutura & Ambiente (também no Ctrl+K). Cadastre os servidores (nome, DNS ou IP, porta, usuário, domínio, senha e observação), organize em grupos e busque pelo nome, servidor, usuário ou observação. **Conectar** (ou duplo clique) abre o Área de Trabalho Remota do Windows (`mstsc`) já logado, com a **reconexão automática** ligada, para a sessão voltar sozinha depois que o PC sai da suspensão. A senha fica criptografada no `config.json` e só vai ao cofre de credenciais do Windows (`cmdkey`) por 30 segundos, na hora de conectar; nunca é gravada no arquivo `.rdp`. Em branco ao editar, a senha salva é mantida; mudar o servidor ou a porta descarta a senha antiga; **Remover a senha salva** a apaga. Apagar um grupo move os servidores para "Sem grupo". Só abre no Windows. Também na API REST (`/api/terminal-servers`). Sem tool MCP, de propósito: a IA não deve abrir sessão remota com credencial salva.
- **Busca pela issue pai na aba Azure das Rotinas**: o campo **Buscar pela issue pai (Jira)** aceita a chave (`WIN-1234`) ou o link da issue e lista as **versões citadas** no título, na descrição e nos comentários da issue, das subtarefas (codificação, bug) e das issues vinculadas, da mais recente para a mais antiga. Cada linha mostra a versão, a rotina (quando a issue cita uma, como `PCSIS132` ou "rotina 132"), de qual issue veio e quem escreveu. Clicar numa versão preenche a rotina e a versão para instalar pelo Azure. Usa a fonte Jira de Configurações › Integrações & Tokens (a mesma da tela de início). Também na API REST (`GET /api/routines/jira/issue-versions?issue=`). Reconhece versões como `#38.0.0.172`; sem o `#`, só ciclos de 20 a 99. Ainda não validado contra o Jira real (ver decisão 0008); sem tool MCP por enquanto.
- **Filtro por branch na aba Azure das Rotinas**: a lista de versões liberadas e de builds passa a mostrar só `master`, `develop` e a branch de suporte atual; as branches de feature e de dev (o lixo que poluía a lista) ficam escondidas. Botões **Todas / Master / Suporte / Release** filtram por tipo, e **Mostrar todas as branches** desfaz o filtro. O botão **Release** só aparece dentro do período configurado. Em Configurações → Azure ficam a branch de suporte atual (ex.: `support/38.0`), a branch de release atual e o período (início e fim); sem suporte configurado vale qualquer `support/*`.
- **Token do Azure DevOps em cartão próprio**: o PAT saiu do meio das configurações de Git e ganhou o cartão **Token de acesso ao Azure DevOps**, no topo de Configurações → Git & Azure DevOps, com os escopos necessários (Work Items, Build e Release, leitura) e a marca **Token salvo**.

### Corrigido
- **Atalhos de branch do PR com versão fixa**: os atalhos `release/37.0` e `release/38.0` das Configurações eram chumbados no código. Agora os atalhos são `develop`, `master`, `main` e as branches de suporte e de release que você configurou.

## [1.106.0] - 2026-12-18
### Adicionado
- **Pergunta do tempo manual na tela de início**: quando você já usou uma automação que ainda conta com o tempo padrão (deploy, backup, regressão...), a tela de início pergunta "quanto tempo você levava à mão?". Uma automação por visita, a mais usada. **Salvar** grava na hora e a economia passa a aparecer como confirmada; **Agora não** não pergunta mais sobre aquela automação. O valor continua editável em Configurações → Uso & privacidade → Meu impacto.
- **Conexão "Somente leitura" para banco de cliente**: marque a opção no cadastro da conexão (Banco de Dados → editar conexão). O Hub passa a recusar INSERT, UPDATE, DELETE, DDL, PL/SQL, edição pela grade e restauração de backup nela, venha o comando da tela, da API REST ou do MCP. Uma config enviada inline com o mesmo host, porta e banco também fica travada. O editor SQL mostra a etiqueta **SOMENTE LEITURA**. Para garantia total, use também um usuário de banco só com SELECT.
- **Auditoria dos comandos no banco**: cada consulta, comando do editor, commit/rollback, edição pela grade e restauração fica registrada em `<pasta de config>/audit/db-AAAA-MM.jsonl`, com hora, usuário do Windows, máquina, origem (app, servidor ou MCP), conexão, tipo do comando, resultado e se a trava barrou. O SQL é gravado com os valores trocados por `?` e dos binds vão só os nomes: a auditoria não guarda CPF, nome ou e-mail. Arquivos com mais de 12 meses são apagados.
- **Dados pessoais mascarados antes de sair do Hub**: CPF e CNPJ (só com dígito verificador válido), e-mail e telefone viram `[CPF]`, `[CNPJ]`, `[EMAIL]` e `[TELEFONE]` no que vai ao provedor de IA (inclui o diagnóstico HTTP), no retorno das tools MCP que leem dado de cliente (`db_execute_query`, Statement Tracer, plano de execução, `http_send_request`, `qa_fetch_*`, histórico de cenários e rastreio de integração) e nos históricos e evidências gravados. No retorno do MCP e na consulta ao banco, campos de pessoa (CGCENT, CLIENTE, EMAIL, TELENT, nome, endereço...) também são trocados por `[DADO PESSOAL]`, e o valor dos binds de texto do Tracer é omitido. É redução de risco, não anonimização: um nome digitado em texto livre passa. É configurável por destino em Configurações → Uso & privacidade → **Mascarar dados pessoais**: IA, retorno do MCP e histórico/evidência têm cada um o seu interruptor (ligados por padrão), para o QA que precisa ver o antes e o depois com o dado real.
- **Diagramas Mermaid nos documentos**: blocos ` ```mermaid ` (o OpenWiki usa bastante) agora aparecem como diagrama na revisão do Gerar do código, no leitor da Documentação e nas respostas da IA sobre a documentação, nas cores do tema claro ou escuro. O botão **Ver código** mostra o texto do diagrama, e um diagrama com erro de sintaxe cai para o código com o aviso da linha. O desenhista só é carregado quando o documento tem diagrama, então o resto do app não fica mais pesado.

### Alterado
- **Documentação do código vem do OpenWiki da esteira**: a Engenharia passou a gerar, no CI, a pasta `openwiki/` na raiz dos repositórios, com a documentação técnica mantida por IA. Em **Documentação → Gerar do código**, ao escolher um projeto que tem essa pasta, o Hub avisa (quantas páginas e de quando são os arquivos) e o botão **Usar documentação do OpenWiki** leva as páginas para a mesma revisão de antes: marcar, publicar no prompt-hub, importar e ligar ao TDN em Vínculos. O módulo é o nome do repositório, e `log.md`, `INSTRUCTIONS.md` e os metadados (`.claims/`, `.page-manifest.json`...) ficam de fora. Quando a esteira atualizar, importe de novo: os selos mostram o que é novo e o que mudou. Ao editar uma página do OpenWiki, a tela avisa que a próxima importação traz de volta o texto da esteira.
- **Mapear projeto e as skills viram plano B**: valem para repositórios ainda sem a pasta `openwiki/`. Com ela, o botão **Mapear projeto** fica secundário e a sugestão das skills `map-java-project`/`map-delphi-project` não aparece. Também disponível pela API REST (`POST /api/knowledge-base/detect-openwiki`).

### Corrigido
- **Ajuda apontava para "Configurações → Meu uso"**: a seção se chama **Uso & privacidade**; a Central de Ajuda e o aviso da tela de início agora usam o nome certo.

## [1.105.2] - 2026-12-17
### Alterado
- **Catálogo de Rotinas lista o pacote `.PC`**: a CCW e o Azure entregam a rotina como `PCSIS<código>.PC`, um pacote que o menu do WinThor descompacta numa pasta de spool ao abrir. Como o `.EXE` só aparece depois da primeira abertura, a rotina recém-instalada não aparecia no catálogo. Agora o padrão das extensões é `.EXE` e `.PC` (quem configurou outra lista continua com a sua), e o cartão do pacote mostra "Pacote" e abre pelo WinThor Start.
- **Um cartão por rotina**: se a mesma pasta tem `PCSIS132.EXE` e `PCSIS132.PC`, aparece só o do `.PC`. Favoritas gravadas com `.EXE` continuam favoritas, e desmarcar pelo cartão do `.PC` tira as duas. A atualização em lote não baixa a mesma rotina duas vezes.

### Corrigido
- **Abrir direto um `.PC`**: sem o WinThor Start (ou em "Tentar abrir direto"), o Hub abre o `.EXE` ao lado; se não houver, explica que só o menu do WinThor abre o pacote, em vez de tentar executar o zip.

## [1.105.1] - 2026-12-17
### Corrigido
- **Baixar pela CCW sem o cookie**: a rota da CCW com dependências pede login e respondia "Acesso negado". Agora o Hub cai na rota antiga, que é aberta, e instala a rotina, avisando em amarelo que vieram só a rotina, sem as dependências. Para baixar com dependências, configure o cookie da CCW em Configurações → Diretórios → CCW.
- **Rollback**: depois de restaurar um backup, a mensagem de sucesso sumia na hora e parecia que nada tinha acontecido. Agora fica na tela. Falha ao listar backups não aparece mais como "nenhum backup encontrado", e o motivo de uma falha ao excluir chega inteiro.
- **Atalhos (Programas mapeados)**: executar um atalho cujo arquivo não existe mais mostra o motivo, em vez de piscar e não fazer nada. Remover um atalho pede confirmação.
- **Modal de download**: cada abertura começa limpa (abrir pelo cabeçalho não traz mais a rotina, o erro ou a lista da vez anterior). Sem a pasta das rotinas configurada, o modal avisa e não deixa instalar, em vez de mostrar um destino que não existe. A versão padrão e o endereço da CCW das Configurações passam a valer no modal.
- **Atualização em lote**: o módulo é escolhido entre as pastas que existem no catálogo (antes, MOD-001 a MOD-030 fixos). Com a lista vazia o botão fica desabilitado, e um lote que não atualizou nada aparece em amarelo, não em verde.
- **Rotina 814**: com o WTA parado, a mensagem diz para iniciar o WTA e reconsultar, em vez de só "fetch failed".
- **Build Delphi**: "Redetectar" com sucesso limpa o erro antigo.

### Alterado
- **Tela de Rotinas mais clara**: com o WTA parado, ao executar aparece um aviso só (antes, dois iguais). Os botões viraram "Baixar pela CCW" e "Baixar pelo Azure", e o modal se chama "Baixar e atualizar rotinas". O ícone do Azure só aparece nas rotinas que o Azure tem (`PCSIS<código>` e PDV). O botão do tour foi para o lado do título, e botões desabilitados ficam com cara de desabilitados.

## [1.105.0] - 2026-12-17
### Adicionado
- **Baixar rotinas direto do Azure DevOps** (Rotinas → **Baixar pelo Azure**, ou o ícone de nuvem em cada rotina): como a CCW é limitada e não informa a versão liberada, a nova aba **Azure (versão liberada)** lista as **releases** da rotina (versão, data, quem publicou, branch e os estágios da CCW: Suporte, Corrente, Produção) e as builds do pipeline `PCSIS<código>`. Escolha uma, ou digite a versão que o desenvolvedor informou na issue (com ou sem `#`), e o Hub baixa e instala em `Prod\MOD-xxx` com backup `.bak` opcional. Vale para as rotinas do WinThor e para o PDV (`2030`, que vai para `C:\Winvarejo\Compilados`). É mais uma opção de download, não substitui a CCW. Usa o PAT de Configurações → Azure (escopos **Build: Read** e, para ver as releases, **Release: Read**); a organização padrão é `totvstfs`. Também disponível por REST e MCP (`routines_list_azure_builds`, `routines_install_azure_routine`).

### Alterado
- **Abrir rotina só exige o WTA**: as mensagens e os avisos falavam em Karaf parado, mas a rotina abre pelo WinThor Start e só precisa do WTA iniciado e respondendo para gerar o token. O texto agora diz isso e os botões "Iniciar Karaf" saíram desse fluxo.

## [1.104.2] - 2026-12-17
### Corrigido
- **Build do instalador**: a 1.104.1 não chegou a ser publicada, porque o instalador novo declarava as variáveis de fonte fora das páginas e o build do desinstalador falhava com aviso tratado como erro. As variáveis agora ficam dentro das macros das páginas. Esta versão entrega o instalador com tema escuro descrito na 1.104.1.

## [1.104.1] - 2026-12-17
### Alterado
- **Instalador mais moderno e sem texto cortado**: as telas opcionais (Oracle Instant Client e Assistente de IA) foram refeitas com título em destaque e alturas que comportam o texto em pt-BR; boas-vindas e conclusão ficaram mais curtas; o `&` de "IA & LLM" não vira mais sublinhado. Boas-vindas, conclusão e o cabeçalho das telas internas agora usam o tema escuro do app (fundo contínuo com a lateral, título grande em Segoe UI, brilho laranja), com a frase de apresentação e a versão na lateral.

## [1.104.0] - 2026-12-17
### Adicionado
- **Evidências: prova com API, banco ou os dois, além de print e vídeo**: a barra da evidência ganhou **Prova de API** e **Prova de banco**, que anexam ao último passo (ou criam um passo, se ainda não houver). Dá para combinar print, vídeo, API e SQL clicando na ordem que quiser.
- **Evidências: seletor "Provar também com"** (antes "Depois do print"; também em Configurações → Qualidade → Evidências): além de convidar ou não sugerir nada, agora abre direto a prova de API, a consulta ao banco, ou API e banco em sequência, logo depois de um print ou vídeo.

## [1.103.1] - 2026-12-17
### Adicionado
- **Guia do MCP na Central de Ajuda** (Integração & MCP): como usar no dia a dia, quando o Hub precisa estar aberto (só para traces APM e Percurso do lote) e o que conferir quando nenhuma ferramenta aparece na IDE.
- **MCP dentro do instalador**: o Setup agora instala o servidor MCP em `resources\mcp\dev-manager-mcp.cmd` (padrão: `%LOCALAPPDATA%\Programs\Hub Manager\resources\mcp`), sem copiar pasta nenhuma, sem Node.js e quase sem peso extra (cerca de 2 MB): o servidor roda dentro do próprio `app.asar` com o `Hub Manager.exe` e usa os módulos nativos do app. Para o Copilot/VS Code, o Claude Code e o Antigravity basta apontar para esse `.cmd` (comandos na Central de Ajuda). A versão portátil continua sem MCP em pasta fixa.

## [1.103.0] - 2026-12-17
### Adicionado
- **Evidência de API focada no campo testado** (`qa_save_scenario_run_as_evidence`): `fields` faz a prova mostrar só o status e os campos do JSON que você testou, em vez da resposta inteira; `mode: "compare"` junta duas execuções (antes e depois) num passo só, lado a lado, e, sem `fields`, destaca sozinho os campos que mudaram. A resposta completa continua nos `.json` (`saveJson`).

### Corrigido
- **`\n` por toda parte na prova de API no Hub**: o corpo da resposta era gravado como texto JSON escapado; agora é gravado como JSON legível, também nos `.json` anexados.

## [1.102.0] - 2026-12-17
### Adicionado
- **Percurso do lote em 2D** (Integração): a Vista 3D saiu (era só uma inclinação do desenho plano) e o percurso foi redesenhado com fundo pontilhado, cartões dos sistemas com ícone e faixa de status, trilhos com fluxo animado nos trechos ok, lote com halo e rastro, e lojas com ícone e status.
- **Papel Dev/QA no início**: o menu destaca o que importa para cada papel, com tours de QA e guia de instalação.
- **Feedback e depoimentos dentro do app**: nota de 1 a 5, módulo e comentário guardados só na máquina; envio opcional a um webhook já cadastrado; o nome só vai com autorização de depoimento; dá para ver e apagar o que foi enviado.
- **Métricas de uso enviadas ao Portal Tech ou em JSON compartilhado**: relatório único e versionado (`docs/usage-report-schema.md`), enviado por API (chave criptografada, envio diário, reenvio com espera crescente) ou exportado/gravado em pasta compartilhada. Fica desligado até configurar e mostra o JSON antes de enviar.

### Corrigido
- **Evidências no Jira**: quando o Jira responde `XSRF check failed` ou o Cloudflare recusa o cliente, o envio de anexo e comentário tenta outros User-Agents e fica com o que passar; a recusa agora é registrada por completo (sem o `Authorization`) e a mensagem mostra o título da página quando a resposta não é JSON.
- **Build atrás de proxy com inspeção SSL**: `npm run build:electron` falhava em `packaging` com `self-signed certificate in certificate chain`. O build agora confia também nos certificados raiz do Windows (no script e, com Node 22.15+, no `electron-builder` via `--use-system-ca`), sem desligar a validação TLS. `SYSTEM_CA=0` desliga.

## [1.101.1] - 2026-12-11
### Corrigido
- **CI**: o lint (`no-irregular-whitespace`) falhava no `verify` do 1.101.0 por um caractere BOM escrito de verdade em `localWshInstall.ts` e no teste; agora é o escape `\uFEFF`. Sem mudança de comportamento.

## [1.101.0] - 2026-12-11
### Adicionado
- **Formulário do WSH sugere o banco do WTA instalado** (Ambiente WinThor → Local): host, porta, serviço e usuário vêm do `core.data.json` do WTA (nunca a senha), em vez do 1521 padrão que erra em Oracle de Docker/WSL.
- **Falha conhecida 18 no Ambiente WinThor (Docker)**: o catálogo da IA reconhece o WTA que se desliga pelo endereço gravado em `PCPARAMFILIAL` (`IPMOBILE`) e orienta a conferência, com o SQL só para copiar e só em teste com backup.

### Corrigido
- **Instalação do WTA sem telas**: reinicia o serviço logo depois de acertar o endereço no banco, em vez de esperar 6 minutos pela API.
- **Verificar, espera da subida e pós-check do ambiente em Docker**: a API do WTA agora é provada com um POST no login (só 200, 400, 401, 403 ou 422 contam); GET e OPTIONS davam 405 com o WTA pela metade e apareciam como "no ar".
- **Formulário do WSH**: host e porta guardados só contam como escolha da pessoa quando saem do padrão, para uma instalação recusada com 1521 não impedir a sugestão do banco do WTA.

## [1.100.0] - 2026-12-11
### Adicionado
- **Instalação do WTA sem telas que realmente sobe** (Ambiente WinThor → Local): o Hub confere se o banco responde antes de instalar (pelo alias do `tnsnames.ora` ou pelo host e porta digitados), troca o `$serverhost` que o instalador deixa em `PCPARAMFILIAL` (`IPMOBILE` e `URL_MENSAGEIRO`) e espera a API de login responder, reiniciando o serviço WinThor até 2 vezes se ela travar na subida. O endereço padrão do servidor é `localhost`, com campo para informar outro. Sem essa troca o WTA se desligava sozinho e o login dava 404.
- **Aviso quando o banco do WSH não responde**: o checklist do ambiente local confere o host e a porta da URL do `dbConfig.properties` e explica que o Oracle em Docker ou WSL costuma usar outra porta que 1521. A instalação do WSH sem telas recusa instalar com o banco fora do ar.

### Alterado
- **API Studio mais parecido com o Postman**: o seletor *Ambiente* e o botão *Variáveis* agora ficam no topo da tela, e o botão abre uma tabela para editar `host`, `port`, `LOGIN`, `SENHA`, `TOKEN` e o que mais o ambiente precisar (ativar, mascarar segredos, duplicar e excluir ambiente, tudo salvo na hora). Abaixo da URL, a linha *Envia para* mostra o endereço depois de trocar as variáveis e marca em laranja as que estão sem valor; o clique numa delas abre a tabela já nela. O erro de conexão recusada ganhou o atalho *Conferir host e porta nas variáveis do ambiente*. A requisição tem nome editável e mostra a coleção; *Salvar* cria a coleção *Minhas requisições* quando não existe nenhuma. A resposta aparece embaixo da requisição, e `Enter` na URL envia.
- **Abertura refeita**: agora é uma cena só no centro da tela. A luz do tema acende, um risco de luz atravessa, o logo pousa e se monta, o nome sobe como letreiro e uma barra fina mostra as áreas ficando prontas. No fim a cena se desfaz por cima da tela seguinte em vez de cortar. Dura cerca de 2,7 segundos para quem já usa o Hub (3,9 na primeira vez) e `Esc` continua pulando. Ficou mais leve: só movimento e transparência, sem desfoque, sem a órbita girando ao fundo e sem a lista de seis linhas se redesenhando.
- **Tela de início redesenhada**: em janela larga (1440px ou mais) são dois planos. À esquerda ficam a hora em destaque, a saudação com o resumo do dia e o botão *Entrar no Hub*; à direita, um painel único com os mesmos cartões, separados por um fio em vez de caixas soltas. Em janela menor a saudação vira uma faixa em cima do painel. Os cartões perderam o desfoque de fundo e o painel entra de uma vez, o que deixa a troca com a abertura fluida.

### Corrigido
- A leitura dos serviços do Windows não falha mais numa máquina sem o serviço `WinThor` (o PowerShell saía com código 1).

## [1.99.0] - 2026-12-11
### Adicionado
- **LYNN (TOTVS) no Assistente IA**: preset pronto, primeiro da lista e marcado como TOTVS, com o Proxy da LYNN (`https://proxy.lynn.totvs.ai`, compatível com a OpenAI) e `gpt-4o-mini`. A chave é informada em Configurações. A Central de Ajuda explica a configuração.
- **Roteiros de evidência para o assistente**: o MCP ganhou os prompts `evidencia_dev` e `planejar_teste_jira`. O primeiro lê o diff ou o commit e a issue, pergunta só o básico e vai do deploy à evidência. O segundo lê a issue e o código e monta cenários, pré-requisitos e o roteiro de tools, sem executar nada. Para clientes sem prompts MCP, `workflow_get_guide` devolve o mesmo texto e há skills prontas em `docs/skills/`.
- **`help_get_how_to` no MCP**: quando alguém pergunta "como posso gerar evidência?", o assistente devolve o que precisa, confere na hora o que já está pronto (Karaf, JDK, perfil de deploy, banco, Jira) com como resolver o que falta, e o passo a passo.
- **`jira_get_issue` no MCP**: lê uma issue (descrição, critérios de aceite, vínculos e comentários), só leitura.
- **Tabela-resumo na evidência da Validação de API**: a evidência única com várias execuções termina no passo *Resumo dos cenários*, com uma linha por cenário. `summaryColumns` acrescenta colunas como o número do pedido ou o valor de uma regra de banco (ex.: NUMLOTE).
- **Evidência: ciclo inteiro do Zephyr**: importa todos os casos de um ciclo de uma vez, com uma evidência por caso.
- **Evidência: abrir bug no Jira pelo passo reprovado**: cria a subtarefa pela API do Jira, sem IA, com o rascunho montado da evidência, os campos obrigatórios lidos do projeto, o print e o vídeo anexados e o bug vinculado ao passo e ao resultado do Zephyr. O QA escolhe entre um bug com todos os passos reprovados ou um bug por passo. Também vale para evidências de desenvolvimento.
- **Evidência de desenvolvimento mais completa**: *Preencher do ambiente* traz o projeto Git (branch, último commit, pendências), os bancos cadastrados e o Karaf. O checklist de entrega é editável e aparece no relatório, no comentário do Jira e na descrição do PR. O passo anexa o log do Karaf e o SQL capturado pelo Statement Tracer no intervalo do passo.
- **Evidência: imagem colada ou arrastada vira passo**: Ctrl+V (recorte do Win+Shift+S), arrastar ou *Imagem do computador* criam um passo com o print.

### Corrigido
- **Relatórios de evidência**: imagem inválida não cria mais um passo vazio sem aviso; token digitado à mão numa requisição fica mascarado no relatório e no comentário do Jira; no PDF, o cabeçalho do passo não se separa do print e bloco curto não é cortado; a caixa *Pendentes* ficou legível; o status voltou a aparecer em português e a gravação de cliques está liberada nas evidências de desenvolvimento.
- **Copilot CLI "não encontrado" com Node fora do padrão**: o Hub só procurava o Copilot CLI em `%APPDATA%\npm`. Com o Node instalado em outra pasta (ex.: `C:\Program Files\node-v22`, onde fica o `npm prefix -g`), o terminal abria o `copilot`, mas o Hub dizia que não estava instalado. Agora ele procura também no prefixo do npm e nas pastas do PATH, como o terminal.
- **IA atrás de proxy com inspeção SSL**: o *Testar conexão* do provedor de IA (ex.: Proxy da LYNN em `https://proxy.lynn.totvs.ai`) falhava com "Falha ao conectar ao servidor" porque o Node não confiava na CA corporativa. O app, o servidor web e o MCP passam a confiar também nos certificados raiz do Windows, sem desligar a validação TLS. Quando a conexão falha, a mensagem agora mostra a causa real (código e detalhe) e, para erro de certificado, sugere `NODE_EXTRA_CA_CERTS`.

## [1.98.0] - 2026-12-09
### Adicionado
- **Tela de início sem Jira**: o primeiro cartão ganhou *Retomar*, com os repositórios que têm alterações sem commit (o clique abre o Git), e os atalhos dos módulos agora trazem ícone e uma linha dizendo o que cada um faz. Numa semana ainda sem automações, *Sua semana* troca o gráfico zerado por sugestões de por onde começar, com o tempo que cada tarefa costuma levar à mão (estimativa). Sem ambiente WinThor, *Criar um ambiente* leva à tela WinThor & WSL. O cartão *Jira · opcional* convida a ligar o Jira e some de vez no X.
- **Assistente INFR: CA do proxy ao criar ambiente de nova versão**: o campo *Pasta da CA do proxy (opcional)* recebe o caminho na distro com o certificado raiz da rede (`*.crt`, `*.pem` ou `*.cer`). O comando gerado exporta `CA_CERTS_DIR`, e o WTA e o WSH importam a CA no truststore a cada boot. Use quando a rede faz inspeção SSL; exige a imagem com o entrypoint novo do INFR-Docker.
- **Clima já ligado em Goiânia**: quem nunca escolheu cidade vê o clima de Goiânia. *Trocar cidade* muda o lugar, salvar o campo vazio desliga, e o link *Clima desligado · ligar* no rodapé religa. Só o nome da cidade vai para o Open-Meteo.

### Alterado
- **Abertura mais calma**: dura cerca de 3 segundos para quem já usa o Hub (antes, 2) e segura a tela pronta por meio segundo antes de trocar. O brilho do logo deixou de ser cortado no meio. `Esc` continua pulando.
- **Fontes do Hub**: Plus Jakarta Sans e JetBrains Mono passam a ser de fato as fontes da interface e vêm dentro do aplicativo, sem depender do Google Fonts (funciona offline e atrás de proxy).
- **Menu lateral**: o atalho `Alt+N` aparece só no item sob o mouse, e os nomes compridos (*Catálogo de Rotinas*, *Documentação Semântica*) deixaram de ser cortados.

### Corrigido
- **Tela de início**: a grade não troca mais de desenho quando a resposta do Jira chega, e uma falha na leitura do Jira deixou de ficar em "Lendo suas issues..." para sempre. Sem Jira, os cartões têm a altura do conteúdo em vez de esticarem em branco.
- **Troca de tema**: o texto levava mais de um segundo para chegar à cor nova; agora muda junto com o fundo.
- **WinThor & WSL em janela estreita**: a topologia passa a duas colunas quando falta largura, e os selos *PARADO* e *NÃO CRIADO* não saem mais dos cartões.
- **Ambiente Dev**: etapa desativada fica marcada por borda tracejada e nome riscado, sem apagar os botões *Subir* e *Parar*, que continuam clicáveis.
- **Deploy e Logs**: *Marcar todas*, *Montar fila* e *Editar etapas* ficaram mais fáceis de clicar, e o texto de exemplo da busca de logs não é mais cortado.

## [1.97.1] - 2026-12-09
### Corrigido
- **"Obtido" completo nas regras de API**: o valor obtido de cada regra era cortado em 160 caracteres (ex.: a mensagem de erro terminava em `detailedMessage:…`). Agora guarda até 2.000, e o passo da evidência aceita até 10.000 caracteres no esperado e no obtido. Vale para execuções novas: as antigas já foram gravadas abreviadas.

## [1.97.0] - 2026-12-09
### Adicionado
- **Complementos para a integração do PDV**: em *Ambiente WinThor → Local (Windows) → Assistente do ambiente*, um bloco novo mostra se o SiTef de demonstração, o Servidor de Faturamento (2099) e os serviços do PDVSync estão instalados e instala cada um sem telas. Clique em *Escolher arquivo e instalar* e aponte o arquivo que você recebeu do time (não há endereço público para baixar). Do PDVSync o Hub confere antes o Node.js 16+ e o .NET 6, copia o pacote para `C:\PdvSync` e roda o roteiro de serviços dele. Ao terminar, o Hub lista o que ainda fica com você (token do SiTef, variáveis de ambiente e inquilino do PDVSync, atualização de estruturas do 2099). O PDV Omni fica de fora: ele é instalado pelo BUS. Precisa do Hub como administrador.
- **Ambiente WinThor local no Windows** (já estava no aplicativo desde a 1.96.0, sem ter sido anunciado): a tela *WinThor & WSL* passou a se chamar *Ambiente WinThor* e o seletor de ambiente tem a opção *Local (Windows)*, para quem roda Oracle, WTA e WSH como serviços do Windows. Nela dá para ver o estado de cada peça, ligar tudo na ordem (banco, WTA, WSH), ligar só o banco (para quem sobe o WTA pelo `karaf.bat`), parar, e ligar ou parar cada peça pelo cartão.
- **Assistente do ambiente local**: confere o que está instalado no Windows (serviços, pasta e portas do WTA, `tnsnames.ora`, configuração do WSH) e diz o que falta.
- **Instalar o WTA e o WSH pelo Hub**: sem WTA ou WSH instalado, o assistente pede só o que o instalador pediria (banco, loja, empresa, portas e pasta) e instala sem telas com o instalador oficial, ou abre o instalador e mostra o que digitar em cada tela. Os dados ficam lembrados nas Configurações; a senha do banco vem de uma conexão salva em *Banco de Dados* ou é digitada na hora.
- **Atualizar o WSH local**: o assistente baixa o instalador da versão escolhida, troca o jar com o serviço parado, guarda o anterior ao lado e permite voltar a ele.

### Alterado
- **Instalação do WSH sem telas confere o instalador antes de rodar**: versões antigas do instalador (a 1.35, por exemplo) pedem dados diferentes. Nesse caso o Hub avisa e manda usar *Baixar e abrir o instalador*, em vez de tentar e falhar.

## [1.96.1] - 2026-12-09
### Corrigido
- **Relatório de evidências de API mais legível**: o corpo da requisição e da resposta aparece como JSON formatado (antes vinha como texto JSON escapado, cheio de `\n` e `\"`). No PDF, uma prova grande não pula mais inteira para a página seguinte deixando um espaço em branco.
- **Evidências de API pelo MCP mais enxutas**: `qa_save_scenario_run_as_evidence` cria um passo por execução, com as regras listadas no esperado e no obtido (✔/✘), em vez de um passo por regra repetindo a mesma prova.

## [1.96.0] - 2026-12-09
### Adicionado
- **Guia "Montagem do ambiente WinThor" na Ajuda**: em *Ajuda → Guias passo a passo*, o passo a passo de montar o ambiente (Oracle e WinThor por chamado, WTA, WSH com as rotinas 2650 e 2660, SiTef, PDV Omni, servidor 2099 e PDVSync), a primeira venda e uma tabela de onde baixar cada peça. É feito a partir dos documentos do time; senhas e segredos ficam de fora. O nível de log (TRACE) do Karaf entra a partir dos documentos do próprio Hub; apontar o Karaf para outro banco ainda não está coberto. O mesmo conteúdo está em `docs/MANUAL.md`.

### Alterado
- **Documentação reorganizada em um menu lateral**: as três abas (*Documentação local*, *Base compartilhada* e *Divergências*) viraram quatro áreas — *Biblioteca*, *Perguntar*, *Divergências* e *Fontes & índice*. A *Biblioteca* mostra todos os documentos com as fontes como filtros (com contagem), a árvore de pastas e a lista; busca e "Perguntar à IA" continuam no topo dela. Configurações, sincronizações, indexação e o aviso do modelo offline ficam em *Fontes & índice*, fora do caminho de quem só quer ler.
- **Leitura ao lado da lista**: na *Biblioteca*, *Ler* abre o documento num painel ao lado da lista (a lista fica estreita e o item aberto, destacado), sem janela por cima. O painel tem *Perguntar sobre este doc*, tela cheia (com sumário e busca no texto), abrir no editor e revelar na pasta.
- **Chat único em *Perguntar***: o mesmo chat responde sobre *Meus docs* (pastas, Git, Confluence e Jira indexados) ou sobre a *Base compartilhada*, só código ou só TDN, escolhendo em *Procurar em*. A conversa não se perde ao trocar de área. Sem a base conectada, o chat funciona só com *Meus docs*. Sem motor de IA, mostra os trechos encontrados.
- **Vínculos código ↔ TDN**: nova área *Vínculos* no menu da Documentação. Lista os documentos de código (*Ligados*, *Sem vínculo* e *A importar*), mostra a página do TDN ligada a cada um e a comparação que o servidor já fez, e permite buscar páginas do TDN e ligar ou desfazer o vínculo. As mudanças são gravadas no `docs/related-map.yml` da pasta do prompt-hub (comentários e o resto do arquivo são preservados); o botão *Importar agora* envia a pasta ao servidor, que então recalcula as divergências. Funciona também no modo Web/Docker.
- **Cobertura da documentação**: nova área *Cobertura* mostra quantos documentos de código já têm página do TDN ligada, quantos divergem ou pedem revisão, quantos estão sem TDN e quantos vínculos ainda faltam importar, com a tabela por módulo (do menos coberto ao mais) e atalhos para *Vínculos* e *Divergências*. Perguntas que o chat não soube responder (base sem resposta ou busca sem resultados) ficam guardadas neste computador e aparecem como *Falta documentar*, com contagem das repetições e botão para limpar.
- **Fontes & índice redesenhado**: a área agora mostra as fontes (pastas, projetos Git, Confluence, Jira e a base compartilhada) com quantos arquivos cada uma tem no índice, as etapas da vetorização (coletar, dividir em trechos, vetorizar, índice pronto, com "há quanto tempo"), a opção de reindexar sozinho, a IA que responde no chat e os destinos de publicação do índice com o último envio. *Gerenciar fontes* e *Gerenciar e enviar* abrem os mesmos painéis de antes.
- **Gerar do código**: nova área que mapeia os controllers Spring (`@RestController`, `@GetMapping`…) de um projeto Java e gera um documento por endpoint — método e URL, parâmetros, campos do corpo com as validações de Bean Validation (`@NotNull`, `@Size`…), exceções lançadas no controller com a condição do `if` e as chamadas a serviços. É uma análise estática: o resultado é um rascunho. Você revisa a lista (novo, altera o arquivo ou igual ao já publicado), marca o que quer e publica em `docs/Documentação do Código/<módulo>/` da pasta do prompt-hub, no formato que a Base de Conhecimento já importa; *Importar agora* envia ao servidor e o atalho leva a *Vínculos* para ligar ao TDN. Funciona também no modo Web/Docker. Só Java/Spring por enquanto. Além do controller, o mapeamento segue as chamadas a serviços (até 2 níveis, incluindo `<Interface>Impl`) e lista as exceções lançadas ali; os campos herdados do DTO entram na tabela do corpo; e dá para editar o texto de cada rascunho na revisão antes de publicar. Sem provedor de IA ativo (ou quando nenhum endpoint Spring é encontrado), a tela sugere as skills `map-java-project` e `map-delphi-project` do Claude, com o pedido pronto para copiar já com o caminho do projeto e o passo seguinte. *Importar pasta de documentos…* lê uma pasta de Markdown pronto (ex.: a saída dessas skills, com subpastas) e a leva pela mesma revisão e publicação, sem precisar copiar arquivos à mão.

## [1.95.0] - 2026-12-09
### Adicionado
- **Evidências: cliques e reexecução mais confiáveis**: a reexecução espera a janela do programa aparecer (até 15 s, ajustável) em vez de falhar na hora, traz a janela para a frente antes de clicar e tenta de novo quando uma ação falha. Ao gravar cliques, o tempo real entre um clique e outro vira uma espera no roteiro, então a reexecução segue o ritmo da gravação. O novo botão *Ajustes* configura a espera pela janela, a contagem inicial, as pausas entre ações, antes do clique e antes do print, as tentativas, o ritmo (mais lento ou mais rápido) e se a reexecução continua quando um passo falha.
- **Evidências de API em .json**: cada prova de API na tela *Evidências* ganhou os botões *Entrada .json*, *Saída .json* e *Entrada + saída .json* para baixar o que precisa anexar. No MCP, `qa_save_scenario_run_as_evidence` aceita `saveJson` e grava entrada e saída (mascaradas) como `.json` na pasta da evidência.
- **Evidências de API: única ou separadas**: `qa_save_scenario_run_as_evidence` aceita `executionIds` e `mode`. Com `single`, todas as execuções (ex.: os testes de API de uma tarefa) viram uma única evidência, com um passo e uma prova por execução; com `separate` (padrão) cada execução gera sua própria evidência.

## [1.94.0] - 2026-12-09
### Adicionado
- **Assistente INFR: inspeção SSL**: o erro `PKIX path building failed` (rede com proxy que reassina o HTTPS) agora é uma falha conhecida: o diagnóstico explica a causa (a CA da empresa não está no `cacerts` do JDK do container) e a correção sem passo manual, importando a CA pela pasta de certificados do INFR-Docker (`--ca-certs` no WTA e `CA_CERTS_DIR` no WSH).
- **Verificar ambiente: CAs extras**: dois comandos só de leitura, *CAs extras no truststore do WTA* e *do WSH*, listam as CAs importadas (`ca-*`) para conferir se a correção valeu.

## [1.93.0] - 2026-12-09
### Adicionado
- **Containers: achar o container certo**: uma barra fixa no topo da lista filtra por texto, estado (inclusive *Com problema*: reiniciando ou parado com código de saída diferente de 0), tipo (Oracle, WTA, WSH) e ambiente (`oracle-develop`, `wta-develop` e `wsh-develop` são o ambiente *develop*), e ordena por ambiente, nome, estado, CPU, memória ou mais recente. `/` vai para a busca e `Esc` limpa; os filtros ficam salvos. Os contadores de rodando e parados viraram os botões de estado.
- **Containers: tabela compacta e agrupar por ambiente**: um container por linha, com estado, ambiente e papel, portas, CPU, memória e ações (a partir de 8 containers é o padrão, e dá para voltar aos cartões). *Por ambiente* separa a lista em seções, cada uma com *Subir ambiente* (banco, WTA, WSH) e *Parar ambiente* (ordem inversa). Com containers na tela, o painel de Grupos começa recolhido.
- **Containers: ações em lote só no que o filtro mostra**: *Selecionar todos* marca e desmarca apenas os containers visíveis, sem apagar a seleção dos escondidos, e a barra de lote avisa quantos selecionados estão ocultos pelo filtro.
- **Containers: logs em tela grande**: o modal ocupa quase a tela toda (com tela cheia), a fonte vai de 11 a 18 px, o filtro por nível (ERROR, WARN, INFO, DEBUG, TRACE, com contagem) tem *Ocultar DEBUG/TRACE* para achar os erros de um WTA em TRACE, e as linhas de stack trace seguem o nível da linha de erro. A busca destaca as ocorrências e navega com Enter e Shift+Enter, há janela de tempo (5 min, 1 h, hoje), até 5.000 linhas, e o log avisa quando o Docker já descartou o início. Baixar e copiar levam as linhas mostradas; o escudo copia com senhas e tokens mascarados.
- **Containers: log ao vivo**: no aplicativo desktop o *Live* acompanha o log de verdade (`docker logs -f`), reconecta sozinho quando o container reinicia e guarda as últimas 20 mil linhas. No navegador continua atualizando a cada 3 s.
- **Containers: console**: a aba *Console* do modal roda comandos no container (`docker exec`, sem terminal interativo, até 60 s e 2 MB), com histórico, cancelamento e sugestões por tipo: *Falhas no Karaf*, nível de log e arquivos de log no WTA; listener, sessões e locks no Oracle; processos java e redirecionadores, endereço do WTA e versão do jar no WSH. O que só lê roda com um clique; o que altera o container pede confirmação. Para vim ou sqlplus interativo continua o terminal externo.
- **MCP: `docker_run_read_command`**: roda um comando de leitura do catálogo do console no container, só pelo id, e `docker_get_container_logs` aceita até 5.000 linhas e `since` (`5m`, `1h` ou data).
- **Evidências de API pelo MCP**: `qa_save_scenario_run_as_evidence` salva uma execução da Validação de API como sessão editável na tela *Evidências* e como relatório HTML na pasta `evidencias`, a partir do id de `qa_list_scenario_runs` ou do `requestId` de `qa_run_api_scenario`. Issue, tipo (`dev` ou `qa`), responsável e versão são opcionais. A chamada não repete a requisição à API e é idempotente: salvar a mesma execução de novo devolve a sessão existente.
- **Autenticação WTA nas tools HTTP do MCP**: `http_send_request` aceita `authMode` (`none`, `bearer` ou `settings-wta`). Com `settings-wta` usa o login e o token WTA das Configurações e a URL WTA configurada, sem exigir que senha ou token passem pelo assistente.

### Segurança
- **Console do container**: comando livre só no aplicativo desktop. O navegador e o MCP só executam os comandos de leitura do catálogo, escolhidos por id, nunca texto livre. O que pode trazer senha (como as variáveis de ambiente) sai mascarado, e a sessão copiada também.
- **Evidências de API**: a prova gravada mascara tokens, senhas e cookies, inclusive em URLs, cabeçalhos, corpos e mensagens de erro de transporte.
- **Tools HTTP do MCP**: o retorno de `http_send_request` mascara tokens e cabeçalhos de autenticação.

### Corrigido
- **Containers: console em distro WSL**: o `wsl --` expandia `$VAR`, `$(...)` e crases no WSL antes de chegar ao container (`$(id -un)` voltava o usuário do WSL e `v$session` virava `v`). Os comandos agora chegam ao container como foram escritos.
- **Containers: comandos do Oracle no console**: rodam como o usuário `oracle`, direto na imagem Oracle Free e com `su -p oracle` na imagem do INFR-Docker, que entra como root. Sem `ps` na imagem, a lista de processos lê `/proc`.

## [1.92.0] - 2026-12-09
### Adicionado
- **Rotinas: botão "Rotina 814"**: no *Catálogo de Rotinas*, mostra a versão instalada e a disponível dos objetos de banco que impedem a 814 de abrir (`LOGISTICA` e `PERMISSAO_ACESSO.930`, o aviso "É necessário atualizar as rotinas abaixo" do PCINF000) e atualiza os pendentes, com confirmação antes de alterar o banco do WTA. Depois de atualizar, *Abrir rotina 814* abre a rotina. Exige o login do WTA configurado.

### Segurança
- A consulta e a atualização só aceitam rotinas conhecidas (código numérico), recusam URL do WTA insegura (metadados de nuvem) sem enviar o token e o token só vai ao WTA configurado.

## [1.91.0] - 2026-12-07
### Adicionado
- **Integração: envio pelo WSH na linha do lote**: o envio pelo WSH sai direto da linha do lote, sem abrir outra tela.
- **Integração: log de erros**: em *Integração ponta a ponta*, o *Log de erros da integração* lista os erros para analisar, com período escolhido na tela.

## [1.90.0] - 2026-12-07
### Adicionado
- **Jira & Zephyr (MCP)**: nova tela em *Qualidade* para criar bugs e casos de teste. Você escolhe o modelo (Criar bug, Gerar casos de teste, Gerar automação ou Casos de teste fim a fim), preenche a issue e copia o prompt para o Copilot do VS Code.
- **Enviar pelo MCP**: o prompt pode ser executado pelo GitHub Copilot CLI com os servidores MCP escolhidos. Para o Zephyr, *Abrir no Copilot interativo* abre uma janela para responder as confirmações.
- **Servidores MCP em Configurações**: em *Integrações & Tokens*, importe o `mcp.json` que já existe na máquina (VS Code, Claude ou Copilot CLI) ou cadastre um servidor à mão. Segredos ficam criptografados e a tela nunca mostra o valor.
- **Provedor GitHub Copilot CLI**: a IA do Hub pode usar o Copilot CLI, sem chave de API. Cada resposta avisa que consome créditos da conta Copilot.

## [1.89.1] - 2026-12-07
### Alterado
- **Ajuda da Base de Conhecimento reescrita**: a Central de Ajuda tem perguntas curtas sobre a Base de Conhecimento compartilhada: o que é e onde usar, como conectar e importar, como usar o **GitHub Copilot CLI** como motor do chat sem chave de API, como ler as fontes `[n]`, como ler a tela de Divergências e o que fazer em cada erro. O card do módulo Documentação e o tour citam as abas novas.

## [1.89.0] - 2026-12-07
### Adicionado
- **Evidências de dev e QA**: uma mesma evidência serve para o desenvolvedor e para o QA, com passos pelo Zephyr DC e gravação em MP4.
- **Base compartilhada: chat com trechos**: o chat mostra os trechos usados na resposta, com tabelas e um aviso enquanto o modelo responde.

### Corrigido
- **Base compartilhada**: o chat deixa de depender da IA para mostrar os trechos quando o modelo demora ou falha.

## [1.88.0] - 2026-12-07
### Adicionado
- **Evidências: passos do caso pelo Zephyr Data Center**: a lista de passos de um caso de teste vem direto do Zephyr DC, sem copiar e colar.
- **Evidências: prova de API no passo**: o passo de teste aceita a prova de uma chamada de API (requisição, resposta e regras), com o resultado publicado junto ao caso.

## [1.87.0] - 2026-12-04
### Adicionado
- **Evidências: gravação em MP4**: a gravação de tela sai em MP4 e você escolhe a qualidade do vídeo (alta, média ou leve) antes de gravar. Arquivos menores para anexar no Jira.

## [1.86.0] - 2026-12-04
### Adicionado
- **Base compartilhada: busca sem IA**: a Base de Conhecimento ganhou o botão *Só buscar na base*, que mostra os trechos encontrados sem chamar o modelo. Use quando quiser conferir a fonte sem gastar créditos de IA.

## [1.85.0] - 2026-12-04
### Adicionado
- **Evidências: passos do caso de teste (QA)**: *Passos do caso* cola o roteiro de um caso (Zephyr ou lista) e cria um passo para cada linha, com Dados de teste e Resultado esperado quando vêm em colunas (Tab ou `|`). Cada passo ganhou o campo *Dados de teste*, que sai no relatório.
- **Evidências: reprovados em destaque (QA)**: o relatório e os Slides listam os passos reprovados e pendentes logo abaixo do resumo, com link para o passo.
- **Evidências: filtro ao personalizar o relatório**: *Só reprovados*, *Só aprovados* e *Reprovados e pendentes*.
- **Evidências: mover passo**: setas para subir, descer e levar ao início ou ao fim da lista.

### Alterado
- **Evidências de desenvolvimento**: sem resultado do passo, esperado/obtido, roteiro de reexecução e gravação de cliques; o relatório, o comentário do Jira e a descrição do PR mostram só os passos e as provas.
- **Evidências: PDF mais rápido**: os prints são lidos em paralelo e o PDF sai de uma cópia que referencia os arquivos, sem decodificar um HTML de centenas de MB. Margem A4, passos longos podem quebrar entre páginas e os Slides não deixam mais página em branco.

### Corrigido
- **Evidências: gravação de cliques**: o primeiro clique fora do Hub era descartado enquanto o Hub ainda tinha o foco; agora vale a janela sob o cursor.

## [1.84.1] - 2026-12-04
### Corrigido
- **Jira: autenticação com Bearer**: as chamadas ao Jira usam sempre `Authorization: Bearer` com o PAT do Data Center. Antes, algumas chamadas falhavam quando o token estava salvo no formato de nuvem (usuário e token); agora basta o PAT em *Configurações › Integrações & Tokens*.

## [1.84.0] - 2026-12-03
### Adicionado
- **Evidências: duplicar passo**: botão no cabeçalho do passo cria uma cópia logo abaixo, com print próprio, roteiro e provas. Nas provas de API/SQL ficam a requisição e as regras, e a resposta é limpa para rodar de novo; o resultado volta a Pendente.
- **Evidências: repetir chamada**: toda prova de API/SQL ganhou *Repetir chamada* / *Repetir consulta*, que executa de novo e atualiza a própria prova (antes só existia *Rodar como Depois*, para provas "Antes"). Quando a chamada falha, dá 4xx/5xx ou reprova nas regras, a prova mostra um aviso e o botão fica destacado.
- **Evidências: remover vídeo**: o vídeo de um passo ganhou *Remover vídeo* (apaga o arquivo e tira da lista de gravações; o passo e as provas continuam). Excluir o passo inteiro agora também apaga a gravação, que antes ficava órfã na pasta e no relatório. Uma nova gravação não sobrescreve mais um arquivo existente depois de apagar outra.

## [1.83.1] - 2026-12-03
### Corrigido
- **Base de Conhecimento atrás de proxy corporativo**: o chat da Documentação e o *Testar conexão* falhavam com `SELF_SIGNED_CERT_IN_CHAIN` quando a rede inspeciona o SSL. As chamadas agora usam a pilha de rede do Electron, que confia na CA da empresa instalada no Windows. Se o certificado continuar não confiável, a mensagem orienta a instalar a CA.

## [1.83.0] - 2026-12-03
### Adicionado
- **Configurações › Integrações & Tokens**: URL, e-mail e token do Jira, Confluence e Zephyr passam a ser cadastrados uma vez só. Tela de início, Evidências (publicar no Jira), tarefas do Git, indexação de Docs e fontes de Qualidade leem desse cadastro.

### Alterado
- **Cypress/TAUT**: *Sincronizar .env com Oracle Ativo* também grava URL e token do Jira/Zephyr, mas só nas variáveis que o `.env` do projeto já declara (`JIRA_TOKEN`, `ZEPHYR_API_TOKEN` e similares).
- Fontes de Docs (Jira/Confluence) já não exigem token: em branco, herdam o cadastro único. Token próprio da fonte continua valendo e tem prioridade.
- Jira Cloud (com e-mail) agora autentica com Basic em todos os módulos; sem e-mail continua Bearer (Server/Data Center).

### Segurança
- Os tokens do cadastro único ficam criptografados em repouso (AES-256-GCM), não voltam para a tela e só são reaproveitados se a URL não mudar.

## [1.82.0] - 2026-12-03
### Adicionado
- **Evidências: remover só o print**: cada passo com print ganhou *Remover print*, que apaga a imagem e o marcador do clique e mantém o passo, as provas e o roteiro. Antes só dava para excluir o passo inteiro.
- **Evidências: menu *Gerar relatório***: HTML, PDF, slides (HTML e PDF) e *Abrir pasta da evidência* ficam num único botão, que abre ao clicar ou ao passar o mouse. *Salvar*, *Publicar no Jira…*, *Descrição do PR* e *Personalizar relatório…* deixam de ter botões escondidos.
- **Evidências: monitores com nome legível**: a fonte de captura mostra, por exemplo, *Monitor 2 · à direita do principal · 2560×1440* (numeração pela posição física) e uma miniatura do que será capturado.

### Alterado
- **Evidências: fluxo em uma tela por vez**: sem evidência aberta, a tela mostra *Nova evidência* e o *Histórico*; com uma aberta, o trabalho ocupa a largura toda e o botão *Voltar à lista* retorna. O formulário de nova evidência é limpo depois de criar.
- **Evidências: barra de captura compacta**: *Tirar print* (com o atalho `Ctrl+Shift+E` no botão) é a ação principal; *Passo sem print*, *Gravar cliques* e *Gravar vídeo* ficam numa linha secundária, junto da opção *Após o print*. O passo a passo numerado foi removido.
- Excluir um passo com print, vídeo ou provas pede confirmação.

### Corrigido
- **Gravar cliques**: clicar no próprio Hub antes de o foco trocar podia virar passo; agora é ignorado. Falha ao registrar um clique aparece na tela (antes só no log). O passo é nomeado pela janela clicada (*Clique em …*) e o anterior se recolhe a cada novo clique.
- **Captura em monitor secundário maior que o principal** saía com resolução reduzida.

## [1.81.0] - 2026-12-03
### Adicionado
- **Botão Início**: a tela de boas-vindas ganhou volta. Há um botão *Início* no cabeçalho e no menu lateral, além do atalho **Alt+I**. Reaberta no meio do uso, ela não repete a animação de abertura e o botão principal vira *Voltar ao Hub* (Esc também volta), sem trocar de aba.
- **Descanso automático**: no rodapé da tela de início, *Descanso automático* faz a tela voltar sozinha depois de 5, 10 ou 30 minutos sem mexer no mouse nem no teclado. Vem desligado.

### Corrigido
- **Publicar no Jira**: quando o PDF do relatório não podia ser gerado, o erro culpava o Jira ("Não consegui falar com o Jira") e não havia saída. Agora a mensagem diz que foi o relatório, com o motivo, nada é publicado e aparece **Tentar só com o comentário (sem anexos)**; o relatório fica na pasta da evidência para anexar à mão.
- **Copiar comentário/erro** na publicação no Jira falhava com `NotAllowedError: Write permission denied`; agora cai no copiar do navegador quando a Clipboard API é negada.

### Alterado
- **Nome dos relatórios**: os arquivos gerados passam a ser `relatorio_<ISSUE>` e `apresentacao_<ISSUE>` (ex.: `relatorio_WT-123.pdf`), com a issue tirada da tarefa da evidência. Sem issue, o nome continua `relatorio`.
- **Tela de início melhor aproveitada**: menos margem lateral, grade em duas colunas a partir de telas pequenas, cartão da semana que empilha os números sobre as barras quando está estreito, previsão do clima visível em mais alturas e, no cartão *Continuar de onde parou*, as outras issues em andamento no espaço que sobrava.

## [1.80.0] - 2026-11-29
### Adicionado
- **Chat da Base de Conhecimento com o GitHub Copilot CLI**: em *Configurações → IA & LLM → Base de Conhecimento*, *Quem escreve a resposta do chat* ganhou a opção **GitHub Copilot CLI (usa a sua licença do Copilot)**, para quem não tem chave de API de nenhum provedor. O Hub passa os trechos da base ao `copilot` e mostra a resposta com as fontes `[n]`. Instale com `npm install -g @github/copilot` e rode `copilot login` uma vez; o botão *Testar Copilot CLI* confere o executável e o login. O caminho do executável e o modelo são opcionais.

### Segurança
- O Copilot CLI roda só para escrever texto: as ferramentas do agente (terminal, criação e edição de arquivos, web) ficam desligadas, ele não faz perguntas ao usuário e não lê as instruções do diretório. O prompt vai pela entrada padrão, nunca na linha de comando, e o caminho do executável e o modelo são validados. O Hub não guarda nenhuma credencial do Copilot: a autenticação é a do próprio CLI. Os trechos da base são enviados ao Copilot.

## [1.79.0] - 2026-11-28
### Adicionado
- **Divergências código × TDN**: na página *Documentação*, a aba *Divergências código × TDN* lista cada documento de código ligado a uma página do TDN, do mais divergente ao mais alinhado, com a similaridade e filtro por status (*Diverge*, *Revisar*, *Alinhado*). Cada par mostra o que existe **só no código**, o que existe **só no TDN** (rotas em destaque), o que é comum e o link da página do TDN. A comparação é por nomes de rotas, campos e tabelas, não pelo sentido do texto: confira os itens antes de concluir que algo está errado.
- **Campos padrão de resposta sempre visíveis**: campos de envelope, paginação e erro (`detailedmessage`, `hasnext`, `data`, `page`...) que existem só de um lado aparecem numa lista à parte, fora da nota, para que um campo de erro que o TDN documenta e o código não devolve não passe despercebido. Os documentos de código sem página do TDN ligada ficam numa lista recolhida.

## [1.78.2] - 2026-11-28
### Corrigido
- **Pacote do servidor MCP no build do instalador**: o `build:electron` falhava ao gerar a pasta `mcp/` ("No loader is configured for .node files") porque o `@anush008/tokenizers`, usado pelos embeddings da Base de Conhecimento, não estava na lista de módulos nativos do empacotador. O build avisava e seguia, então o `mcp/` e o `LEIA-ME.txt` podiam sair sem o servidor MCP completo. A 1.78.1 não foi publicada por causa disso.

## [1.78.1] - 2026-11-28
### Alterado
- **Base de Conhecimento: link de origem das páginas do TDN**: ao importar, a linha `Fonte: <url>` no começo da página do TDN passa a ser o link de origem do documento (o frontmatter `sourceUrl`, quando existe, continua valendo). As respostas do chat e as tools `kb_*` passam a mostrar o link para abrir a página original.

## [1.78.0] - 2026-11-28
### Adicionado
- **Base de Conhecimento compartilhada (Agile Space)**: em *Configurações → IA & LLM* informe a URL e a chave de API do servidor e a pasta do clone do prompt-hub. *Testar conexão* confere o acesso e *Importar prompt-hub* envia a documentação das APIs Java, as páginas do TDN, os prompts e as skills em lotes; o servidor só grava o que mudou.
- **Chat com a Base de Conhecimento**: na página *Documentação*, a aba *Base compartilhada (APIs Java + TDN)* responde perguntas com o motor de IA ativo do Hub, a partir dos trechos recuperados. A resposta cita as fontes `[n]` (com módulo, origem e link do TDN), mantém o contexto da conversa e, quando código e TDN dizem coisas diferentes, mostra as duas versões. Dá para limitar a *Só código* ou *Só TDN*. Sem trechos na base, avisa que não encontrou em vez de inventar.
- **Busca híbrida com embeddings locais**: o botão *Gerar embeddings* baixa uma vez o modelo multilíngue (paraphrase-multilingual-MiniLM-L12-v2, cerca de 135 MB, do huggingface.co) e calcula, neste computador, os vetores dos trechos que o servidor ainda não tem. Depois disso, `kb_search` e `kb_ask_context` passam a combinar texto e significado, e a pergunta também é vetorizada aqui.
- **Tools MCP `kb_*`**: `kb_search`, `kb_ask_context` (fontes numeradas e prompt pronto, sem LLM no servidor), `kb_list_divergences` (código x TDN), `kb_sync_embeddings` e `kb_import_folder`. Total de 190 tools.
- **Importação mais fiel**: documentos gerados inteiros indentados (que o Markdown tratava como bloco de código) são normalizados, e mapeamentos que começam com `1. Definição do Endpoint` passam a ter o título `Mapeamento da API: MÉTODO /url`.

### Segurança
- A chave de API da base fica criptografada em repouso como as demais credenciais e nunca volta para a tela; a importação lê só a pasta definida nas configurações, nunca um caminho enviado pela IA.

## [1.77.0] - 2026-11-27
### Adicionado
- **WinThor & WSL: painel "o que fazer agora"**: logo abaixo do cabeçalho, uma faixa diz em uma frase o estado do ambiente e oferece a próxima ação (*Usar a distro do WinThor*, *Ligar o Docker*, *Criar o ambiente*, *Subir WinThor*, *Abrir o portal do WTA* ou *Atualizar o WSH*), com as quatro etapas (Docker ligado, containers criados, ambiente no ar, WSH rodando) e a atual em destaque. Quando o Runtime está no Docker do Windows e a distro do WinThor existe, a faixa avisa e troca com um clique, em vez de mostrar tudo como inexistente.
- **WSH: atualizar o jar do container**: nos utilitários do WSH, a aba *Atualizar WSH* mostra a versão do jar em uso, consulta se a TOTVS publicou a versão nova, baixa o instalador oficial (conferindo o MD5) e tira o `winthor-integracao-core.jar` de dentro dele, sem executar nada no Windows. Antes de trocar, confere o que o jar exige do WTA (`dependencies.json`) contra as features instaladas no Karaf; o *Atualizar container* guarda o jar anterior ao lado, grava o novo, reinicia o container e espera o log confirmar a subida. *Voltar a este jar* restaura o backup. Só no aplicativo desktop.
- **WSH: onde achar e o que escolher**: o botão verde *Atualizar WSH* aparece no cartão do container do WSH e no nó WSH da topologia, e abre a aba direto (antes só havia *Utilitários WSH*, que sempre abria no Gerador MD5; o atalho *Rotina 2650* da topologia também passa a abrir a aba certa). A aba segue três passos (*Escolha a versão*, *Conferência*, *Atualizar*), lista as versões publicadas pela TOTVS com data e tamanho (marcando a em uso e a mais recente), aceita um instalador `.exe` ou jar escolhido no computador quando não há acesso ao servidor e tem *Apagar os instaladores baixados*.
- **MCP: atualizar o WSH**: 7 tools `wsh_*` (185 no total) fazem o mesmo pelo assistente: `wsh_get_jar_info` (versão e exigências do jar em uso), `wsh_list_installers` e `wsh_check_installer` (o que a TOTVS publicou), `wsh_prepare_update` (baixa ou usa um arquivo local, extrai e confere o WTA sem mexer no container), `wsh_clear_downloads`, `wsh_apply_update` e `wsh_rollback_jar` (trocam o jar e reiniciam; marcadas como destrutivas, então o modo `HUB_MCP_MODE=readonly` não as registra).

### Alterado
- **WinThor & WSL: telas sem jargão e sem informação errada**: os cartões da topologia passam a dizer *NO AR* (com a porta), *PARADO* ou *NÃO CRIADO* (antes tudo era "OFF", e nomes inventados como `oracle-winthor` apareciam como se existissem); o selo da pilha diz *Ambiente parado* ou *não criado* em vez de "parcialmente ativa"; "Oracle XE 11g" virou *Banco Oracle* (a versão varia); o WSH deixou de exibir a porta `:8080` que não era a dele; *Atualizar WSH* só aparece com o container do WSH criado; o erro cru do `wsl.exe` ao listar os ambientes virou o motivo provável e o que fazer; os botões do cabeçalho e o tour explicam o que cada um faz. A tela Containers ganhou uma linha dizendo o que ela lista e que o ambiente WinThor se liga em WinThor & WSL.
- Nova dependência `7z-wasm` (7-Zip em WebAssembly) para abrir o instalador do WSH, empacotada fora do `app.asar`.

## [1.76.2] - 2026-11-24
### Adicionado
- **Evidências: copiar o comentário do Jira**: o modal *Publicar no Jira* ganhou *Copiar comentário*, que copia o texto exato no formato do Jira para colar na tarefa à mão. A mensagem de falha também ganhou *Copiar erro*.

### Corrigido
- O erro ao publicar no Jira agora mostra o endereço chamado (sem token), para conferir se falta um caminho extra na URL base.

## [1.76.1] - 2026-11-24
### Corrigido
- **Evidências: erro ao publicar no Jira**: o aviso genérico "O Jira respondeu HTTP 404" agora diz em qual etapa falhou (anexar o relatório, o PDF, um vídeo ou postar o comentário), mostra a mensagem do próprio Jira e o motivo provável (anexo desativado, falta de permissão *Criar anexos* ou *Adicionar comentários*). O token nunca aparece na mensagem.
- Quando o Jira recusa o anexo e nada foi enviado, o modal oferece *Tentar só com o comentário (sem anexos)*; a prévia deixa de listar anexos nesse modo. Se o comentário falhar depois de anexar, o aviso informa que repetir duplicaria os anexos e esse atalho não aparece.

## [1.76.0] - 2026-11-24
### Adicionado
- **Evidências: descrição do pull request**: o botão *Descrição do PR* abre um resumo em Markdown da evidência para colar na descrição do PR, dentro do limite de 4000 caracteres. Traz título, tarefa, resultado, responsável, ambiente, links (PR das versões, vídeos, API) e os passos com suas provas em uma linha (`API GET http://… → 200 OK · 12 ms · regras ✅`). O texto é editável, mostra o contador de caracteres e tem o botão *Copiar*.
- Quando o resumo passa do limite, ele tira o esperado/obtido dos passos aprovados, depois as provas, e por fim corta passos do fim avisando quantos ficaram de fora. Cabeçalhos das chamadas (token) e corpos de resposta nunca entram; prints, vídeos e respostas completas ficam no relatório anexo.

## [1.75.0] - 2026-11-24
### Adicionado
- **Evidências: links opcionais**: em *Dados da evidência*, cadastre o PR de cada versão, vídeos hospedados fora do Hub, a URL da API ou outros links, cada um com tipo, rótulo e URL. Eles saem na capa do relatório (HTML, PDF e slides) como links clicáveis e no comentário do Jira (`[rótulo|url]`), e a prévia da publicação já os mostra. Na reexecução os links vão para a nova evidência.

### Segurança
- **Evidências**: só `http://` e `https://` são aceitos nos links, sem usuário e senha na URL, e o relatório revalida o que lê do disco, para que o HTML gerado nunca tenha um link `javascript:` ou `file:`.

## [1.74.0] - 2026-11-24
### Adicionado
- **Evidências: colar cURL na prova de API**: *Copiar como cURL* do navegador ou do Postman (ou `GET http://...`) preenche método, URL, cabeçalhos e corpo de uma vez. A URL agora quebra em linhas para dar para conferir a query string.
- **Evidências: token do ambiente**: a caixa *Autenticar com o token do ambiente* usa `Bearer {{TOKEN}}` do ambiente do API Studio sem gravar o valor real. Ao importar um cURL com o mesmo token do ambiente, ele é trocado por `{{TOKEN}}`.
- **Evidências: dados editáveis**: tarefa, título, tipo, responsável e ambiente podem ser alterados depois de iniciar, em *Dados da evidência*.
- **Evidências: publicação com conferência**: *Publicar no Jira…* abre um modal com a tarefa (e seu título e status), os anexos e o comentário exato que será postado. Nada é enviado antes de confirmar. Vem preenchido e avisa se há passos pendentes.
- **Evidências: regras de aprovação com atalhos**: o campo explica como funciona (todas as regras precisam passar) e tem atalhos como *+ Status 200*, *+ Linhas ≥ 1* e *+ Tempo < 500 ms*.

### Alterado
- **Evidências**: o rodapé tem *Salvar* como ação principal. *Publicar no Jira…* fica ao lado, em destaque menor, e os outros formatos (PDF, slides, pasta) ficam recolhidos.
- **Evidências: tarefa opcional**: dá para evidenciar sem tarefa. Só a publicação no Jira exige a chave, que fica guardada na evidência depois de publicar. O relatório mostra "Tarefa: -" quando não há.

### Corrigido
- **Evidências e API Studio**: a falha de conexão deixou de aparecer como "Falha ao executar requisição HTTP" sem explicação. Agora diz o que houve (conexão recusada em `host:porta`, host não encontrado, rede/VPN) e avisa de variável `{{...}}` sem valor antes de chamar.
- **Evidências**: a regra `contem texto` deixada com o texto de exemplo explica que é preciso trocar pelo que deve aparecer.

### Segurança
- **Evidências**: credenciais digitadas em claro nos cabeçalhos (`Authorization`, `Cookie`, `X-Api-Key` e similares) são mascaradas no registro da prova, no relatório e no anexo do Jira. A chamada continua usando o valor completo; valores com `{{variável}}` ficam como estão.

## [1.73.0] - 2026-11-24
### Adicionado
- **Evidências: convite de prova depois do print**: ao tirar um print (botão, atalho ou clique gravado), o passo novo abre expandido e pergunta se você quer provar também com um dado: chamar uma API, consultar o banco, colar texto ou seguir só com o print. A prova de API já vem preenchida com a última requisição da evidência (método, URL, cabeçalhos, corpo e ambiente).
- **Configuração do convite** em *Configurações → Qualidade → Evidências*: perguntar (padrão), abrir direto a prova de API ou não sugerir nada. O mesmo seletor aparece na tela de Evidências.

### Alterado
- **Evidências**: a barra de captura mostra o fluxo (capturar, complementar, gerar o relatório) com *Tirar print* como ação principal, e gravar cliques e vídeo ficam num grupo *Automático*.
- **Evidências**: cada passo é um cartão recolhível, com o resultado em três botões (Pendente, Aprovado, Reprovado) e, por dentro, print, provas, resultado do teste e roteiro. O roteiro de reexecução fica fechado até haver ações, e *Reexecutar roteiro* passou para o cabeçalho da lista de passos.
- **Evidências**: as ações de prova dizem o que fazem (*Chamar API e anexar ao passo*, *Só anexar (vou colar o resultado)*).

### Corrigido
- **Evidências**: mensagens com acento corrompido (gravação salva, sessão não aberta, anexos não enviados por tamanho).

## [1.72.0] - 2026-11-23
### Adicionado
- **Console do Karaf por janela real (Windows)**: o Hub abre a janela do `winthor.bat` e lê o console dela, então o comando responde na hora e o texto vem sem sequências soltas. O modo `pipe` continua disponível nas configurações (`karafEmbeddedMode`).

### Alterado
- **Menu**: *Deploy & Esteiras* passa para o grupo *Desenvolvimento & Entrega* (antes *Desenvolvimento & DevOps*), junto de Git & Azure DevOps. Ajuda e tour atualizados.
- **Tela de início**: sem scroll em monitor pequeno e sem cabeçalho repetido.
- **Editor SQL**: a grid de resultados agora é editável também em consultas `SELECT * FROM tabela WHERE ...` (antes só sem filtro). Duplo-clique na célula edita e *Aplicar* grava. Consultas com JOIN, subquery ou agrupamento continuam somente leitura.
- **Git**: o destino do Pull Request nunca fica igual à branch atual; o motivo de um PR indisponível aparece uma vez, fora do botão; sem os botões duplicados *Diff* e *Commitar*; plurais corretos nos textos.

### Corrigido
- **Editor SQL**: sessão expirada ou conexão caída sem alterações pendentes reconecta sozinha e repete a consulta, em vez de mostrar "Sessão não encontrada ou expirada".
- **Atualização**: quando o download falha, o card mostra o motivo e oferece baixar pelo navegador em vez de sumir.
- **Docker no WSL**: script de subida válido, erros legíveis e menos efeitos colaterais.

## [1.71.0] - 2026-11-19
### Adicionado
- **Regras de aprovação nas provas de API e SQL**: cada prova aceita regras (status, contém, linhas, tempo, json) e o passo é aprovado ou reprovado sozinho. Regra desconhecida reprova com uma explicação, para um erro de digitação nunca virar "aprovado".
- **Ambientes do API Studio nas evidências**: as provas de API resolvem as variáveis `{{...}}` do ambiente escolhido; o texto registrado guarda o `{{...}}` original.

### Alterado
- **Gravação de cliques**: cada clique guarda a janela de origem e é refeito a partir do canto dela na reexecução, esteja onde estiver. O print é do monitor onde o clique aconteceu, inclusive monitores à esquerda ou acima do principal (coordenadas negativas).

## [1.70.1] - 2026-11-19
### Corrigido
- **Abertura do app**: a abertura não passa mais despercebida. Ela só começa depois de a tela aparecer (antes terminava durante o carregamento e a pessoa via a tela preta e logo a tela de início) e, para quem já usa o app, dura cerca de 2 s em vez de 1,2 s, o bastante para o logo terminar de se montar.
- **Tela preta ao abrir**: enquanto o app carrega, a janela mostra o logo no lugar do preto, e a janela só aparece quando esse primeiro quadro está pronto.

### Alterado
- **Ajuda**: nova pergunta *Como funciona a abertura do Hub e como faço para pulá-la?* (Tela de início), com o `Esc`, a primeira vez e o caso das animações do Windows desligadas.
- **Documentação**: README, DOCKER.md e AGENTS.md também deixam de usar "cockpit".
- **Releases**: o título da release no GitHub passa a ser sempre *Hub Manager - vX.Y.Z*.

## [1.70.0] - 2026-11-19
### Adicionado
- **Terminal integrado**: console com abas (PowerShell, CMD, Git Bash, WSL, Bash e SSH) que fica preso embaixo ou ao lado da tela, ou abre em janela. Os perfis de terminal da máquina são encontrados sozinhos.
- **Saúde do sistema**: painel com gráficos de processador e memória ao longo do tempo.
- **Evidências com provas de API e SQL**: cada passo pode guardar uma requisição (executada pelo cliente HTTP do Hub) ou uma consulta SELECT/WITH (pelas conexões do app), com antes e depois lado a lado. As provas vão também para o comentário do Jira.
- **Evidências em slides**: o relatório sai em slides (HTML ou PDF em paisagem).
- **Gravação de cliques** (Windows): grava só o mouse, com print e marcador em cada clique. O roteiro de cada passo (clicar, digitar, tecla, esperar) pode ser reexecutado numa evidência nova; `Ctrl+Shift+Q` interrompe.
- **Ambiente ativo (INFR)**: ao aplicar o ambiente, o container e a distro do Karaf ficam associados a ele.

### Alterado
- **Abertura**: o logo se monta na tela (o quadro surge e as três faces do cubo encaixam), com fundo de pontos e uma varredura suave. O cartão de carregamento ganhou percentual grande e uma barra com um segmento por área. Dá para pular com `Esc`.
- **Primeiro acesso**: a tela "Vamos deixar o Hub do seu jeito" diz o que a configuração faz (detecta os caminhos, qualquer etapa dá para pular, tudo muda depois) e mostra as 7 etapas numa linha do tempo. O onboarding usa o mesmo fundo da abertura, com a linha do tempo acesa até a etapa atual.
- **Sem "cockpit" no app**: os textos falam do Hub (Configurar o Hub, Entrar no Hub, Iniciando o Hub, Karaf iniciado pelo Hub). O subtítulo do topo passa a ser *Central de Desenvolvimento & Automação* e o tema padrão se chama só **Âmbar**.
- **Tela de início**: hora ao lado do botão Entrar no Hub (antes "Entrar no cockpit"), cartões que entram em sequência e sem espaços vazios. "Continuar de onde parou" mostra as horas lançadas em destaque e o botão Abrir no Jira; o Jira do dia mostra o percentual da sprint; Ambientes mostra quais containers (ORA, WTA, WSH) estão rodando; Sua semana mostra as horas em cima de cada barra.

### Corrigido
- **Karaf embutido**: não falha mais ao iniciar quando a porta de debug (:5005) está reservada pelo Windows (Hyper-V/WSL2/Docker) ou já está em uso (`bind failed: Permission denied`). O Hub usa a próxima porta livre nessa sessão e avisa no console o motivo (com o processo que ocupa a porta), a porta nova e que o IntelliJ deve apontar para ela.

## [1.68.1] - 2026-11-05
### Corrigido
- **Nova versão (INFR-Docker)**: o terminal que cria a versão não quebra mais com `syntax error: unexpected end of file` e `ligando: command not found` quando o container do banco está parado ou ausente. O script agora é entregue ao WSL codificado, sem passar por aspas e `;` do Windows Terminal.

## [1.68.0] - 2026-11-04
### Adicionado
- **Jira na tela de início**: com um projeto Jira cadastrado em Documentação › Confluence & Jira, a tela de início usa a mesma credencial para mostrar **Continuar de onde parou** (a issue em que você lançou horas por último e quanto lançou naquele dia), **Jira · hoje** (a sprint ativa com o progresso e os dias que faltam, suas issues em andamento e as com prazo até hoje, cada uma abrindo no Jira) e as **horas lançadas desde segunda** em Sua semana. A saudação ganhou uma linha com o resumo do dia ("2 issues em andamento, 1 com prazo até hoje, a sprint termina em 4 dias, 1 ambiente no ar."). Só leitura, com a consulta guardada por 5 minutos; descrição e comentários das issues não são lidos.
- **Sem Jira, a tela de início não insiste**: no lugar dos cartões do Jira entram os **módulos mais usados na semana** (sem uso contado, Ambiente Dev, Database Studio, Deploy e Git), e cada um entra no cockpit direto na sua aba.
- **Tela ao entrar** (Configurações › Aparência): escolha a aba que o **Entrar no cockpit** abre. Sem escolha, o Hub abre na **última aba que você usou** (antes abria sempre no Ambiente Dev).
- **Etapa Tela de início no onboarding** (agora em 7 etapas): liga o Jira com URL, token pessoal e a chave do projeto (opcional), com **Testar conexão**, e escolhe a tela ao entrar. Sem chave de projeto, a busca de documentação lê só as suas issues, não o Jira inteiro.
- **Validação depois da criação ("Pronto para usar")**: o *Verificar ambiente*, que abre sozinho depois do Criar, deixou de dar "no ar" só porque a raiz do WTA responde. Agora confere, ponto a ponto:
  - banco aberto (healthy);
  - WTA ligado depois do banco;
  - Karaf sem bundle travado;
  - rota de login do WinThor registrada (`/winthor/autenticacao/v1/login`);
  - WSH achando as rotas do WTA (os serviços que dão 404 aparecem pelo nome).

  O ambiente só fica *Ambiente pronto para usar* com todos os pontos ok. O que o Hub resolve sozinho tem botão: **Ligar o banco**, **Reiniciar o WTA**, **Ligar o WSH**. Depois do botão, a conferência volta a rodar enquanto o container sobe.

### Alterado
- **Tela de início redesenhada**: cartões em grade com o mesmo visual no tema claro e no escuro (seguem a cor do tema), medidores de processador e memória, barras da semana de segunda a domingo (horas do Jira, ou automações do Hub sem Jira) e as novidades da versão numa faixa embaixo. Saíram os textos "ecossistema WinThor", "tudo carregado" e as dicas de teclado ("Enter para entrar"); Enter e Esc continuam funcionando.

### Corrigido
- **Nova versão com o banco de destino parado**: no `homolog` do Nathan o `oracle-homolog` já existia, parado. O script só disse "já existe; não é recriado" e ligou o WTA com o banco fechado, e o WTA travou com 5 bundles estourando o tempo. Agora o Criar liga esse banco e espera o healthcheck (até 10 minutos) antes do script. O *Verificar ambiente* também diz quando o WTA subiu antes do banco e oferece reiniciar o WTA.

## [1.67.2] - 2026-11-04
### Corrigido
- **Nova versão: Criar não parece mais um botão morto**. No ambiente do Nathan o Criar parava na conferência dos scripts (o `linux-winthor/scripts/wta_setup.sh` da pasta é anterior à imagem por versão e não conhece `--version`), mas a explicação ia para o fim da página, fora da vista. Agora essa conferência roda já na leitura e vira o primeiro ponto vermelho de "Antes de criar" ("Scripts do INFR-Docker desatualizados"), com o Criar desabilitado e o motivo no rodapé; a mensagem de qualquer falha do Criar rola até a vista; erro do IPC e os retornos que antes saíam calados agora dizem o que houve.
- **Como atualizar a pasta do INFR-Docker**: a instrução inclui `git config --global --add safe.directory <pasta>` para a pasta criada por um administrador (o git do usuário recusa com "dubious ownership" e o pull nem roda) e `git checkout -- <script>` quando o arquivo foi alterado na pasta e o pull o manteve.

## [1.67.1] - 2026-11-04
### Corrigido
- **Nova versão: features do próprio Karaf não impedem mais a criação**. No ambiente do Nathan, "Antes de criar" bloqueava com "Feature sem repositório na lista" para `spring 4.2.9.RELEASE_1`, `spring-aspects`, `spring-jdbc` e mais 12, porque só olhava os features.xml dos `repo mvn:` da lista. Essas features vêm dos repositórios que o Karaf já traz registrados (`featuresRepositories` do `etc/org.apache.karaf.features.cfg`) e dos `<repository>` que cada features.xml puxa, e o Karaf resolve por eles também. A leitura agora baixa esses XML (do `system/` do Karaf primeiro, depois do Nexus).
- **Nova versão nunca pede para editar a lista à mão**: feature que nenhum repositório da lista tem é resolvida sozinha. Primeiro o Hub procura o repositório na 801 (os serviços são liberados lá) e acrescenta a linha `repo mvn:` na lista, mantendo a versão pedida; se a 801 não tiver essa versão, a feature volta para a versão que os repositórios da lista têm; se ninguém tiver, ela **fica na versão atual e a criação segue**, com um aviso em vez do bloqueio. A dica depois de um build que para em "não existe em nenhum repositório da lista" também deixou de mandar editar o manifesto.
- **Recolher menu em monitor baixo**: com muitos módulos ligados, o menu lateral inteiro rolava e o botão *Recolher menu* ficava escondido lá embaixo. Agora só a lista de módulos rola; o logo e o botão de recolher/expandir ficam sempre à vista.
- **Clima da tela de início atrás do proxy da empresa**: a consulta ia pelo `fetch` do Node, que ignora o proxy e os certificados do Windows e só dizia "fetch failed". Agora vai pela rede do Chromium (a mesma do navegador), e quando ainda falha o cartão diz o motivo (DNS, proxy, certificado, firewall, sem internet ou tempo esgotado) com o código técnico.

## [1.67.0] - 2026-11-03
### Adicionado
- **Copiar relatório para suporte** (Assistente INFR → Verificar, e na mensagem do Gerar em Nova versão): um clique junta num texto só o que ajuda a achar o problema de um ambiente, em vez de prints do terminal, e copia para colar na conversa. O relatório traz a versão do Hub, a branch, o commit e as alterações locais da pasta do INFR-Docker, **se cada script conhece as opções que o Hub passa** (aponta o `wta_setup.sh` antigo), os arquivos `wta.env`/`.env` da versão, o Docker, as imagens, o disco e a memória, o estado e o fim do log de cada container e o log do Gerar (os primeiros erros com contexto, o fim e o do Gerar anterior). Senhas, tokens, `usuário:senha@` em URL, cabeçalhos Authorization e conexões do Oracle saem escondidos (`***`). O arquivo também fica guardado na pasta de dados do Hub (`diagnosticos`, os 20 mais recentes), para o caso de o navegador não deixar copiar.
- **A IA do Assistente INFR ajuda depois que o Gerar falha**: quando o Hub percebe que o Gerar parou (o ambiente é relido a cada 15 s), a IA lê uma versão compacta do relatório (resumo, scripts desatualizados, branch e alterações da pasta do INFR-Docker, containers, primeiros `[ERRO]` do log e o fim dele, tudo com senhas e tokens escondidos), explica o que aconteceu e traz os comandos para você copiar (ex.: `git fetch origin && git checkout feature/imagem-por-versao && git pull` quando o script está velho). Ela fala uma vez por falha e continua sem executar nada. Na caixa da IA dá para responder ("já atualizei a pasta") e **colar a saída do terminal** sem perder a conversa, e a tela Verificar ganhou o botão **Perguntar à IA** quando há falha.
- **Nova versão sem a frase com campos no meio**: a tela agora vai em passos: **1 · De onde copiar** (um cartão por ambiente, com a versão do WinThor e se está no ar, em parte ou parado), **2 · O que fazer com ele** (Atualizar para uma versão ou Só clonar, em cartões), **3 · O ambiente novo** (Nome, Versão do WinThor e Banco lado a lado, com rótulo em cima e dica embaixo) e **4 · Antes de criar**, que mostra uma faixa de resumo ("1 impede · 2 avisos · 11 conferidos") e abre a lista sozinha quando algo impede ou há aviso com comando para copiar. A caixa da IA fica no topo, como atalho. As marcas de campo preenchido pela IA, a versão travada no Só clonar e a leitura automática da prévia continuam como antes; os cartões são botões de verdade (`radiogroup`), navegáveis pelo teclado.
- **Ajustes da tela Nova versão depois do teste real**: o botão do rodapé e os textos da revisão, da IA e da Ajuda passam a dizer **Criar** ("Criar <nome>", "antes de criar", "a criação parou antes de terminar"), no lugar de Gerar; os cartões de origem e de modo seguem o padrão de rádio (setas movem e escolhem, Tab entra só no escolhido); a lista de "Antes de criar" tem um controle só (Ver/Ocultar detalhes, com tudo o que passou dentro) e o log e o comando ficam em "Registro técnico".
- **Verificar não fica mais preso em "Subindo"**: ambiente sem WSH conta como no ar quando não há criação em andamento, ou quando o log da criação mostra que foi sem WSH (`Sem --wsh-jar`, comando sem `--wsh-jar` ou o banner `Pronto: ambiente`) ("Banco e WTA rodando; este ambiente não tem WSH"); e o WTA com o Karaf travado, com bundles que estouraram o tempo de inicialização no log (`has timed out waiting for`), aparece como **"O WTA não termina de subir"**, com os bundles citados, mesmo quando a raiz responde HTTP 200. Só conta a subida atual do WTA: timeouts de antes do último start (`docker logs --timestamps` contra o `StartedAt`) são ignorados. Entrou também no catálogo de falhas da IA (agora 13), separado do Karaf ainda subindo.
- **O relatório lê o banco também no Oracle 23ai**: a leitura só-leitura usa o `ORACLE_HOME` e o `ORACLE_SID` do próprio container (o do XE 11g é só reserva) e entra no PDB `FREEPDB1` no 23ai; se o sqlplus não iniciar, o relatório diz "Não deu para ler o banco: o sqlplus não iniciou nesta imagem (<imagem>)" em vez da saída crua.
- **Mais conferências em "Antes de criar" (Atualizar e Só clonar)**, para pegar antes do Gerar o que o `new_version_env.sh` não corrige sozinho: a imagem `linux-winthor:<v>-debian` que é a mesma de outra tag ou do WTA de origem (o build seria pulado e o ambiente subiria com as features erradas; mostra `docker rmi` do nome), portas fixas da versão (SSH, JMX, JMS) em uso por outro WTA, `wta-<nome>`, `wsh-<nome>` ou o volume `wta-<nome>-data` de uma tentativa anterior (o script só reinicia o antigo; mostra os comandos para recriar, que você roda), outro ambiente da mesma versão que cairia no banco novo ao ser recriado, e jar ou `wsh-<origem>` inexistentes (o script pararia em "Jar do WSH não encontrado"). O Hub nunca executa os comandos que apagam algo.
- **Banco clonado da Central de Controle no relatório**: o relatório para suporte e o que a IA lê passam a trazer, só em leitura (`sqlplus -S / as sysdba` como `oracle` no container, sem senha), os objetos INVALID do schema do WTA e as linhas de `PCVERSAOBD` com a rotina terminando em espaço (trigger `TRG_PCGRUPOSCAMPANHAI_LOG_EXCL`, que causa "Falha na Atualização! '-1'" e ORA-04098).
- **A IA conhece as 13 falhas mais prováveis do Gerar** (scripts velhos, imagem repetida, porta em uso, container ou volume antigo, configuração por versão, banco da Central, Karaf ainda subindo, jar do WSH, WSH que recusa a versão, `Winthor.ini`, memória "Exited (137)" e disco): o prompt traz sintoma, causa e o que fazer, e o Hub aponta a que combina com o log. Comandos que apagam e o SQL de correção ficam só no texto, para rodar num ambiente de teste com backup.

### Corrigido
- **O Verificar ambiente não mostra mais o erro do build anterior**: ao gerar de novo um ambiente com o mesmo nome, a tela ficava parada na leitura do build que falhou (a releitura automática para quando a leitura é de falha) e mostrava o erro antigo enquanto o novo rodava. Agora cada Gerar tira o log do anterior do caminho (fica ao lado como `.prev`, que o relatório inclui) antes de abrir o terminal e a tela relê o ambiente do zero.
- **Gerar que para no meio aparece como falha**: se o script do Gerar parar com `[ERRO]` depois de criar só parte do ambiente (ex.: o banco foi restaurado e o WTA não subiu por "Flag desconhecida: --version"), o Verificar mostra "O Gerar parou antes de criar tudo", com o que foi criado, o que falta e a linha do erro, em vez de ficar em "Subindo" para sempre.

## [1.66.0] - 2026-11-03
### Corrigido
- **Scripts do INFR-Docker desatualizados avisam antes de abrir o terminal**: com a pasta do INFR-Docker numa branch antiga, subir o WTA de uma versão abria um terminal que só dizia "[ERRO] Flag desconhecida: --version". Agora, antes de abrir qualquer terminal (Oracle, WTA, WSH ou Nova versão), o Hub confere se cada script da pasta conhece as opções que vai receber, incluindo os que o `new_version_env.sh` chama por dentro, e diz qual arquivo está atrás e como atualizar a pasta.

## [1.65.0] - 2026-11-03
### Alterado
- **A tela de início fica até você entrar**: sem contagem, sem *Ficar nesta tela* e sem a opção *Abrir sempre nesta tela de início*. Ao abrir o Hub, ela mostra o resumo e entra só quando você clica em *Entrar no cockpit* (ou aperta Enter).
- **Tela de início reorganizada como painel**: saudação, data e *Entrar no cockpit* no topo; Este PC, Sua semana, Clima e Ambientes WinThor lado a lado numa grade da largura da tela (um embaixo do outro em tela estreita); Novidades da versão numa faixa embaixo.

### Corrigido
- **Nova versão: a lista que já existe também é conferida pelos repositórios**. O "Manter a lista da 40" reaproveitava o `versions/40.features` gravado antes da correção da 1.62.0, com feature numa versão que nenhum `repo mvn:` da lista tinha, e o build continuava parando em "não existe em nenhum repositório da lista". Agora a leitura baixa os features.xml das duas listas (a nova e a existente) e, antes de gerar:
  - a feature cuja versão não está em nenhum repositório da lista volta para a versão mais nova que eles têm, e o Gerar regrava só essa linha (a lista anterior fica ao lado como `.bak`);
  - a feature que nenhum repositório da lista tem, em versão nenhuma, impede o Gerar com o como resolver.

## [1.64.0] - 2026-11-03
### Alterado
- **Telas do INFR-Docker mais largas**: Nova versão, Primeiros passos, Início e as telas de Oracle, WTA e WSH usavam uma coluna estreita no meio do modal; agora usam a mesma largura do Verificar.

### Corrigido
- **Cartão de versão cortava a versão nova**: com atualização disponível, "v1.61.0 → …" escondia o número da versão nova atrás dos botões. Agora a versão aparece inteira e os botões descem de linha quando falta espaço.

## [1.63.0] - 2026-11-03
### Corrigido
- **Só clonar travava com imagem fora do padrão**: se a imagem do WTA de origem não diz a versão (ex.: `linux-winthor:1.93-debian`), o clone parava em "Não deu para saber a versão". Agora você informa a versão na frase e, ao gerar, o Hub marca a imagem da origem com o nome que o script procura (`docker tag`, sem copiar nada), e o ambiente sobe com ela, sem build.
- **Banco copiado de uma linha acima não impede mais**: criar uma versão menor que a da origem com o banco copiado dela (ex.: 39 a partir do master na 40) só avisa "O banco vem da 40", com a opção de um Oracle vazio. Antes impedia o Gerar sem ter conferido nada no banco.

## [1.62.0] - 2026-11-03
### Corrigido
- **Nova versão: feature sem repositório quebrava o build** ("Feature ... não existe em nenhum repositório da lista"). Ao subir uma feature pelo catálogo da 801, o Hub trocava a versão mesmo sem achar o repositório Maven dela, ou aproveitava o repositório de outra feature, ou de outra versão, só porque a versão batia. Agora só vale o repositório da própria feature (ou do artefato com o nome dela) na mesma versão; sem ele, a feature fica na versão de origem e aparece nas *puladas* com o motivo, em vez de o build falhar no Docker.

## [1.61.0] - 2026-11-03
### Adicionado
- **Tela de início na abertura**: para quem já usa o app, a abertura virou uma tela de início com o que é útil ver num relance:
  - *Este PC*: nome, processador e memória (atualizam a cada 5 s) e há quanto tempo está ligado;
  - *Sua semana no Hub*: automações dos últimos 7 dias, tempo economizado (a mesma conta do Meu uso) e os módulos mais usados;
  - *Clima*: temperatura, sensação, umidade, vento e a previsão de 3 dias da cidade que você informar ali mesmo. Usa o Open-Meteo (gratuito, sem chave) e **só o nome da cidade sai da máquina**; sem cidade, nada é consultado;
  - *Ambientes WinThor*: cada ambiente da distro, no ar, em parte ou parado;
  - *Novidades* da versão, com o atalho para ver todas.
- **Abrir sempre na tela de início**: uma opção na própria abertura faz o Hub não entrar sozinho; você entra quando quiser (Enter ou *Entrar*).

### Alterado
- **A abertura fica 8 s** antes de entrar sozinha (eram 3 s, sem tempo para ler), com a contagem no botão *Entrar agora*. Mexer num cartão (digitar a cidade, por exemplo) ou clicar em *Ficar nesta tela* segura a tela.

## [1.60.0] - 2026-11-03
### Adicionado
- **Causa do build que falhou, completa (Assistente INFR → Verificar)**: quando o build da Nova versão falha ao instalar as features, o log tem uma linha `[ERRO] ... não ficou instalada` por feature (151 numa lista de 140), mas só a **primeira falha de resolução do lote** é a causa. O Hub agora lê o log inteiro (não só o fim), acha esse primeiro erro e mostra: o que não resolveu (feature, bundle e pacote, cada um com a faixa de versão), a cadeia `caused by` do Karaf **sem cortar no meio**, "N falhas no log, mas só a primeira é a causa", um *Como resolver* e o texto completo do Karaf recolhido, com *Copiar*. Um `No matching features` que vem depois aparece à parte como outro problema (feature que nenhum repositório da lista tem).
- **Dependências pelos `features.xml` do Nexus (Nova versão → Antes de gerar)**: o catálogo da 801 quase não declara dependências entre features, então a conferência ficava vazia. O Hub agora baixa, de dentro do container do WTA de origem (mesma rede e mesmo login do build), o `features.xml` de cada repositório da lista (até 80, 8 por vez, uns 25 s) e confere a lista contra as faixas declaradas ("A exige B em [1.8,2), mas a lista tem B 2.0.0.1"): conflito bloqueia e diz a saída provável. Se não der para baixar, vira aviso e a prévia segue. Conferido contra os manifestos reais 38 e 39 (62 e 59 repositórios): 0 conflitos, sem falso positivo. **Limite**: só vê dependência declarada entre features; conflito de pacote entre bundles (`osgi.wiring.package`) vem dos jars e só o *ensaio no Karaf de origem* mostra antes do build, e a revisão diz isso.
- **Features que ficam na versão anterior**: o aviso passa a citar as mais atrasadas (2 ou mais linhas) e, se nenhuma conferência olhou o conflito delas com as que sobem, sugere ligar o ensaio no Karaf de origem. Ficar para trás é comum (muitas features passam anos na mesma linha), então não bloqueia.

## [1.59.0] - 2026-11-03
### Adicionado
- **Só clonar, sem mudar nada (Assistente INFR → Nova versão)**: ao lado de *Atualizar para uma versão*, a opção *Só clonar, sem mudar nada* cria o ambiente novo na **mesma versão** da origem (lida da imagem do WTA dela, ex.: `linux-winthor:39-debian` → 39), com a imagem que já existe: **sem o build de ~30 minutos e sem mexer nas features**. Não lê o catálogo da 801, não troca feature e não passa pela conferência de dependências, que foi o que derrubou o build de uma versão nova. O Hub confere a imagem, `versions/<versão>.features` (se faltar e o WTA de origem estiver no ar, grava a lista dele como está), as portas (propõe as próximas livres, já que as da versão estão com a origem), disco, memória e o banco.
  - O script fixa SSH, JMX e JMS do WTA pela versão: se o WTA de origem estiver no ar, o clone bloqueia e diz qual container parar.
  - Aviso: `wta.env.<versão>` e `.env.<versão>` são por versão e passam a apontar para o banco do clone; recriar a origem depois com eles a ligaria ao banco novo.
  - O WTA de origem parado e o login do WTA não impedem o clone (não há leitura do catálogo).

### Alterado
- **Configurações: cards das seções no desenho novo**:
  - *Preparação do debug* virou dois passos numerados: *Liberar a máquina* (serviços e processos) e *Subir o ambiente*. Os perfis de automação aparecem só para consulta, com o atalho *Editar em Ambiente Dev*. Lista vazia diz o que adicionar.
  - Campos que quase ninguém usa ficam em *Avançado*, recolhido: cookie e payload do WTA, programa por extensão, cookie da CCW, script próprio do Karaf e os parâmetros do motor de IA (nome, endereço, protocolo, temperatura, timeout e teto de uso). O *Avançado* já abre se tiver algo preenchido, e a busca abre o do campo encontrado.
  - Um só liga/desliga em serviços, processos, portas vigiadas, WinThor Start, Módulos e Uso (antes eram três desenhos).
  - *Salvar Motor* e *Salvar Fonte de Teste* viraram *Adicionar motor*/*Aplicar* e *Aplicar fonte*: só mudam o rascunho, que se salva na barra do rodapé.
### Corrigido
- **Configurações → IA & LLM**: o cartão do motor mostra o estado do teto de tokens assim que o motor é salvo no formulário (antes só depois de *Salvar alterações*), e o prompt de sistema do motor deixou de se perder ao editar; no painel *Meu uso → Uso de IA*, as tabelas por provedor, modelo e origem empilham em telas médias.

## [1.58.0] - 2026-11-03
### Adicionado
- **Uso de IA e teto de tokens**: cada chamada de IA que passa pelo Hub (tela, API REST e MCP) tem os tokens de entrada/saída registrados localmente por dia, provedor, modelo e origem (*IA conduz*, *Perguntar à documentação*, *Diagnóstico HTTP*, *MCP*), sem guardar prompt, resposta nem chave, e respeitando a *Contagem de uso*.
  - *Configurações → Meu uso → Uso de IA (tokens)*: totais de 7 dias, 30 dias ou tudo, por provedor, modelo e origem; o cartão de cada motor em *IA & LLM* mostra o resumo dos últimos 30 dias.
  - *Teto de uso* por motor (editar o motor): tokens por dia e por mês, vazio = sem teto. Aos 80% a resposta traz um aviso; ao atingir, a chamada é bloqueada no `LlmService` (vale para tela, REST e MCP) com mensagem em pt-BR dizendo qual teto estourou e como ajustar.
  - Preço por milhão de tokens (entrada/saída) opcional, digitado por você, para mostrar o custo estimado; o Hub não embute tabela de preços.
  - O contador é local e só enxerga o que passa pelo Hub: o limite de gastos do painel do provedor continua sendo a proteção real. *Apagar histórico* também zera o uso de IA.

## [1.57.0] - 2026-11-03
### Alterado
- **Assistente INFR redesenhado, sem menu lateral**: abre em *Ambientes*, com cada ambiente da distro como Oracle → WTA → WSH (estado e porta de cada parte) e a ação que faz sentido: *Iniciar*, *Abrir o WinThor*, *Verificar* ou *Copiar para outra versão*. As tarefas (Nova versão, Montar do zero, Verificar) abrem numa tela própria com o caminho de volta no cabeçalho; *Subir só o banco/WTA/WSH* e *Scripts e pasta* continuam acessíveis.
- **Nova versão numa tela só**: os quatro passos viraram uma frase ("Criar o ambiente v40 na versão 40, a partir do local, com o banco copiado"), *Ajustes* fechado com os valores à vista (portas, WSH, configuração, avançado) e *Antes de gerar*, uma lista única com a conferência da origem e a leitura do catálogo da 801. O que impede vem primeiro, com a ação ali mesmo (ex.: *Iniciar o local* quando a origem está parada); o que passou fica numa linha. O catálogo é lido sozinho quando a origem passa, e o rodapé diz o que será criado e tem o único *Gerar*.
- **IA conduzindo numa linha**: o pedido sai da tela de ambientes ou da própria Nova versão. A IA mostra a última coisa que disse e *Continuar* quando parou num bloqueio; os campos que ela preencheu ficam marcados e o que ela fez fica em *O que a IA fez*. O Gerar é o mesmo botão do rodapé, sem confirmação à parte.
- **Montar do zero** (antes *Primeiros passos*): as etapas feitas viram uma linha, a etapa da vez ocupa a tela e as seguintes aparecem apagadas.
- **Verificar**: o ambiente se escolhe por botões (sem digitar o nome); as três partes aparecem lado a lado e clicar numa abre o log dela em largura total, com o log do build quando houver. Os testes de terminal ficam recolhidos.

## [1.56.0] - 2026-11-03
### Adicionado
- **Deixar a IA conduzir (Assistente INFR → Nova versão)**: com um motor cadastrado em Configurações → IA & LLM, a pessoa descreve o que quer ("criar a versão 40 a partir do ambiente local, com o nome v40") e a IA preenche o formulário, lê a origem e confere, mostrando cada passo e o motivo. Ela só pode usar ações fixas (preencher campo, ler a origem, pedir o Gerar, conferir os containers, explicar); qualquer outra resposta é recusada. O que está bloqueado em vermelho ela não contorna: propõe a saída que a própria conferência oferece (por exemplo, banco vazio no lugar do clone) ou explica. **Quem confirma o Gerar é você** (o build leva uns 30 minutos); depois do build, *Conferir o ambiente* leva a verificação dos containers e o fim do log para a IA diagnosticar. Credenciais (senha do Nexus, tokens) são mascaradas antes de ir ao modelo, e os comandos que a IA sugere vêm só com *Copiar*, sem os que apagam ou param containers.
- **Prévia da Nova versão com o WTA de origem parado**: em vez de "Command failed", a mensagem diz que o `wta-<origem>` está parado (ou não existe) e como subir o banco e o WTA. Antes o script de leitura saía calado.

### Alterado
- **Central de Ajuda refeita** no desenho das Configurações: menu lateral por grupos (*Aprender*, *Suporte* e *Referência*) no lugar das abas horizontais, com busca no menu e os tours no rodapé dele.
  - *Busca*: acha perguntas, módulos e atalhos ao mesmo tempo, sem diferenciar acento (`configuracoes` acha *Configurações*). Escolher uma pergunta abre a resposta no lugar e rola até ela.
  - *Resolver problemas* (antes *FAQ*): campo para filtrar pelo texto do erro, assuntos com a quantidade de perguntas (os 8 maiores à vista e *Mais N assuntos* para o resto) e respostas fechadas por padrão, abertas quando há filtro. No fim, o atalho para perguntar à IA em Documentação.
  - *Visão geral*: ganhou *Comece pelo seu papel* (Desenvolvedor, QA, PO/SME) e *Problemas mais comuns*; a faixa de abertura ficou só com a situação deste PC e o próximo passo.

### Corrigido
- **Claude (Anthropic) recusando `temperature`**: modelos novos respondem 400 dizendo que o parâmetro está obsoleto. O Hub refaz a chamada sem ele e não o envia mais para aquele modelo.
- **Modelos locais com "thinking" (Ollama, ex.: qwen3)** gastavam o limite de tokens pensando e devolviam texto vazio no modo guiado; o Hub agora pede resposta direta ao Ollama nesse caso.
- **Atalho da Central de Ajuda**: o cabeçalho, o menu lateral e o README diziam `Alt+9`, mas esse atalho abre o API Studio. A Ajuda abre com `Alt+H`. O API Studio, que faltava na lista de módulos da Visão geral, entrou com o `Alt+9`.
- **Configurações → IA & LLM**: revisão da tela usando-a de ponta a ponta.
  - *Timeout*: dava para digitar só valores como 55 (o "4" de 45 já virava 5 a cada tecla); agora o piso de 5 s vale ao sair do campo.
  - *Presets*: escolher um preset depois de colar a chave não apaga mais a chave nem o prompt de sistema; a grade deixou de cortar os nomes com o menu lateral aberto; o formulário rola até a vista ao abrir (ficava abaixo da lista, parecendo que nada acontecera) e o exemplo da chave mostra o formato do provedor (`sk-ant-...`, `AIzaSy...`).
  - *Salvar Motor* avisa que a alteração só é gravada em *Salvar Configurações* (o selo *Não salvo* já aparecia, mas nada dizia o motivo).
  - O selo do cabeçalho não diz mais "ONLINE" sem testar nada: mostra *ATIVO* ou, em amarelo, *SEM CHAVE* (o Ollama local dispensa chave).
  - O modelo padrão do preset Anthropic e do `LlmService` passou de `claude-3-5-sonnet-20241022` para `claude-sonnet-5-5`. Motores já salvos não mudam.

## [1.55.0] - 2026-11-02
### Adicionado
- **Pré-checagem da Nova versão**: a revisão do passo 4 agora olha o que costuma derrubar o build ou o primeiro boot, lido em segundos pela distro:
  - *Portas do host*: as da versão (Oracle 15NN, WTA 80NN, SSH 81NN, JMX 10NN, JMS 616NN, WSH 90NN) em uso por um programa do Windows ou da distro bloqueiam; em uso por um container só avisam, porque pode ser o próprio ambiente que será recriado;
  - *Disco e memória*: avisa com menos de 15 GB livres para o Docker ou menos de 6 GB de memória disponível na distro (com a dica do `.wslconfig`);
  - *Rede*: avisa se a distro não alcança o Nexus do Karaf ou se ele pede login.
- **Ensaio da resolução (opcional)**: em *Avançado*, a opção *Ensaiar a resolução no Karaf de origem* faz o próprio Karaf do `wta-<origem>` simular (`feature:install -t`) cada feature trocada, com os repositórios novos acrescentados e retirados no fim. Erros de resolução aparecem na revisão antes de 30 minutos de build.
- **Log do build no Verificar ambiente**: o terminal do Gerar passa a gravar a saída também em `/tmp/hub-nova-versao-<nome>.log` na distro. O *Verificar ambiente* mostra o fim desse log e, se o build falhou antes de criar os containers, o resumo traz a causa (ex.: "Unable to resolve") e a etapa em que parou.
- **Registro da leitura mais detalhado**: a prévia registra os repositórios do Karaf, a resposta do Nexus por artefato, as portas em uso (e de quem), disco, memória e a saída do ensaio.

## [1.54.0] - 2026-11-02
### Adicionado
- **Dependências conferidas antes do build (Assistente INFR → Nova versão)**: o passo *Revisar e gerar* agora lê as `dependencias` que o catálogo da rotina 801 declara em cada feature (o mesmo que o WTA enxerga no Nexus) e confere a lista final:
  - quando uma feature exige outra numa versão que a lista não tem (a causa de um build de 30 minutos que terminava em "Unable to resolve"), o Hub ajusta a lista para a versão que o catálogo oferece e mostra o motivo ("exigida por …") na tabela de mudanças;
  - o que o catálogo não consegue resolver aparece como um ponto *Dependências das features*: bloqueia quando há conflito sem saída e avisa quando a feature exigida nem existe no catálogo;
  - se o catálogo não trouxer dependências, o ponto avisa que não deu para conferir, e o "Registro da leitura" guarda um exemplo do formato recebido.
  - Faixas OSGi (`[1.40.1.0,1.40.1.0]`, `[1.0,2.0)`) e versão solta (mínimo) são entendidas; nunca usa versão bloqueada nem de linha acima da alvo.
- **Repositórios novos conferidos no Nexus antes do build (Assistente INFR → Nova versão)**: os `repo mvn:...` que a lista nova acrescenta à origem são testados de dentro do `wta-<origem>` (mesma rede e mesmo acesso do build), nos repositórios que o próprio Karaf usa (`org.ops4j.pax.url.mvn.cfg`):
  - um repositório que nenhum deles tem vira o aviso *Repositório que o Nexus não tem* na revisão, em vez de um "Unable to resolve" depois de 30 minutos de build;
  - sem curl no container, sem rede ou com o Nexus pedindo login, o ponto diz que não deu para conferir (a prévia segue);
  - features trocadas que o catálogo não trouxe com repositório próprio também são apontadas.

### Corrigido
- **Erros do WSL ilegíveis no assistente INFR**: quando o próprio `wsl.exe` falhava (distro que não existe, serviço do WSL com problema...), a tela de *Verificar ambiente*, a Nova versão, os Primeiros passos, o Subir WinThor e a conferência da origem mostravam texto embaralhado, tipo "N□ã□o□ □h□á□", porque o `wsl.exe` escreve as mensagens dele em UTF-16 e o Hub lia como UTF-8. Agora a saída é decodificada, e o motivo aparece com os acentos (ex.: "Não há distribuição com o nome fornecido. Código de erro: Wsl/Service/WSL_E_DISTRO_NOT_FOUND"). O que o comando imprime dentro da distro continua como estava.

## [1.53.0] - 2026-11-02
### Adicionado
- **Karaf em container (WTA do INFR-Docker)**: em Configurações → Karaf, o ambiente de execução ganhou a opção *Container (WTA)*. O cliente do Karaf passa a rodar dentro do container, com `docker exec` na distro do Docker, em vez de exigir um Karaf instalado no Windows:
  - bundles, features, diagnósticos de resolução OSGi, JVM e GC, e o `log:tail`/`log:display` rodam contra o `wta-<ambiente>`. As tools `karaf_*` do MCP também, porque passam pelo mesmo caminho;
  - o container é o informado nas Configurações ou, vazio, o `wta-<ambiente>` escolhido na tela WinThor & WSL;
  - a porta do SSH é a publicada pelo container (lida do `docker port`, com cache de 15 s), então continua certa se ele for recriado; a linha de comando não leva mais a porta do host, porque dentro do container o SSH é o 8101.

### Alterado
- **Subir WinThor com um ambiente ativo espera cada parte ficar pronta**, em vez de tempos fixos entre os containers:
  1. **Banco:** só libera o WTA quando o healthcheck do Oracle diz que está saudável (até 6 min). Se o container sai, a falha traz o fim do log.
  2. **WTA:** espera a API do WinThor responder (o Karaf responde antes de carregar as features). Se o container sai ou nada responde em 6 min, é falha; se só a raiz responde, vira um aviso apontando o `/instalador`.
  3. **WSH:** só sobe com a API no ar e o login do WTA entrando, porque sem a configuração inicial ele reinicia em loop com "Versão exigida". Com o login recusado ou a API fora do ar, o WSH não é iniciado e o motivo aparece sob o seletor de ambiente. Sem usuário e senha do WTA nas Configurações, o Hub não consegue conferir: sobe o WSH e avisa.
  4. **WSH estável:** depois de iniciado, confere por 30 s que ele não reinicia. Se reiniciar com "Versão exigida", a falha aponta a feature abaixo da versão mínima.

  O banner de progresso mostra o que está sendo esperado (ex.: "Esperando o banco ficar pronto, healthcheck starting, 1:20"). O que já estava no ar não é reiniciado. Sem ambiente ativo, Subir WinThor continua como antes.

### Corrigido
- **Abrir o console do Karaf num container (botão do WTA)** procurava o cliente em `/opt/pcsist/apache-karaf/bin/client`, que não existe na imagem do WTA, e caía num `bash` solto. O Karaf do WTA é o `/opt/pcsist/produtos/winthor` (o mesmo `C:\pcsist\produtos\winthor` do Windows), e o cliente fica em `bin/client`. O caminho certo é o primeiro agora, conferido no `pcsist.tar.gz` do INFR-Docker.
- **Deploy por Maven com o Karaf num container** para antes de compilar e explica o motivo, em vez de "atualizar" o bundle com o jar antigo e mostrar sucesso: o Hub compila no `~/.m2` do Windows e o container instala pelo Nexus, então o jar novo não chega a ele.

## [1.52.0] - 2026-11-01
### Adicionado
- **Ambiente ativo na tela WinThor & WSL**: um seletor *Ambiente* lista os ambientes da distro (`oracle-`, `wta-` e `wsh-<nome>`, com o estado de cada um) e o Hub passa a usar o escolhido. Antes, tudo supunha uma stack só, com nomes e portas fixos.
  - **Subir WinThor** sobe os containers do ambiente escolhido, em vez do primeiro grupo com "winthor" ou "dev" no nome (que misturava ambientes de versões diferentes lado a lado).
  - **A topologia** mostra os containers do ambiente, e a porta do WSH vem do mapeamento do Docker, não de um 8080 fixo.
  - **Escolher o ambiente** aponta a URL do WTA, a da Rotina 801 e a porta SSH do Karaf, nas Configurações, para as portas reais do `docker ps`. Rotinas, Rotina 801, integrações e as tools do MCP já leem essas configurações, então passam a falar com o ambiente escolhido. A senha do WTA continua salva; o token da sessão anterior cai, por ser de outro WTA.
  - O texto embaixo do seletor diz o que mudou. Se o container for recriado e a porta mudar, aparece *Atualizar portas*.
  - Com o WTA parado, as portas vêm do padrão da versão quando o nome é um número (`39` → 8039); com outro nome, o Hub não inventa porta e só grava o ambiente.

## [1.51.2] - 2026-10-31
### Corrigido
- **Login do WTA com a senha em MD5 maiúsculo** em mais dois lugares: *Executar rotina* pelo WinThor Start e o *Login WinThor* do pré-voo da Integração (e a ferramenta MCP `http_login_winthor`). Antes iam com a senha como digitada e o WTA recusava, com a mensagem de "conferir usuário e senha". Um hash colado de 32 caracteres vai como está.
- **Rotina 801**:
  - o catálogo de atualizações usa a versão do WinThor das Configurações (a página e o MCP pediam sem `versaoWinthor` e recebiam o catálogo vazio ou incompleto);
  - a checagem do servidor e a instalação pela API entram no WTA antes de pedir. Um 200 sem corpo, que o WTA devolve sem sessão, não conta mais como "online" nem como "instalado": a instalação diz que nada foi instalado e o que configurar;
  - com o token vencido (401, ou 200 sem corpo), a checagem e a instalação pela API renovam o login e repetem uma vez. Se o login é recusado, a mensagem traz o motivo que o WTA deu;
  - a mensagem do modo Karaf CLI passa a apontar a execução pela API para quem usa o WTA em container.
- **Status do WTA nas rotinas**: 404 (a API do WinThor ainda não subiu) e 5xx (iniciando) deixam de aparecer como "online"; a mensagem cita o `/instalador`.
- **Encerrar o Karaf da distro WSL** não derruba mais o WTA dos containers: o `pkill -f karaf` casava com o JVM de todos os `wta-<nome>` da distro. Agora só encerra o que não está num cgroup de docker/containerd.
- **Textos e modelos antigos**:
  - o texto do MD5 no WSH confundia o login do WTA com a conexão do WSH ao banco (a falha real é a senha em maiúsculas no `Winthor.ini`, ORA-01017);
  - o modelo do `wta.env` usava `DB_HOST=172.17.0.1`, e agora mostra o nome do container do banco (`oracle-<ambiente>`);
  - a aba *Modo Desenvolvedor* dizia que o container monta o `~/.m2` do host, o que o `wta_setup.sh` não faz;
  - a porta do Oracle para o TNS com o container parado vem do nome (`oracle-39` → 1539), ou 1521, e não mais da inexistente 1522.

## [1.51.1] - 2026-10-31
### Adicionado
- **Onboarding → Ambiente: Começar do zero**: a etapa Ambiente ganhou o cartão *Ambiente WinThor no Docker*. O botão *Começar do zero* fecha o onboarding, vai para a tela WinThor & WSL e abre o Assistente INFR em *Primeiros passos*.

## [1.51.0] - 2026-10-30
### Adicionado
- **Assistente INFR → Primeiros passos: do computador sem nada ao ambiente WinThor no Docker**: uma aba nova, no topo de *Montar do zero*, confere o computador sozinha e mostra o que falta em 8 etapas:
  1. WSL;
  2. a distro do WinThor;
  3. o Docker na distro;
  4. o clone do INFR-Docker no branch dos scripts por versão;
  5. os arquivos fora do git (pcsist.tar.gz, dump, Winthor.ini e jar do WSH);
  6. banco, dump, configuração, WTA e WSH da versão;
  7. a configuração inicial do WTA;
  8. os endereços do ambiente pronto.

  Cada etapa traz o comando com *Copiar* e uma ação:
  - instalar o WSL como administrador;
  - importar o `.tar` da distro pelo próprio Hub;
  - clonar ou trocar de branch num terminal;
  - abrir as pastas onde soltar os arquivos;
  - criar o `wta.env.<versão>` e o `.env.<versão>` a partir dos modelos, com os nomes e portas da versão (usuário, senha, loja e empresa ficam para a pessoa);
  - subir banco, WTA e WSH;
  - importar o dump: a senha do *system* é pedida no terminal e não passa pelo Hub.

  A tela confere de novo a cada 20 s enquanto falta algo.
- **Tela WinThor & WSL sem distro do WinThor**: no lugar da topologia vazia, o caminho do zero, com *Começar do zero* (abre o assistente em Primeiros passos) e *Snapshots WSL* para quem já tem o `.tar`.
- **Central de Ajuda → Guias: manual da Validação de Cenários**: a aba Guias ganhou a escolha entre os guias, e o novo *Validação de Cenários: manual de uso* explica o que preencher em Configurações antes do primeiro teste, como rodar o Bloqueio de Login (campos, as regras com o que cada uma faz e o que precisa acontecer, e o que cada status quer dizer) e a Validação de API (requisição, autenticação, tipos de regra com operadores e exemplos), como forçar uma exceção não mapeada (o formato `UNK-ERR` do WTA, o que o modelo *Exceção* confere e receitas como número inválido, data inválida, campo inexistente, tipo errado e JSON quebrado), o que cada botão de copiar e baixar leva, o Histórico, os problemas comuns e onde fica cada coisa. As tabelas de regras saem dos mesmos catálogos que a tela usa. O mesmo manual abre pelo novo botão **Como usar**, ao lado do *Histórico* na página Validação de Cenários.

### Alterado
- **INFR-Docker no Diretório de Repositórios Git**: o assistente (cabeçalho, Nova versão e Primeiros passos) passa a procurar o INFR-Docker primeiro na pasta de projetos das Configurações. Antes, só procurava em `%USERPROFILE%\Projetos` e em `C:\projetos`.
- **Configurações reorganizadas**: as 14 abas viraram um menu lateral com 14 seções em quatro grupos (*Essencial*, *Conexões*, *Operação*, *Preferências*), cada uma marcada como pronta, com pendência (*falta 1*) ou opcional. Também:
  - *Visão geral* é a primeira seção: os 5 essenciais com o atalho para resolver cada um, a situação de cada área e o exportar/importar em três cartões (*Para o time*, *Backup deste PC*, *Trazer de um arquivo*);
  - uma barra única no rodapé (*N alterações não salvas · Descartar · Salvar alterações*) substitui o botão do topo; o que grava direto leva a etiqueta *aplica na hora*;
  - *Detectar caminhos* mostra o que encontrou (ou que não havia nada novo), em vez de só mudar os campos;
  - *Serviços & Processos* e *Automação* viraram *Preparação do debug*; *Módulos* e o seletor de tema viraram *Navegação & aparência*;
  - as portas SSH e de debug do Karaf e a porta do receptor APM aparecem em *Portas & acesso remoto* só para consulta, com o atalho para onde são editadas;
  - *Configurações* entrou na barra lateral, abaixo de *Integrações*.

### Corrigido
- **Configurações**: *Restaurar padrões* em Serviços e Processos apagava a lista (não há padrões); virou *Limpar lista*. O tour da página apontava para um elemento que não existia.
- **Integrações → OpenTelemetry**: *Trocar porta* abria Configurações → Portas, onde a porta OTLP não existe; agora abre o APM.
- **Onboarding**: *Preencher* abre Configurações na seção do item, não sempre em Diretórios.

## [1.50.0] - 2026-10-30
### Alterado
- **Abertura do app**: o carregamento virou uma lista das áreas do cockpit e do servidor MCP, cada uma marcada como pronta, carregando ou na fila. Na primeira vez, a abertura já mostra as etapas da configuração (*Configurar meu cockpit* ou *Explorar sozinho*). Para quem volta, o *Entrar agora* conta 3 s antes de entrar sozinho, com os destaques da versão ao lado; *Ficar nesta tela* pausa a contagem.
- **Onboarding em 6 etapas**: *Ambiente* e *Checklist* viraram uma etapa só, com os essenciais no topo, a contagem por seção, a marca *detectado agora* e o botão *Preencher* em cada item que falta. A detecção de caminhos roda sozinha ao chegar na etapa se algum caminho essencial estiver vazio. Também:
  - *Módulos*: contagem de ligados por área e *Ligar todos*/*Desligar todos* por área;
  - *Tema*: prévia grande do cockpit no tema escolhido;
  - *IA & MCP*: o exemplo virou uma conversa (pedido, tools chamadas e resultado);
  - *Pronto*: resumo do que ficou configurado (módulos, tema e o que falta no ambiente) e o tour guiado em destaque;
  - *Terminar depois* na barra lateral fecha o onboarding; antes o *Pular* do rodapé fazia isso e parecia pular só a etapa.
- **Instalador do Windows**: nova tela de boas-vindas, conclusão com texto próprio (*Abrir o Hub Manager agora*) e imagens laterais e de cabeçalho no visual escuro da abertura.

## [1.49.5] - 2026-10-30
### Alterado
- **Nova versão confere a origem logo no passo 1**: antes, pasta, WTA e login só eram testados no passo 4, depois de a pessoa preencher tudo. Agora, ao escolher a origem, o Hub confere três coisas e só libera o *Próximo* quando as três passam:
  - a pasta do INFR-Docker, que precisa ter os scripts da Nova versão;
  - o `wta-<origem>`, que precisa estar rodando e respondendo;
  - o login no WTA com o usuário das Configurações, num login de verdade.

  Sem usuário, ou com o login recusado (a resposta do WTA aparece), o próprio passo 1 pede usuário e senha. *Salvar e testar* grava em Configurações → Rotinas WinThor, criptografado, e confere de novo. A senha não volta para a tela. Um WTA parado ou ainda subindo aparece em vermelho, com o que fazer, e há o botão *Conferir de novo*.

## [1.49.4] - 2026-10-30
### Adicionado
- **Assistente INFR: Verificar ambiente**: aba nova, aberta sozinha depois do Gerar, que mostra se o ambiente subiu. Para `oracle-`, `wta-` e `wsh-<nome>` mostra:
  - o estado (no ar, iniciando, reiniciando, parado ou não existe), o health, os reinícios, a imagem e as portas;
  - as últimas 30 linhas do log;
  - se o WTA responde pela porta publicada.

  Um resumo diz *Ambiente no ar*, *Subindo: 2 de 3*, *Falhou* (com o motivo tirado do log, como o WSH recusando a versão do WTA ou um `ORA-`) ou *Nenhum container*. Enquanto o ambiente sobe, a leitura se repete a cada 15 s. Os mesmos testes aparecem como comandos (`docker ps`, `docker logs` de cada container, `curl` no WTA), cada um com **Copiar** e **Executar**; o Executar abre o Windows Terminal na distro. O Hub monta o comando pelo tipo, a tela nunca manda texto livre para rodar.

### Alterado
- **Assistente INFR mais largo**: o modal ocupa até 1680 px (96% da tela) e 92% da altura. O painel *O que será criado* ficou mais largo e não quebra mais nome de arquivo no meio da palavra. Em tela grande, a revisão do passo 4 mostra as conferências em duas colunas. O comando do Gerar aparece com uma opção por linha e o botão **Copiar**.

### Corrigido
- **Gerar (e os scripts do Assistente INFR) abriam várias janelas no Windows Terminal**: o `wt.exe` usa `;` para separar os próprios comandos, mesmo dentro do comando passado ao bash. O `...; echo ''; echo 'Pressione Enter...'; read -r` do fim virava uma janela por pedaço, e a janela do script fechava sem esperar o Enter. Agora o `;` vai escapado (`\;`) e o comando chega inteiro ao bash. A mesma correção vale para o Karaf em modo debug no WSL, o Karaf Client do WTA e as etapas em abas do Windows Terminal.

## [1.49.3] - 2026-10-30
### Corrigido
- **Catálogo da 801 vazio sem login**: o WTA 40 responde *200 com corpo vazio* (não 401) quando a consulta vem sem login, e o Hub só entrava no WTA depois de um 401. Agora, sem token salvo e com usuário configurado, o Hub entra antes de pedir o catálogo. Se um token vencido também voltar vazio, renova uma vez e pede de novo. O Registro da leitura mostra cada tentativa.

### Adicionado
- **Nova versão: proteção contra downgrade**: a prévia passa a mostrar a linha do WinThor em que a origem está, pelo núcleo (`winthor-core-*`), já que muitas features ficam anos numa linha antiga. Quando a versão nova é menor (ex.: um 38 a partir de um 39), a revisão avisa o downgrade e bloqueia o que não funcionaria:
  - o clone do banco ou o uso do banco da própria origem, porque eles têm as tabelas da versão mais nova; o botão *Criar um Oracle vazio* troca por um banco vazio, para importar o dump da versão;
  - as features sem a lista `versions/<versão>.features` pronta, porque a Nova versão só sobe features.

  Com a lista pronta e um Oracle vazio, o downgrade passa com aviso. O outro caminho é o *Montar do zero* com um dump da versão.

## [1.49.2] - 2026-10-30
### Corrigido
- **Nova versão: catálogo da 801 vazio no WTA 40**: o WTA mais novo só devolve o catálogo de atualizações quando a consulta traz a versão do WinThor (`versaoWinthor=40.00&versaoWinthorMinima=37.00`), como faz a tela da própria 801; sem isso, respondia vazio. A Nova versão agora manda a versão alvo. Quando o catálogo traz várias versões da mesma feature (ex.: 1.40.4.2 e 1.40.4.1), o Hub escolhe a mais nova que cabe na linha alvo; antes ficava com a última da lista, e uma 41 no catálogo fazia pular a 40 que também estava lá.

## [1.49.1] - 2026-10-30
### Adicionado
- **Nova versão: registro da leitura**: o passo *Revisar e gerar* ganhou o painel *Registro da leitura*, com o horário de cada passo da prévia: distro e pasta usadas, scripts encontrados, cada comando no WSL (tempo, código de saída e as últimas linhas do que ele disse), a URL do WTA de origem, se há usuário do WTA configurado, cada requisição ao catálogo da 801 (status, content-type, tempo e começo do corpo), o login automático e as contagens. Abre sozinho quando a leitura falha e tem botão *Copiar* para mandar a quem está ajudando. Senha e token não aparecem.

### Corrigido
- **Catálogo da 801 que "não é um JSON válido"**: quando o WTA responde com sucesso mas sem JSON, o erro agora diz o que veio e como resolver. Se o corpo veio vazio, o WTA não alcançou o servidor de atualizações. Se veio uma página HTML (com o título dela), o WTA está na Configuração inicial ou ainda subindo. Em qualquer outro caso, o erro mostra o começo da resposta. Vale para a Nova versão do Assistente INFR e para o Catálogo de Rotinas.
- **Nova versão: "Não foi possível ler a origem" sem motivo**: o erro mostrava só o comando que falhou. Agora mostra o que o script disse (ex.: container que não existe, Karaf fora do ar). Antes de rodar qualquer coisa, o Hub confere se a pasta do INFR-Docker tem os scripts da Nova versão (`export_features.sh`, `build_version.sh` e `new_version_env.sh`); eles só existem no branch `feature/imagem-por-versao`, e uma pasta no `main` agora recebe o *Como resolver* com o `git checkout` desse branch.

## [1.49.0] - 2026-10-30
### Adicionado
- **Central de Ajuda: aba Guias, com Ambientes WinThor no Docker**: um guia para quem nunca mexeu no INFR-Docker, com o diagrama de como Hub, WSL e os containers se encaixam, o que é cada projeto (oracle-winthor, linux-winthor, wsh-winthor e o Hub) e por que existe, a ordem em que um ambiente sobe, as portas por versão (da mesma regra que o Hub usa para sugerir), cada tarefa na mão comparada com onde fazer no Hub, o passo a passo das tarefas comuns, os problemas conhecidos com como resolver e onde está cada coisa. Também abre pelo botão *Como funciona* no cabeçalho do Assistente INFR.
- **Assistente INFR redesenhado**: as abas de cima, que cortavam o nome em janela menor, viram uma navegação lateral com o que cada etapa faz (em janela estreita, uma faixa de botões que quebra linha). O cabeçalho mostra a distro e a pasta do INFR-Docker em uso, em vermelho quando faltam scripts. A Nova versão vai em quatro passos (origem e versão, banco, WTA/WSH e portas, revisar e gerar), cada um só libera o próximo quando está completo, e o painel *O que será criado* lista containers, portas e arquivos. O último passo confere a origem, as features, o WSH e o banco em verde, amarelo ou vermelho; o vermelho desliga o Gerar, e um clone de banco que não vai funcionar (Oracle que não é o XE do INFR-Docker) oferece usar aquele Oracle direto ou subir um vazio.
- **Monitorar uma API (tela Integrações)**: informe a URL (GET ou HEAD, cabeçalhos opcionais) e veja status, tempo, tamanho, cabeçalhos e o corpo da resposta (JSON indentado, com botão Copiar). *Monitorar* repete a checagem a cada 15 s, 30 s, 1 min ou 5 min e mostra o histórico das últimas 30, com disponibilidade e latência média/pior. Redirect não é seguido (mostra o destino), o corpo é cortado em 64 KB e os cabeçalhos não ficam salvos. Funciona também no modo Web/Docker (`POST /api/network/probe`).
- **Tela Integrações mais confiável**: botão *Atualizar* com horário da última leitura, contagem em cada filtro, novo filtro *Com problema*, esqueleto durante o carregamento e aviso com *Tentar de novo* quando as configurações não carregam (antes tudo aparecia como "Não configurado").
- **Validação de API: UNK-ERR e mensagem crua da exceção**: o modelo **Exceção** ganhou a regra *Campo $.code diferente de UNK-ERR*, o código que o WTA dá à exceção que nenhum tratador reconheceu. A regra *Sem vazamento de erro* passa a reprovar também a mensagem original da exceção, mesmo sem o nome da classe: `For input string: "NUMERO"` (número inválido), `Failed to convert value of type [java.lang.String] to required type [java.time.LocalDateTime]`, `nested exception is`, `Parse attempt failed`, `Text '...' could not be parsed`, `No enum constant`, `Cannot invoke "..." because`, `Index N out of bounds`, as do Jackson (`JSON parse error`, `Cannot deserialize value of type`, `Unrecognized field`), as do Spring MVC (`Required request parameter ...`) e do Hibernate (`could not execute statement`), além de tipos internos como `java.lang.String`. O *Obtido* mostra o trecho que vazou, sem os escapes do JSON (ex.: *expôs mensagem interna da exceção (Java/Spring) (…"detailedMessage": "For input string: "NUMERO""…)*). Vale também para a checagem de exposição de erro do Bloqueio de Login.

### Alterado
- **Menu lateral reagrupado**: o novo grupo **Observabilidade** reúne Logs em Tempo Real, APM & Traces e Rastreio de Integração. O Catálogo de Rotinas foi para **Infraestrutura**, ao lado de WinThor & WSL, e o grupo de dados virou **Banco de Dados** (Banco de Dados e Backups). O Validador Regressivo ganhou ícone próprio, em vez do mesmo ícone do Banco de Dados. Os atalhos Alt+N não mudaram. O tour inicial, a abertura e o Guia dos Módulos da Ajuda seguem a nova ordem, e a FAQ explica onde ficou cada página.
- **Configurações abrem na aba certa**: os botões de configurar de cada página abrem a aba do assunto, não a última aba visitada. Ambiente vai para Diretórios & IDE ou Portas; Deploy e APM vão para Karaf; Git, para Diretórios & IDE; Catálogo de Rotinas, para Rotinas WinThor; Docs, para Diretórios & IDE ou IA & LLM; Logs, para Logs; Banco de Dados, para Banco & Backup; Homologação e TAUT, para Qualidade & QA; Rastreio de Integração, para Integração ponta a ponta.
- **Configurações → Banco & Backup**: a aba Backup mudou de nome porque também guarda o `tnsnames.ora` do Oracle, que não é só de backup.

### Corrigido
- **Integrações: Azure DevOps e WinThor CCW apareciam sempre como "Não configurado"**: o token vem vazio do `settings:get` (sanitizado). Agora o app envia `hasAzureDevOpsToken`/`hasCcwAuthCookie` e os cartões mostram *Token salvo* / *Cookie salvo*; o checklist do onboarding também reconhece o PAT do Azure.
- **Integrações: OpenTelemetry mostra o estado real do receptor**: antes o cartão ficava sempre "ativo"; agora diz *Recebendo na porta N* ou, em vermelho, *Parado na porta N* com o motivo (ex.: porta ocupada).
- **Assistente INFR, Nova versão: WSH de produção serve**: o WSH confere as features do WTA como versão mínima (cada parte com dois dígitos; só recusa o que estiver abaixo), então o jar publicado em produção serve para a versão nova. A aba, a prévia e o FAQ deixam de pedir um "WSH da versão".
- **Assistente INFR, Nova versão: catálogo da 801 sem login**: quando o WTA de origem recusa o catálogo (HTTP 401/403), o erro diz como resolver: informar o usuário e a senha do WinThor em Configurações → Rotinas WinThor → Usuário WTA (Login Automático). A pasta do INFR-Docker também é procurada em `C:projetos`, a do manual.
- **Rotina 801: login automático no WTA com a senha em MD5**: o WTA só aceita o MD5 da senha em hexadecimal maiúsculo, e o login automático (catálogo de atualizações e de instalações) mandava a senha como foi digitada, então voltava 403 mesmo com a senha certa. Agora converte, como já faziam a Validação de API e o Bloqueio de Login; um hash colado vai como está. Quando o WTA recusa o login, o erro traz o usuário e a resposta dele (nunca a senha).
- **Assistente INFR, Nova versão: manifesto existente não é sobrescrito**: se `versions/<versão>.features` já existe, a prévia o compara com a lista nova (features acima, abaixo e só num dos dois) e confere os dois contra o WSH. A geração usa o existente por padrão; substituir pelo da prévia é escolha explícita, e a gravação recusa sobrescrever sem ela (`overwrite` em `POST /api/infr/version/save`).

## [1.48.0] - 2026-10-30
### Adicionado
- **Validação de API: exceções não mapeadas**: o botão **Exceção** cria um cenário pronto para quando o QA força a API a cair num erro que o código não trata. Ele confere se o erro voltou como 4xx (e não 500), em JSON e no formato de erro, e ganha duas regras novas: **Sem vazamento de erro**, que reprova stack trace Java, erro ORA-/SQL, string de conexão, senha ou token na resposta (corpo e cabeçalhos), e **Registrado no log**, que procura o erro só nas linhas do `winthor.log` escritas depois da chamada e/ou na API de logs, por alguns segundos. Cada execução tem um identificador único, enviado em `X-Request-Id` e `X-Correlation-Id` e usável como `{{requestId}}` na URL, nos cabeçalhos, no corpo e no texto procurado. Mesmo sem a regra de vazamento, o passo a passo avisa quando a resposta expõe detalhe interno, e o relatório do Jira traz o identificador e o que vazou. As tools MCP aceitam as regras novas (`leak` e `log`).
- **Validação de Cenários: copiar, baixar e histórico**: cada saída da tela ganhou o seu botão. O *Passo a passo* tem *Copiar passo a passo* nas duas abas (com *Mostrar cada requisição* desligado, copia só os passos), cada regra do Bloqueio de Login tem *Copiar evidências* e os dois resultados têm *Baixar .md* ao lado de *Copiar relatório (Jira)*, com o nome do cenário e a data no arquivo. Na Validação de API, o identificador da execução (`requestId`) tem botão de copiar, a resposta tem *Copiar corpo* e *Copiar cabeçalhos*, e o novo bloco **Requisição enviada** mostra o que o Hub mandou como cURL, com *Copiar como cURL*: o token nunca vai junto (Authorization e Cookie saem como `<TOKEN_DO_WTA>`). O botão **Histórico** da página lista as últimas 50 execuções dos dois cenários, com filtro por tipo: *Abrir* mostra a execução como ficou (regras, evidências e passo a passo, com os mesmos botões de copiar), *Baixar .md* salva o relatório, e dá para apagar uma ou limpar tudo. O histórico fica em `scenario-runs/`, ao lado do `config.json`, com senhas e tokens mascarados, e é o mesmo para o app, o modo Web (rotas `/api/scenario-history`) e o MCP (`qa_list_scenario_runs` e `qa_get_scenario_run`; agora 178 tools, 95 de leitura).

### Corrigido
- **Detecção de stack trace dentro de JSON**: num erro em JSON o stack trace vem com as quebras de linha escapadas (`\n\tat br.com...`) e passava sem ser reconhecido. A detecção agora lê também o texto sem os escapes e trata o nome completo de uma exceção Java (`java.lang.NullPointerException`, `br.com...Exception`) como vazamento. Vale para a Validação de API e para a checagem de exposição de erro do Bloqueio de Login.
- **Backups: teste de restauração nunca sobre a origem**: o *Restore Drill* (manual, agendado ou pelo MCP) recusa a própria conexão do backup (o mesmo id, o mesmo banco com outro cadastro ou a conexão que o nome do arquivo indica), conexões marcadas como produção e conexões de outro tipo de banco. As listas de conexão do teste só mostram bancos do mesmo tipo, fora de produção e diferentes da conexão ativa. Restaurar recusa arquivo de outro tipo de banco (ex.: `.dmp` no PostgreSQL).
- **Backups: retenção só apaga os backups da própria conexão**: antes, *Manter quantidade máxima* e *Idade máxima* consideravam todo `.sql`/`.dump`/`.dmp` da pasta, então duas conexões na mesma pasta apagavam os backups uma da outra, e scripts guardados ali também iam embora. Agora só contam os arquivos gerados por backups da conexão, e só na pasta configurada. A data usada é a de modificação, que não muda ao copiar o arquivo.
- **Backups: restauração Postgres tudo ou nada**: o `psql` e o `pg_restore` rodam em transação única. Um erro no meio não deixa mais o banco com as tabelas apagadas e só parte recriada. O `psql` também não pede mais senha nem lê o `.psqlrc`.
- **Backups: agendamento com a conexão atual**: o backup e o teste agendados releem a conexão a cada horário. Senha ou host editados valem no próximo disparo, e uma conexão excluída para de rodar (antes, ela seguia rodando e recriava a configuração). Um horário que chega com o backup anterior ainda rodando é pulado, em vez de virar falha, e um erro inesperado aparece no Histórico. Com o app desktop e o servidor web abertos, só um deles agenda: antes, cada horário rodava dois backups.
- **Backups: teste agendado testa o backup certo**: ele usa o backup mais recente da própria conexão, não o arquivo mais novo da pasta, com o DIRECTORY Oracle da origem e `remap_schema` quando o usuário de teste é outro. O resultado aparece no Histórico da conexão de origem.
- **Backups: webhook com erro HTTP é falha**: um 404 ou 403 (URL revogada) mostrava *Webhook notificado com sucesso*. Desmarcar os dois eventos deixa o webhook mudo; antes ele passava a disparar nos dois. Excluir um webhook pede confirmação.
- **Backups: a tela não mistura conexões**: trocar de conexão durante um backup ou restauração não mostra mais o resultado, os arquivos e o histórico da anterior na nova. Sair da página e voltar não apaga mais o que foi editado e não salvo. Abrir Backups pelo Studio SQL na primeira vez abre na conexão certa.
- **Backups: comando personalizado**: *Editar como personalizado* traz o modelo com as tags (`{filePath}`, `{password}`...), não a prévia com `****` e nome de exemplo. O comando roda na pasta de destino (um `{fileName}` sozinho caía na pasta do app), um dump que falha pela metade é apagado, os modelos `expdp` passam a senha e *Sintaxe Válida* acusa os caracteres que o backup recusa. A prévia do comando padrão mostra os mesmos nomes e argumentos que rodam.
- **Backups: MCP e senha salva**: `db_run_restore_drill` e `db_save_backup_config` passam a pedir confirmação. Restauração e teste pelo MCP exigem a conexão de destino explícita e recusam produção. A senha salva só é usada quando host, porta, usuário e banco são os da conexão salva, nunca para outro host com o mesmo id.
- **Backups: Como resolver**: o bloco da saída mostra *Saída do PostgreSQL* nos erros do Postgres (dizia *Saída do Oracle*). ORA-39001 e ORA-39002 sozinhos não levam mais à ajuda de DIRECTORY ou de dump ausente. As mensagens do Postgres em português (*autenticação do tipo senha falhou*, *conexão com servidor ... falhou*) são reconhecidas. O Data Pump ganhou 60 minutos de limite e, ao estourar, explica que o job continua no servidor e como pará-lo.

## [1.47.0] - 2026-10-29
### Adicionado
- **Validação de Cenários: Validação de API**: nova aba que chama uma API e confronta a resposta com o que se espera. Monte a requisição (método, URL com `{{wtaUrl}}`, cabeçalhos e corpo), escolha a autenticação (login do WTA de Configurações, com a senha em MD5, ou nenhuma) e as regras: status HTTP (igual, diferente ou lista como `200, 201` e faixa como `2xx`), tempo de resposta (ms), cabeçalho (existe, igual, contém), texto do corpo (contém, não contém, expressão regular), campos do JSON pelo caminho (`$.itens[0].codigo`: igual, diferente, contém, existe, não existe, não vazio, maior, menor e quantidade de itens) e **Campo × banco**, que compara um campo da resposta com o valor de uma consulta SELECT numa conexão do DB Studio, com outro campo da resposta entrando na consulta como `:valor` (ex.: `$.nome` igual a `SELECT FANTASIA FROM PCFILIAL WHERE CODIGO = :valor`, com `:valor` vindo de `$.codigo`). Cada regra mostra o esperado, o obtido e se passou, com o passo a passo, o corpo da resposta (tokens mascarados) e *Copiar relatório (Jira)*. *Rodar sem salvar* testa o rascunho e *Rodar todos* roda os cenários salvos em sequência. Os cenários ficam em `api-scenarios.json`, ao lado do `config.json`, sem nenhum segredo. Também pelas tools MCP `qa_list_api_scenarios`, `qa_run_api_scenario`, `qa_save_api_scenario` e `qa_delete_api_scenario` (agora 176 tools, 93 de leitura; a de apagar pede confirmação) e pelas rotas REST `/api/api-scenarios/*`. Conta como uso em Meu uso (linha de base padrão de 5 min, estimativa).

### Alterado
- **Validação de Cenários: página própria para o Bloqueio de Login**: o teste de bloqueio de login saiu de uma aba da Homologação e foi para a nova página **Validação de Cenários** (grupo Qualidade do menu lateral e Ctrl+K), com uma aba por cenário. Os próximos cenários de validação entram como novas abas nessa página. Homologação voltou a ter só Matriz e Prontidão. A página pode ser desligada em Configurações → Módulos, como as demais.
- **Bloqueio de Login: passo a passo explicado**: a atividade passou a contar o teste para quem não o conhece. Abre com as condições (WTA, usuários, regra, formato da senha, log lido a partir de que ponto), cada checagem começa explicando o que vai fazer com os seus usuários e números, cada requisição diz o que foi enviado, o que o WTA respondeu em português (ex.: *recusado como conta bloqueada*) e o que se esperava, em verde quando bateu e em vermelho quando não bateu, e cada espera diz o motivo. O fim traz o placar e quem pode continuar bloqueado. *Mostrar cada requisição* esconde as requisições para ler só os passos. Cada regra ganhou *Como foi testado*, e o relatório do Jira leva essa explicação e o passo a passo; a tool MCP devolve o mesmo em `log`.

### Corrigido
- **Bloqueio de Login: Copiar relatório (Jira) no app desktop**: o botão mostrava *Não foi possível copiar o relatório*, porque o Electron recusa o `navigator.clipboard`. A cópia agora usa o mesmo caminho alternativo das outras telas e funciona no app e no modo Web.

## [1.46.0] - 2026-10-29
### Adicionado
- **Assistente INFR: Nova versão a partir de um ambiente**: nova aba que monta um ambiente WinThor de outra versão a partir de um que já funciona (ex.: develop no 40 a partir do master no 39). Lista os ambientes da distro (`oracle-`, `wta-`, `wsh-<nome>`, com o estado de cada container), os Oracles e os jars do WSH em `/opt`. A prévia lê as features do WTA de origem, sobe cada uma pelo catálogo de atualizações da rotina 801 até a versão nova sem passar dela (item bloqueado ou de linha acima fica de fora, com o motivo) e, com o jar do WSH da versão, confere o `dependencies.json` dele contra a lista nova, apontando antes do build o que faria o WSH recusar ("Versão exigida ... instalada"). O banco pode ser clonado de um Oracle escolhido (RMAN), apontar para um Oracle existente ou ser criado vazio; container e portas vêm sugeridos pela versão e são editáveis. A seção *Configurações* mostra o `wta.env` e o `.env` do WSH com os valores do ambiente de origem (SID, usuário, loja, empresa, memória das JVMs, portas internas, `Winthor.ini`), editáveis; as senhas não voltam para a tela (em branco mantém a da origem, lida no servidor). Ao gerar, grava `linux-winthor/versions/<versão>.features`, `wta.env.<versão>` e `.env.<versão>` e abre o terminal com o `new_version_env.sh` do INFR-Docker. Rotas `GET /api/infr/version/environments`, `GET /api/infr/version/env-template`, `POST /api/infr/version/env-save`, `POST /api/infr/version/preview` e `POST /api/infr/version/save`.
- **Monitor do WSH: últimas execuções do fluxo**: a Ficha do fluxo mostra as últimas execuções lidas da gestão de execução do WSH (`PCINTEGRACAOGESTAOFLUXO`, etapas e detalhes): quando rodou, se terminou bem, a etapa em que parou, quanto buscou e enviou e o erro em uma frase. Um 404 do WTA vira "a API não existe neste WTA", com o caminho chamado; execuções iguais seguidas aparecem uma vez, com a contagem. A tool MCP `integration_check_wsh` devolve as execuções em `schedule.flows[].runs`.
- **Online do PDV: motivos de recusa mais frequentes**: o resultado da busca na `PCLOGPEDIDOAPI` abre com os motivos que mais se repetem, com quantas vezes e quais pedidos.
- **INFR-Docker: ambiente por versão do WinThor**: no assistente de bootstrap (WinThor & WSL → Assistente INFR), o novo campo *Versão do WinThor* (38, 39, 40...) vale para as três abas. Cada versão tem o seu banco: a aba Oracle sugere `oracle-38` na porta 1538, o WTA lê o `wta.env.38` (com `DB_HOST=oracle-38`) e o WSH o `.env.38`. O WTA sobe da imagem `linux-winthor:<versão>-debian`, com as features do manifesto `versions/<versão>.features` já instaladas, e o terminal gera a imagem antes (`build_version.sh`) se ela ainda não existir. Container e portas derivam da versão (`wta-38`, web 8038, SSH 8138, JMX 1038, Artemis 61638) enquanto não forem personalizados, para as versões rodarem lado a lado; a prévia mostra o comando exato. Na aba WSH, a versão faz o script usar o `.env.<versão>`, com o jar do WSH daquela versão. Depende da branch `feature/imagem-por-versao` do INFR-Docker.
- **Homologação: teste de bloqueio de login do WinThor**: nova aba **Bloqueio de Login** em Homologação, que valida as 12 regras de bloqueio do login com tentativas controladas contra o WTA (`/winthor/autenticacao/v1/login`) e dois usuários de teste (a senha digitada vai como MD5 em maiúsculas, como o WTA espera; o hash pronto também é aceito). Confere se 4 falhas não bloqueiam e 5 em menos de 60 s bloqueiam, se a senha certa durante o bloqueio não emite token nem cookie de sessão, se outro cliente HTTP (sem cookie ou com o cookie da sessão anterior), o logoff e o usuário B na mesma origem não contornam o bloqueio, se falhas simultâneas não perdem incremento nem deixam entrar, quanto tempo o bloqueio dura (sondas antes e depois de 4 e 5 min, sem presumir) e como o servidor conta a janela (fixa, deslizante ou acumulada). Também provoca falhas simultâneas em APIs diferentes (sem dados cruzados nem 5xx), procura stack trace, senha, token e string de conexão em status, corpo e cabeçalhos, e correlaciona cada falha com o trecho do `winthor.log` escrito durante o teste e com a API `/winthor/ferramenta/servidor/v1/logs`, que precisa recusar acesso sem autenticação e nunca registrar a senha digitada (cada falha usa uma senha errada única). A checagem de falha no destino de logs roda depois que a pessoa o derruba por um mecanismo autorizado. Cada regra mostra o resultado e as evidências, a atividade aparece ao vivo e *Copiar relatório (Jira)* gera o Markdown com senhas e tokens mascarados. As senhas não são salvas. Também pelas tools MCP `qa_list_auth_lockout_checks` e `qa_run_auth_lockout_test` (agora 172 tools, 92 de leitura; a de execução é destrutiva e pede confirmação) e pelas rotas REST `/api/auth-lockout/*`. Conta como uso em Meu uso (linha de base padrão de 60 min, estimativa).
- **Backup Oracle: Como resolver na própria tela**: quando o `expdp`/`impdp` falha, o resultado diz em uma frase o que aconteceu e mostra os passos e o SQL ou comando pronto para copiar, com a saída original do Oracle recolhida embaixo. Cobre ORACLE_HOME ausente, listener (ORA-12541), service name/SID (ORA-12514/12504/12505), senha (ORA-01017), conta bloqueada ou senha expirada (ORA-28000/28001), DIRECTORY (ORA-39002/39070/39087/29283), privilégios do Data Pump (ORA-31626/31633/01031/01950), compactação fora do Enterprise (ORA-00439), dump fora da pasta do servidor (ORA-31640) e objetos já existentes (ORA-31684). No erro de DIRECTORY, o Dev Manager consulta `ALL_DIRECTORIES` e lista os que o usuário pode usar; se o DIRECTORY existe, o problema é a pasta no servidor e vem o `icacls` para a conta do serviço do Oracle. Vale para backup, restauração, restore drill e comando personalizado com `exp`/`expdp`.
- **Backup Postgres: Como resolver na própria tela**: o mesmo painel do Oracle para o `pg_dump`, o `psql` e o `pg_restore`, com as mensagens do servidor em inglês ou em português. Cobre executável ausente, `pg_dump` mais antigo que o servidor (com as duas versões), regra faltando no `pg_hba.conf`, usuário ou senha incorretos (o PostgreSQL responde igual quando o usuário não existe), usuário ou dono dos objetos inexistente, banco inexistente, servidor fora do ar, falta de leitura nas tabelas no backup ou de dono na restauração, pasta de destino sem gravação, SQL puro mandado ao `pg_restore`, arquivo inválido e objetos que já existem. Quando o banco não existe, o Dev Manager consulta o `pg_database` pelo banco `postgres` e lista os bancos do servidor. Conferido com o `pg_dump` oficial 16.11 contra servidores 16 e 17.
- **Karaf: o app lê a instalação**: em Configurações → Karaf, o cartão *O que a instalação diz* lê do `etc/` da pasta salva a versão, a instância, a porta SSH, a porta HTTP do WTA e o log principal, o JDK fixado no `bin/winthor.bat` e o serviço Windows do wrapper yajsw (com o estado). Aponta o que difere das configurações do app e copia os valores com um clique. O log lido quando o buffer do Karaf está vazio passa a ser o do `etc/`, e a tool MCP `karaf_is_running` devolve a mesma leitura em `install`.
- **Analisador de log: padrões do Karaf do WinThor**: numa cadeia *Unable to resolve ... [caused by: ...]* aponta o último elo (o pacote que ninguém exporta e a faixa de versão), reconhece o HealthService do ferramenta-servidor tentando reiniciar bundles que não resolvem e explica o ORA-00904 com a coluna e a tabela (banco mais antigo que a versão da rotina).
- **Rastreio de Integração: aba Online do PDV (decisão 0003)**: os 12 processos que o PDVOmni chama direto no WinThor, sem o WSH (pré-venda, crédito, estoque, notas, formas de pagamento do cliente e identificação do PDV), agrupados por assunto, com método, endpoint, projeto do WTA e se só leem ou gravam. Avisa quando processos dividem o mesmo endpoint (pré-venda, nota de entrada e reserva de estoque são o mesmo POST) e explica como mapear as tabelas de cada um pelo Statement Tracer do Banco de Dados. Busca os pedidos online na PCLOGPEDIDOAPI, por número do pedido (todo o histórico) ou por período: operação (inclusão, alteração, cancelamento), status (aceito, rejeitado, processando), posição e o JSON gravado. O rejeitado mostra o motivo do WinThor na linha (código WT-... e mensagem), e o envio que ficou em processando sem aceito nem rejeitado aparece como Sem resposta. Só leitura, pela conexão Oracle da camada WinThor.
- **Monitor do WSH: agendamento real e Preço Oferta**: aberta, a Ficha do fluxo lê do Oracle do ambiente de quanto em quanto tempo o fluxo roda neste cliente (ex.: *a cada 5 min pelo agendamento "pdvsync - vendas"*, com o atraso inicial), se o passo da rota está ativo e quantos passos do fluxo estão ligados, no lugar da frase genérica. Passo desligado (`ATIVO = N`) ou rota fora de qualquer fluxo aparecem em destaque, porque nada novo chega. Também pela rota REST `POST /api/integration/wsh/schedule` e no `schedule` da tool `integration_check_wsh` quando ela recebe o fluxo. O catálogo ganhou *Preço Oferta* (`WTA - Buscar Preco Oferta`), visto no ambiente e fora do levantamento, sem número de fluxo e dependente do Produto.
- **Monitor do WSH: vendas pelo cupom e origem dos campos**: o campo *Dado* procura também no `IDINTERNO`, que nas vendas é filial-série-cupom (ex.: `1-3-10905`), e a lista mostra esse identificador; o cupom acha a venda sem ler o dado do cliente. O catálogo ganhou, para Vendas (FLUXO-16), de onde o JOLT tira cada campo enviado ao WinThor, conferido num par real de entrada e saída (ex.: `codCob` ← `PagamentoForma.IdRetaguarda`, `codUsur` ← `Vendedor.IdRetaguarda` sem o prefixo `RCA-`). Quando o WinThor recusa um desses campos, o *Como resolver* diz onde olhar no PDVSync, e a Ficha do fluxo lista a origem de todos.
- **Monitor do WSH: Como resolver**: num item com erro, o primeiro bloco do detalhe diz o que fazer, em ordem: corrigir os itens que derrubaram o envio (o PDVSync recusa a requisição inteira), o valor fora da lista aceita (Enum), o campo que foi vazio e a dependência que não integrou ou está com erro, com o link do TDN que o PDVSync manda junto com o erro. Logo abaixo, *Como o WSH monta* lê o JOLT das rotas do item direto do Oracle do ambiente (`LAYOUTTRANSFORMACAO`) e mostra as regras que escrevem o campo recusado, destacando a que valeu para o item (ex.: a cobrança PIXS cai em `PIX*` → `tipo = "8"`, texto até o `=toInteger` do passo seguinte). A operação `custom-totvs` (que só decodifica Base64) é ignorada e valores como `{{MASTER_ID_PROPRIETARIO}}` aparecem como variável do WSH. A tool MCP `integration_check_wsh` devolve as sugestões em cada item; a rota REST `POST /api/integration/wsh/layout` dá as regras do layout.
- **Rastreio de Integração: Monitor do WSH (decisão 0003)**: nova aba, a primeira da página, que lê o que o WSH gravou na `PCINTEGRACAOCORE` pela conexão Oracle da camada WinThor, só leitura e sem credencial do PDVSync. Filtra por rota (o fluxo), pelo dado (trecho do `IDEXTERNO`, como o código do produto), pelo status (2 integrado, 3 erro) e pelo período, como o monitor do próprio WSH. Cada item mostra quando foi buscado e enviado, as tentativas, a requisição do envio e a resposta do PDVSync lida da `OBSERVACAO`, separando o erro do próprio item dos erros de outros itens que derrubaram o mesmo envio (o PDVSync recusa a requisição inteira). O percurso animado mostra onde o item parou, e *Copiar resumo (Jira)* gera o resumo em Markdown. Também pela tool MCP `integration_check_wsh` (agora 170 tools, 91 de leitura) e pelas rotas REST `/api/integration/wsh/*`. Os JSONs de dados e as variáveis do WSH nunca são lidos.
- **Rastreio de Integração: percurso animado do lote e modo ao vivo (decisão 0003)**: o resultado de um rastreio ganhou a vista **Percurso do lote**, em que o lote anda de WinThor para WSH e PDVSync e se ramifica até cada loja, no ritmo das durações medidas. Cada trecho ganha a cor do que o rastreio provou (tracejado quando é *sem evidência*), a animação para no passo que quebrou e cada loja é clicável para ver o status no PDVSync e os erros (até 6 lojas; as demais viram um grupo com o pior status). **Replay** toca de novo, inclusive ao reabrir um rastreio do histórico, e **Vista 3D** inclina o trilho em perspectiva só com CSS (a escolha fica salva nesta máquina). Com movimento reduzido no sistema, mostra direto o estado final. Enquanto as lojas ainda baixam o lote, o **modo ao vivo** reconsulta o PDVSync a cada 15 s no mesmo rastreio do histórico (sem criar outro), com contagem até a próxima consulta, e para sozinho quando as lojas terminam, quando falha ou depois de 40 consultas; também dá para parar e retomar. A reconsulta tem rota REST própria (`POST /api/integration/traces/:id/refresh`) e não conta como uso novo em Meu uso.
- **Rastreio de Integração: cliente do PDVSync e modelo de passos corrigido (decisão 0003)**: lendo o repositório de layouts do WSH, o rastreio passou a seguir a ordem real de um fluxo de **saída** (produto, preço, estoque...): login no WinThor, busca, JOLT, login no PDVSync, abertura do lote, envio, fechamento e chegada nas lojas. A venda é de entrada (PDV → WinThor), não usa lote e ainda não tem rastreio. Na camada CH, a nova autenticação **Login do PDVSync (RAC)** (usuário, senha, `client_id` e `client_secret`, este protegido como os demais segredos) e os endereços de consulta, com atalho de produção e homologação, permitem ao Hub consultar o lote (`LoteExternoRetornos`) e o status por loja (`LojaLoteStatusretorno`), só leitura. O rastreio agora prova a abertura (o lote existe), o fechamento (saiu de *EmPreparacao*) e quantas lojas baixaram o lote, mostrando o motivo de cada erro; lojas ainda baixando deixam a chegada *pendente* em vez de falha, e o banco do PDV vira confirmação (uma consulta só quando o PDVSync já deu a resposta final). O pré-voo testa o login do PDVSync, e o formulário aceita uma filial opcional (também no MCP, `branchId`). Trocar o endereço do login descarta o segredo salvo. Rastreios antigos continuam abrindo.
- **Rastreio de Integração: rastreio parcial de um lote (decisão 0003)**: nova aba **Rastrear lote** na página Rastreio de Integração. Escolha o fluxo, informe o número do lote devolvido pelo CH e a janela de busca, e o Hub mostra os oito passos da cadeia com o passo em que quebrou em destaque. Prova a chegada no PDV por consulta SQL somente leitura (repete com espera crescente até o tempo configurado no fluxo), o dado na retaguarda Oracle, a chamada da API do WinThor no APM e as linhas dos logs do WSH e do CH que citam o lote (erros em vermelho). O que não tem fonte aparece como *sem evidência*, nunca como ok. Os últimos 50 rastreios ficam em arquivo, podem ser reabertos e apagados, e *Copiar relatório (Jira)* gera o resumo em Markdown. Também pelas tools MCP `integration_check_batch`, `integration_list_traces` e `integration_get_trace` (agora 169 tools, 90 de leitura) e pelas rotas REST `/api/integration/*`. Consulta que não seja SELECT é recusada, e o log só é lido se for arquivo de log fora da pasta de dados do app. Conta como uso em Meu uso (linha de base padrão de 20 min, estimativa).
- **Rastreio de Integração, fase 1: pré-voo das camadas (decisão 0003)**: nova página **Rastreio de Integração** (grupo Infraestrutura do menu lateral e Ctrl+K) com o botão *Conferir agora*, que verifica em paralelo WinThor, WSH, CH e PDV conforme o cadastro de Configurações → Integração ponta a ponta: serviço Windows, processo, porta, health HTTP, login real do WinThor (o token não é exibido), conexão Oracle/Postgres do DB Studio e arquivo de log. Cada camada sai como *Pronta*, *Com aviso*, *Com falha* ou *Não configurada*, com detalhe e duração por verificação, e um veredito em uma frase diz se já dá para testar. O que ficou em branco é ignorado, e o que não dá para provar vira aviso, nunca ok. Cada verificação tem limite de 12 s. Também disponível pela tool MCP `integration_check_readiness` (agora 166 tools, 87 de leitura) e pela rota REST `POST /api/integration/readiness`. Conta como uso em Meu uso (linha de base padrão de 10 min, estimativa).
- **Rastreio de Integração ponta a ponta, fase 0 (decisão 0003)**: nova aba **Integração ponta a ponta** em Configurações com o catálogo das camadas WinThor → WSH → CH → PDV (URL, health, porta, serviço, processo, conexão do DB Studio, log e autenticação) e dos fluxos do WSH (tipo de lote no CH, disparo, API do WinThor, consultas de evidência no Oracle e no Postgres, espera pela descida ao PDV). Senhas e tokens das camadas ficam criptografados como os demais segredos e nunca voltam pela API. O pré-voo e a linha do tempo do lote vêm nas próximas fases; a base pura da linha do tempo (oito passos, primeiro passo quebrado, relatório Markdown para o Jira) já está implementada e testada.
- **Contagem de tools do MCP** no cartão da tela Integrações (lida do catálogo `mcpCatalog`, a mesma fonte da Ajuda e do README).
- **Estilo visual "Papel"** (novo padrão em instalações novas): cinza neutro, cartões limpos, azul como único acento e texto secundário mais escuro, no modo claro e no escuro. Quem já escolheu outro estilo continua com ele; para trocar, use o seletor de tema do cabeçalho.
- **Menu lateral com todos os módulos**: a partir de telas largas (lg), os módulos ficam sempre visíveis à esquerda, agrupados em Infraestrutura, Dados & Rotinas, Desenvolvimento e Qualidade, com os atalhos Alt+N ao lado. Substitui os quatro menus suspensos do cabeçalho; em janelas estreitas continua o seletor compacto. Os módulos desligados em Configurações → Módulos seguem fora do menu.
- **Tela Integrações**: novo item no fim do menu lateral (e no Ctrl+K) que reúne MCP, provedores de LLM, Confluence, Jira, Azure DevOps, GitLab/GitHub, WinThor CCW, fontes de teste, OpenTelemetry e webhooks, cada um com o estado atual e um atalho direto para a aba certa de Configurações.
- **Ajuda e acabamento**: cartão da tela Integrações no Guia dos Módulos (agora 13) e o restante dos modais e painéis (Memória JVM, APM, Docs, API Studio, Homologação e os modais da raiz) com rótulos em frase, campos de 40 px e selos sem borda colorida.

### Alterado
- **Conexão Postgres do PDV no topo da Integração ponta a ponta**: o banco do PDV, antes só dentro da camada PDV em *Pré-voo das camadas* (recolhido), agora aparece também no cartão do essencial, abaixo do Oracle do WSH, marcado como opcional. É o mesmo campo: o pré-voo testa esse banco e o Rastrear lote confirma a chegada nele.
- **Configurações → Integração ponta a ponta reorganizada**: em cima, o essencial do Monitor do WSH, só a conexão Oracle onde o WSH grava. Recolhidos e marcados como opcionais, o Pré-voo das camadas e o Rastrear lote pelo PDVSync, cada um dizendo para que serve. A camada WinThor reaproveita o que já está nas outras telas: a URL e o login do WinThor de Diretórios & IDE → WinThor Start (nova opção *Login do WinThor das Configurações*, o padrão) e o log dos serviços na pasta do Karaf; o que for preenchido na camada vence. Serviço, processo, porta e log sugerem o que já está cadastrado em Serviços & Processos, Portas e Logs. Nos fluxos, só o nome é obrigatório: tipo de lote e consulta do PDV viraram opcionais.
- **Telas mais compactas**: margem menor em todas as telas, título de página em 18 px e a descrição fixa do cabeçalho só para leitor de tela (Rotinas mantém a pasta das rotinas numa linha menor). Em Configurações, a busca foi para a linha do título e o checklist inicial virou uma linha com a contagem e só os itens pendentes. As telas de Qualidade (Homologação, Regressivo, Runners e TAUT) seguem o mesmo padrão, com botões do cabeçalho de 32 px e indicadores menores.
- **Menu lateral recolhível**: o botão no pé do menu o recolhe numa faixa de ícones (o nome do módulo e o atalho ficam no tooltip), devolvendo espaço às telas largas. A escolha fica salva nesta máquina.
- **Rastreio de Integração: Monitor do WSH sem rolar a página**: título, abas e Configurar numa linha só; filtros numa barra de uma linha com a contagem de itens; em tela larga, a lista e o detalhe ocupam a altura toda e rolam cada um no seu quadro, com o veredito do item preso no topo. O percurso começa recolhido numa faixa com os sistemas e o ícone de cada passo; *Ver animação* abre a animação completa (Replay, Vista 3D) e *Recolher* volta à faixa, com a escolha salva. Erros e dependências ficam lado a lado, e a ficha do fluxo e a resposta crua do PDVSync ficam recolhidas no fim.
- **Rastreio de Integração: Monitor do WSH conhece os fluxos (decisão 0003)**: com o catálogo dos 38 fluxos PDVSync do WSH (levantamento WORKFLOW_PDVSYNC), o filtro mostra "FLUXO-09 · Produto" agrupado por categoria, e o detalhe traz a ficha do fluxo (sentido, API do WinThor, tabelas Oracle e do PDVOmni e se roda por agendamento, cujo intervalo é de cada cliente). O percurso animado respeita o sentido: envio (WinThor → PDVSync) ou recebimento pelo ERP (vendas, pedidos e caixa: PDVSync → WinThor). Num item, o painel **Depende destes fluxos** mostra a última integração e os erros dos últimos 30 dias de cada dependência, avisa quando uma nunca integrou no banco e marca a causa provável pelo campo recusado (ex.: `impostos` vazio no Produto aponta o ICMS). A tool `integration_check_wsh` devolve as dependências quando recebe o fluxo. Os processos online do PDVOmni, que não passam pelo WSH, ficam para depois.
- **Rastreio de Integração: Percurso do lote mais legível e acessível**: depois de uma revisão de design, cada passo aparece como um chip com nome e ícone dentro de WinThor, WSH e PDVSync (antes eram pontinhos sem nome), e cada estado tem forma própria além da cor (check, X, relógio, tracejado e "não alcançado" em cinza claro), com legenda acima do desenho. Os nomes ficam em tamanho real: em coluna estreita o desenho rola na horizontal em vez de encolher. As lojas viraram botões de verdade, com anel de foco no teclado, e a linha do ao vivo resume as lojas ("1 de 2 lojas baixaram"). *Pendente* passou a ser âmbar também na lista de passos.
- **Tela de Backups usa a largura toda**: o painel deixou de ficar limitado a ~1000 px e encolhido à esquerda. Em telas largas, "Executar Backup" ganha duas colunas (configuração à esquerda, resumo e botão à direita), "Agendamento & Retenção" também, e as listas de Arquivos e Histórico crescem com a altura da janela. Campos e botões no padrão Papel.
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Telas Rotinas, Backups, Logs e APM no visual Papel**: título sem cartão, *Atualizar rotina (CCW)* como ação principal em Rotinas, abas sublinhadas em Backups, barras de Logs e APM com fundo sólido e estado do receptor OTLP com a ação *Trocar porta do receptor* em destaque. Os selos do Karaf (WTA) em Rotinas passam a usar as cores semânticas de sucesso e perigo.
- **Telas Docs, API Studio, Homologação e Configurações no visual Papel**: títulos sem cartão, botões e campos de 40 px com anel de foco, abas sublinhadas (Homologação e Configurações), indicadores de Homologação com rótulos em frase e números maiores, checklist de configuração em chips com cor e palavra. A mudança vale também para Regressivo, Runners e TAUT, que compartilham o cabeçalho de Homologação.
- **Telas WinThor, Karaf, Regressivo, Runners, TAUT e Ajuda no visual Papel**: títulos sem cartão, botões e campos de 40 px, status do Karaf em selo com palavra, atalhos das ferramentas Karaf em cartões simples, abas sublinhadas na Ajuda e no TAUT, controles do Validador Regressivo e do TAUT com a ação principal em azul, selos de tipo dos Runners nas cores semânticas e rótulos da Ajuda em frase, sem maiúsculas.
- **Ajustes após revisão com dados reais**: barra do Validador Regressivo passa a quebrar linha sem sobrepor botões, rótulo "Branch de destino" do Git não quebra mais, painel de topologia do WinThor/Containers e listas de Rotinas e Runners no visual Papel.
- **Modais e painéis internos no visual Papel**: Karaf (bundles, features, histórico, desinstalação), Central de Controle WinThor, Git, Deploy, Containers e Configurações. Rótulos em frase em vez de maiúsculas mono, selos sem borda colorida, campos de formulário de 40 px com anel de foco, títulos de modal maiores e selos de status do Karaf/WSH nas cores semânticas.
- **Status do Karaf no Gerenciador de Bundles**: com o Karaf parado, o modal mostrava "Karaf Online" com lista vazia; agora a listagem falha e a tela mostra "Karaf Offline". Texto mínimo da interface sobe de 11 px para 12 px.
- **Cores semânticas em todo o app**: as cores cruas (emerald, rose, amber, sky, violet etc.) foram trocadas pelos tokens de sucesso, perigo, aviso, informação e destaque, que se adaptam aos temas claro e escuro. Consoles e blocos de código escuros mantêm as cores originais.
- **Telas Containers, Deploy e Banco de Dados no visual Papel**: mesmo padrão do Ambiente e do Git (título sem cartão, ação principal única, botões secundários discretos, avisos em palavras). Em Containers, *Novo grupo* é a ação em destaque; em Deploy, *Executar perfil*; no Banco, o aviso de primeiro uso e a barra lateral de conexões e tabelas.
- **Telas Ambiente Dev e Git no visual Papel**: título de página sem cartão, uma única ação principal por tela (*Subir ambiente*, *Commit e push*), botões secundários discretos, status escritos em palavras (*Aberta*, *Fechada*, *só local*) em vez de chips em maiúsculas, e portas e rede como listas na coluna da direita do Ambiente. Nenhuma ação mudou de lugar de forma que quebre o tour guiado.

### Corrigido
- **Agendamento do fluxo conferido num banco real**: os passos se agrupam por `IDFLUXO` (o número do fluxo) e o agendamento liga por ele; o Hub agrupava pela descrição e procurava o vínculo pelo id do passo. Fluxo inteiro desligado passa a dizer isso, e o rótulo traz o número do fluxo.
- **Catálogo de fluxos do WSH**: Preço Oferta é o fluxo 41; entram o 39 (Endereço Entrega Cliente) e o 40 (Parâmetros Presidência), conferidos na `PCINTEGRACAOFLUXOEXECUCAO`.
- **Motivo da recusa dos pedidos online**: além de `(WT-IM-...) -> mensagem`, o Hub lê o código sem número (`WPV-PDVSYNC`), o detalhe entre `{ [ ] }` (inclusive um TotvsError dentro dele), o `TotvsError[...]` solto e o erro de SQL do WTA (tabela e ORA; o ORA-00904 explica banco mais antigo que o WTA). Numa amostra real, 67 de 71 recusas passaram a sair com código.
- **Deploy no Karaf com a mesma versão**: com versão fixa, o `feature:install` responde *No deployment change* e mantém o jar antigo, e o deploy dizia *finalizado com sucesso*. Agora ele roda `bundle:update` nos bundles do projeto (mesmo grupo e versão do pom) e `bundle:refresh`; sem bundle do projeto no contêiner, termina com erro dizendo que nada novo foi carregado.
- **Diagnóstico de resolução OSGi no formato do log em runtime**: `missing requirement [bundle [835](R 835.0)] osgi.wiring.package; (&(...))` era lido como requisito genérico, sem o pacote; agora acha o pacote, a faixa de versão e o bundle sem o id.
- **Karaf ao lado do serviço Windows**: o início pelo app recusa subir por cima do serviço da mesma instalação (ex.: *WinThor*) que já está rodando, e o *Parar Karaf* usa as portas configuradas (SSH e debug), não 8101 e 5005 fixos, e não mata o processo do serviço. Os rótulos com `:8101` fixo saíram.
- **Início do Karaf com o script fora de `bin/`**: o console embutido rodava o script sempre a partir de `bin/` e falhava com `winthor.bat` na raiz ou num caminho customizado; agora roda na pasta do próprio script.
- **Busca automática da pasta do Karaf e do JDK**: procura também `C:\pcsist\produtos\winthor` e `winthor-jdk`, o padrão do instalador do WinThor.
- **Backup e restauração Oracle sem ORACLE_HOME**: `exp`, `imp`, `expdp` e `impdp` de uma instalação completa do Oracle falhavam com *Message 206 not found* ou *UDE-00019* quando o `ORACLE_HOME` não estava definido. Agora o Dev Manager define o `ORACLE_HOME` com a pasta da instalação do próprio executável (a que tem `rdbms\mesg`), no backup padrão, na restauração e no comando personalizado. Quando não dá para descobrir, a mensagem explica o que configurar em vez de repetir a saída crua do Oracle.
- **Backup e restauração Oracle com ORA-12504**: o `expdp`/`exp` recebia `usuario@host:porta/servico` e lia a `/` como separador da senha, então o serviço se perdia e o listener respondia ORA-12504 (o descritor TNS entre parênteses também não serve na linha de comando: LRM-00116). Agora o backup e a restauração passam ao executável só o usuário, e a conexão vai na variável `LOCAL` (Windows) ou `TWO_TASK` (demais), com o descritor completo (`SERVICE_NAME`, ou `SID` no modo SID). No comando personalizado vale a mesma variável quando o comando não traz a conexão, e o modelo sugerido passou a ser `{user}/{password}@{connectString}`.
- **Backup e restauração Oracle pedindo a senha**: no Windows o `expdp`/`impdp` lê a senha do console, não do stdin, e a tela mostrava o pedido de senha. Usuário e senha agora vão num parfile temporário (`parfile=...`), legível só pelo usuário atual e apagado ao terminar; a senha continua fora da linha de comando. Sem senha na conexão, o backup avisa antes de chamar o Data Pump.

## [1.45.0] - 2026-10-23
### Adicionado
- **Filtros e alertas na lista de repositórios (Git)**: chips *Todos*, *Com alterações*, *Só locais* e *Sem push*, cada um com a contagem, combinados com a busca. Os cartões mostram `SÓ LOCAL`, `↑ N sem push` e `● N alterações`, e o cabeçalho resume quantos repositórios estão só locais ou com alterações. A contagem de commits sem push lê as refs já baixadas (sem rede); use *Fetch* para atualizá-la.
- **Etapas do Pull Request**: o painel de PR mostra *Branch local → Publicar no origin → Abrir Pull Request*, deixando claro quando falta publicar a branch ou enviar commits antes de abrir o formulário.
- **PR só depois de publicar a branch (corrige o erro TF401175 do Azure DevOps)**: ao abrir o Pull Request, o Hub consulta o `origin` (`git ls-remote`); se a branch existe só no seu computador, pergunta e publica com `git push --set-upstream origin` antes de abrir o formulário, e avisa quando há commits locais sem push. O botão do painel vira *Publicar Branch e Abrir Pull Request* e a branch ganha o selo *SÓ LOCAL*.
- **Botão Publicar / Push**: na barra da branch, envia a branch (ou os commits já feitos) para o `origin` sem criar commit novo. *Commit & Push* passa a ficar desativado quando não há alterações pendentes.
- **Comandos rápidos personalizáveis**: na aba *Rápidos* dos Diagnósticos do Deploy, *Personalizar* permite adicionar, remover, renomear e reordenar os comandos Karaf. A mesma lista aparece no novo menu *Comandos* da barra do console (ao lado de *Tail do log*), para rodar `bundle:list`, `feature:list`, `log:display` etc. direto no console. *Restaurar padrão* volta à lista original.
- **Filtro `| grep`**: o shell Karaf aceita `<comando> | grep [flags] <termo>` (ex.: `feature:repo-list | grep winthor`) no prompt, nos comandos rápidos e nos novos botões *Repos* e *Listar* da aba *Features*. Qualquer outro `|` continua bloqueado.
- **Recolher os Diagnósticos**: o painel de diagnósticos tem o botão *Recolher/Expandir* (lembra o estado).

- **Divergência de versão instalada x exigida**: quando o diagnóstico OSGi aponta um pacote fora da faixa e o módulo está instalado em outra versão (ex.: `0.0.1.SNAPSHOT` de uma branch de desenvolvimento contra `[1.39.0, 2.0.0)`), o card identifica o bundle instalado e oferece duas saídas: *Alterar pom* (alinha a dependência do pom.xml à versão instalada, com `.bak` e confirmação, e opcionalmente executa o perfil) ou trocar por uma release (atalhos para Bundles OSGi e Catálogo 801). Nada muda sem o operador confirmar. Ver [decisão 0002](docs/decisions/0002-divergencia-de-versao-osgi-guiada.md).
- **Alerta para não commitar o pom alterado**: depois de *Alterar pom*, a tela Deploy mostra um alerta fixo ("NÃO COMMITE ESSA ALTERAÇÃO") com a dependência, o de/para e o botão *Reverter* (volta ao valor original, inclusive quando a versão vem de uma propriedade). O alerta sobrevive a reinícios e some ao reverter ou dispensar. O toast e o console também avisam, e o *Commit & Push Rápido* do Git mostra o aviso e só libera o envio depois de marcar "Entendi, quero commitar mesmo assim", quando o pom alterado (ou o `.bak`) está entre os arquivos.
- **Reverter o pom sozinho depois de instalar**: em *Alterar e executar perfil* há a opção (marcada por padrão) de voltar o pom.xml ao valor original quando o perfil terminar com sucesso. O instalado no Karaf não muda, o alerta some e o `pom.xml.bak` é apagado (reverter até o conteúdo do `.bak` agora o remove, para o `git add -A` não levá-lo). Se o perfil falhar, o pom continua alterado e o alerta fica.
- **Escolher etapas do perfil sugerido**: o card do diagnóstico OSGi permite rodar só algumas etapas do perfil (*Só esta* / *Executar selecionadas*), em vez do perfil inteiro.

- **Controle remoto pelo celular**: em *Configurações → Portas*, o cartão *Controle Remoto pelo Celular* liga um servidor na rede local e mostra um QR. O celular (mesmo Wi-Fi ou Tailscale) abre uma página leve, sem instalar nada, para preparar o ambiente, abrir a IDE e o servidor debug, ver portas e serviços, iniciar/parar o Karaf com log ao vivo, controlar containers Docker, rodar perfis de deploy e fazer backup de banco. Ações destrutivas pedem confirmação no celular. Só no app desktop.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Tela Git mais clara**: Stash e Pop ganharam rótulo, todos os botões da barra mostram o estado desativado e a barra quebra linha em janelas estreitas. O *Commit & Push Rápido* mostra o comando real (`git push` ou `git push -u origin`). O modal *Trocar / Nova* informa de qual branch a nova parte e cria com Enter, e depois de criar uma branch por tarefa o terminal avisa que ela ainda é só local.
- **Containers ganhou a tela WinThor & WSL**: a topologia da stack (Oracle XE, WTA, WSH), o botão *Subir WinThor*, os *Snapshots WSL* e o *Assistente INFR* saíram da tela Containers e foram para a nova tela *WinThor & WSL* (menu Infra), com seletor de runtime WSL, terminal e desligar distro. Containers ficou com lista, grupos, lote, Compose e métricas; os cartões continuam abrindo as ferramentas Oracle/WTA/WSH. O módulo se liga/desliga em Configurações → Módulos; sem atalho Alt novo.
- **Telas menos cheias: Karaf e Backups ganharam tela própria**: a nova tela *Karaf & OSGi* (menu Infra) reúne Bundles OSGi, Features & Repositórios, Catálogo 801, Memória JVM e os diagnósticos rápidos, que antes ficavam no cabeçalho e no painel do Deploy (o Deploy ficou com perfis, etapas e fila de build, e ganhou o botão *Karaf*). A nova tela *Backups de Banco* (menu Dados) passa a mostrar o antigo modal de Backup & Restore em página inteira, com seletor de conexão; o botão *Backup* do Studio SQL abre nela, na conexão ativa. As duas são módulos que se ligam/desligam em Configurações → Módulos; sem atalhos Alt novos (acesso pelo menu e por Ctrl+K).
- **Build com TLS seguro por padrão**: o empacotamento agora valida o certificado TLS e baixa o Electron e os binários do electron-builder dos hosts oficiais. Atrás de proxy corporativo com SSL inspection, use `CORP_PROXY_INSECURE=1` (desliga a validação e usa o mirror npmmirror.com); `ELECTRON_MIRROR` e `ELECTRON_BUILDER_BINARIES_MIRROR` continuam configuráveis. Removido o `strictSSL: false` fixo do `electron-builder.json5`.
- **Configurações reorganizadas por assunto**: nova aba *Rotinas WinThor* (pasta das rotinas, extensões e launchers, WinThor Start/WTA e CCW); a pasta e o script do Karaf foram para a aba *Karaf*, junto das credenciais; o projeto TAUT e o prefixo Zephyr foram para *Qualidade & QA*. *Diretórios & IDE* ficou só com repositórios, JDK e IDE. A barra de abas ganhou rótulos de grupo (Geral, Ambiente, Monitoramento, Recursos), o checklist inicial separa *Diretório de Repositórios* de *Diretório do Karaf*, e a busca, o tour e a Ajuda apontam para os novos lugares.
- **Configurações menos confusas**: o *Diretório Base dos Repositórios Git* era editável em duas abas (Diretórios & IDE e Azure & Git); agora só em Diretórios & IDE, e a aba Azure mostra o valor com um atalho. *Perfis de Ambiente* (presets de caminhos e portas) virou *Presets de Ambiente* e foi para o fim da aba Diretórios, para não se confundir com os perfis de esteira.
- **Código compartilhado entre telas**: o modal de Documentação deixou de editar provedores de IA e passou a mostrar só o provedor ativo, com atalho para *Configurações → IA & LLM* (a edição existia nos dois lugares e gravava o mesmo dado). Logs (Karaf, containers, saída embedded), consoles de Taut/Test Runners/Rotina 801 e os editores de perfil de Ambiente/Deploy passaram a usar componentes e hooks comuns; o antigo *Histórico do Karaf Embedded* agora se chama *Saída do Karaf Embedded* no código, sem mudança visual.
- **Console do Karaf**: a barra inteira abre/fecha o console e ganhou o botão explícito *Recolher/Expandir*. O botão *Listar* do `bundle:watch` agora se chama *Listar watches*.
- **Diagnósticos**: removidos os botões repetidos das abas *Features* e *Bundles* (já estão em *Rápidos*). Comandos que apagam estado (`log:clear`, `feature:uninstall`, `bundle:uninstall`...) pedem confirmação.
- **Prompt Karaf único**: o campo duplicado do painel de Diagnósticos saiu; o comando livre é digitado no campo do Console Karaf (histórico ↑/↓ e Ctrl+C), e o painel traz o atalho *Abrir console*.
- **Cancelar durante o perfil**: com o perfil inteiro rodando, a etapa em andamento mostra só "Executando…"; o cancelamento fica no *Cancelar* do cabeçalho, que é o que interrompe o deploy. Em execução de etapa isolada o botão da etapa continua.
- **Daqui em diante**: o botão das etapas fica sempre visível, com texto, e não só ao passar o mouse.

### Corrigido
- **Branch por Tarefa partindo de uma base só remota**: escolher uma base "(remota)" (ex.: `release/39.0`) falhava com "not a commit". Agora a branch parte de `origin/<base>`, sem herdar a base como upstream (`--no-track`), para o push seguinte publicar a branch com o nome dela.
- **DB Studio: excluir/alterar linha com data na chave dava `ORA-01861`** (literal does not match format string). A grid recebe `DATE`/`TIMESTAMP` do Oracle como texto ISO UTC e o texto ia como bind contra a coluna, que o Oracle tenta converter pelo `NLS_DATE_FORMAT`. Agora, quando o `WHERE` tem esse tipo de texto, o app consulta os tipos da tabela e compara as colunas `DATE` com `TO_DATE` e as `TIMESTAMP` com `TO_TIMESTAMP` (janela de 1 ms), na hora local em que o driver leu o valor. Colunas de texto continuam comparadas como texto.
- **DB Studio: exclusão/alteração que não afetou nenhuma linha** era contada como aplicada; agora vira falha explicando que a chave pode não casar (data, número grande ou texto formatado), e a pendência fica para nova tentativa.
- **Notificações quase transparentes**: os toasts usavam fundo a 10% de opacidade sobre a tela; agora têm fundo opaco (cor do card com um toque do tipo), faixa lateral colorida e texto na cor padrão.
- **Edição de versão no pom**: quando a dependência usa `${propriedade}`, a propriedade é alterada (antes a referência era trocada por um literal); propriedade que vem do pai é recusada com aviso, e versões com caracteres de XML são rejeitadas.
- **Diagnóstico OSGi**: o comando sugerido era `bundle:list -s | grep` com o pacote sem os pontos (`combrcompcsist…`), que nunca casava; agora é `package:exports | grep <pacote>`. Com vários perfis possíveis, vence o nome mais específico do pacote, não o primeiro da lista.
- **Rodar de uma etapa em diante / etapas escolhidas** mantêm o projeto de contexto herdado da etapa anterior (antes a etapa Karaf podia perder o projeto do build).
- **Comando ignorado no console**: com o Karaf embedded parado e outro comando em execução, o comando digitado era descartado em silêncio. Agora avisa, e Ctrl+C / Esc interrompem o comando em execução (antes só funcionava com o embedded ativo ou em tail).
- **Diagnósticos com o console recolhido**: rodar um diagnóstico agora abre o console, que antes ficava recolhido e escondia a saída, e acrescenta ao que já estava lá em vez de apagar o buffer.
- **Barra de progresso do Deploy**: mostrava 33% na etapa 1 de 3 antes de concluir qualquer etapa; agora conta só as etapas concluídas.
- **Ajuda do MCP**: a Central de Ajuda e o README citavam 159 tools; são 165. O card do MCP no *Guia dos Módulos* mandava copiar `npm run mcp`, que só funciona com o código-fonte; agora copia o comando de registro do release (`claude mcp add ... dev-manager-mcp.cmd`). O card e a pergunta frequente do MCP explicam o que a IA pode fazer: modo completo (as 25 tools destrutivas pedem aprovação), modo somente leitura (`HUB_MCP_MODE=readonly`, 86 tools, com o comando pronto para copiar) e bloqueio de SQL de escrita em conexão de produção. A contagem fica em `src/shared/mcpCatalog.ts`, com um teste que falha se divergir das tools registradas.

### Segurança
- **Controle remoto**: chave aleatória no endereço (nova a cada vez que liga), só origem da rede local, `Host` com nome de domínio recusado (DNS rebinding), checagem de `Origin` e lista fechada de ações, sem comando livre.

## [1.44.0] - 2026-10-22
### Adicionado
- **Ciclos de evolução modernos da CCW**: o modal de download e instalação de rotinas da Central de Controle WinThor (CCW) passa a suportar os ciclos de evolução reais do ecossistema TOTVS WinThor (38.00, 37.00, 36.00...), substituindo o seletor rígido de versões legadas (30, 31, 29).
- **Consulta e sincronização de ciclos**: novo botão de sincronização e busca integrada com a API oficial da CCW (`/api/rotinas/listarCicloEvolucaoPaginado`), permitindo consultar automaticamente os ciclos liberados ou digitar qualquer versão livremente via autocomplete.
- **Download oficial com resolução de dependências**: suporte à rota moderna da CCW (`/api/rotinas/rotinaVersaoComDependencia/{rotina}/{ciclo}/0/P`), com fallback automático transparente para a rota legada (`downloadRotina`) caso a rotina não esteja cadastrada no novo formato.
- **Ferramenta MCP para ciclos**: adicionada a tool `routines_get_ccw_cycles` ao servidor MCP para permitir que agentes de IA descubram e validem ciclos de evolução disponíveis.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Versão padrão do WinThor**: a versão padrão de download e configuração da CCW agora é `37.00` (ciclo estável padrão), alinhada com as versões atuais da TOTVS.

## [1.43.0] - 2026-10-21
### Adicionado
- **Console do Karaf no rodapé**: o console agora fica embaixo de qualquer tela (`` Ctrl+` `` abre e fecha) e é o mesmo em *Ambiente Dev* e *Deploy*, sem precisar trocar de página para acompanhar o Karaf. Ele abre sozinho ao executar um deploy e traz o *Histórico* do Karaf embedded.
- **Tail e watch no console**: a barra do console tem *Tail do log* (`log:tail` ao vivo, com *Parar tail*) e *Watch*, *Parar watch* e *Listar* (`bundle:watch` em todos os bundles, em ids ou em URLs `mvn:`). Também funciona no modo Web/Docker.
- **Gerenciador de bundles**: cada linha ganhou *Ver o log deste bundle* (abre o console com o tail filtrado pelo nome) e *Monitorar* (`bundle:watch` no bundle). A lista se atualiza sozinha a cada 10 s com o gerenciador aberto.
- **Montar fila de deploy**: o botão *Montar fila*, no painel de etapas, lê os projetos Maven da *Pasta de projetos*, deixa você marcar quais compilar e gera as etapas de build na ordem de dependência (`pom.xml`: dependências e parent). Os projetos de que os marcados dependem entram sozinhos (opcional), há opção de pular testes e de instalar no Karaf os projetos com packaging `bundle`, e o resultado pode ser acrescentado ou substituir as etapas do perfil. Dependência circular é avisada.
- **Cadeia de dependências no Deploy**: novo modal para ordenar projetos em esteira e executar a cadeia completa em 1 clique, com o novo tipo de etapa `pom-sync-version`, que sincroniza as tags `version` entre os `pom.xml` dos projetos upstream e downstream mantendo a formatação e gerando backups `.bak`. As falhas de resolução OSGi passam a trazer *Causa* e *Solução* em linguagem simples no card e no console.
- **Logs em Tempo Real — Busca Contextual e Modo Localizar**: a busca por termo (`Ctrl+F`) passa a contar com dois modos integrados para análise profunda de logs:
  - **Modo Localizar (padrão)**: preserva todas as linhas do arquivo na tela, destaca as ocorrências e rola suavemente até a linha ativa, permitindo inspecionar a linha completa e o contexto ao redor (stack traces, comandos anteriores e saídas subsequentes). Inclui contador de ocorrências (`X de Y`), botões de navegação e atalhos (<kbd>Enter</kbd> para próxima, <kbd>Shift+Enter</kbd> para anterior, <kbd>F3</kbd> e <kbd>Esc</kbd> para limpar).
  - **Modo Filtrar com Linhas de Contexto**: isola as linhas correspondentes com seletor de linhas de contexto (`±0`, `±1`, `±3` ou `±5` linhas antes e depois da ocorrência). As linhas de contexto vizinhas recebem indicador `CTX`, e blocos separados exibem divisores com o total de linhas omitidas.
  - **Ação "No contexto"**: no modo Filtrar, qualquer linha permite saltar com 1 clique diretamente para o log completo mantendo a posição e o foco.
  - **Numeração real de linhas**: a régua do console de log exibe permanentemente o número físico real de cada linha no arquivo.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Ambiente Dev e Deploy**: o console saiu das duas páginas, que passaram a usar a largura toda. Rodar um diagnóstico do Karaf não limpa mais o console.
- **Desinstalar bundle**: o modal já abre no modo *bundle* quando o bundle não pertence a nenhuma feature instalada. Instalar com sucesso fecha o modal.

### Corrigido
- **Fila de deploy**: marcar etapas em cliques rápidos não desfaz mais a marcação anterior, e trocar de perfil não regrava a lista inteira de perfis. Executar o perfil sugerido por um diagnóstico OSGi roda direto, sem o atraso que podia usar um perfil desatualizado, e executar sem etapas habilitadas agora avisa.
- **Projeto de contexto das etapas Karaf**: cada etapa usa o projeto dela, ou o da etapa anterior mais próxima, e não mais sempre o primeiro projeto do perfil.
- **Deploys simultâneos**: uma segunda execução é recusada com aviso, em vez de cancelar a que estava rodando.
- **Importar perfil**: as etapas recebem ids novos (importar o mesmo arquivo duas vezes gerava ids repetidos) e etapas inválidas são rejeitadas.

## [1.42.0] - 2026-10-20
### Adicionado
- **Abertura**: o app passa a abrir com uma animação de entrada (logo, nome e o carregamento das quatro áreas), que pode ser pulada. Quem está no primeiro uso termina em *"Começar onboarding"* ou *"Explorar sozinho"*; quem já usa entra direto, ou abre *"Ver novidades"*.
- **Onboarding em etapas**: substitui a introdução de uma tela por sete etapas — Boas-vindas, Módulos (liga e desliga as páginas do menu), Tema (variante e claro/escuro), Ambiente (o que já está configurado, por aba, com a detecção automática de caminhos), Checklist da configuração inicial, IA & MCP (exemplos do que um agente consegue fazer pelo servidor MCP) e Pronto, com o tour guiado opcional.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Logo nova**: o símbolo passa a ser o hub — o centro com as quatro áreas chegando nele, dentro do quadro do cockpit. No app ele acompanha a cor do tema escolhido; os ícones do instalador, da janela e do favicon foram refeitos com o mesmo desenho.
- **Tour guiado**: textos mais curtos e sem a segunda tela de boas-vindas; o passo de Configurações aponta para a aba Módulos.

## [1.41.0] - 2026-10-20
### Adicionado
- **Statement Tracer — aba "Por rotina"**: a captura passa a trazer tempo decorrido, CPU, leituras de buffer, leituras de disco e linhas do `v$sql` e agrupa as consultas pelo módulo que as executou (ex.: rotina `2075` / `PCSIS2075.exe`), com as telas (`ACTION`) tocadas, as consultas mais lentas por tempo médio e as repetidas — mesma consulta em laço ou variações só de valor literal (SQL concatenado) —, com a dica de correção. Abrir uma consulta leva ao inspetor de binds.
- **MCP**: nova tool `db_analyze_oracle_capture` entrega essa análise por rotina à IA depois de uma captura.
- **Build Delphi**: novo botão *"Build Delphi"* no Catálogo de Rotinas compila um `.dproj` pelo MSBuild, com as versões do RAD Studio (Delphi 10.x, 11 e 12) detectadas automaticamente, e mostra erros e avisos do compilador estruturados (arquivo, linha, código), sem abrir a IDE. O formulário lembra a última escolha.
- **Pipeline Delphi em um clique**: *"Pipeline completo"* encerra o `.exe` em execução, compila, publica o executável numa pasta (com `.bak` da versão anterior) e o abre no diretório correto para carregar DLLs e INIs. Se o build falhar, nada é publicado nem aberto.
- **MCP**: novas tools `delphi_detect_installations`, `delphi_list_projects`, `delphi_build` e `delphi_run_pipeline` (as duas últimas marcadas como destrutivas). Total: 162 ferramentas.
- **Hub Git — Artefatos do Azure Pipelines**: novo botão *"Artefatos"* no cabeçalho de repositórios Azure DevOps lista os builds concluídos (filtrados pela branch atual ou por qualquer outra), mostra os artefatos publicados por cada build e baixa o `.zip` com um clique, em pipelines YAML (`PublishPipelineArtifact`/`publish`) e clássicos (`PublishBuildArtifacts`).
- **Instalar artefato como rotina**: depois do download, o artefato pode ser instalado direto no diretório `Prod` do WinThor pelo mesmo instalador do catálogo de Rotinas, com backup automático da versão atual.
- **Configurações → Azure**: nova opção *"Pasta de download dos artefatos de pipeline"* (padrão `Downloads\HubManager-Azure`). O PAT existente precisa do escopo `Build (Read)`.
- **Módulos da navegação**: nova aba *Configurações → Módulos* liga e desliga as páginas do menu. Os módulos desligados somem do cabeçalho, da busca rápida (`Ctrl+K`), dos atalhos `Alt+N` e dos tours de página.
- **Atualização na versão portátil**: o app portátil também consulta as releases do GitHub e avisa, com um toast, quando há versão nova; o `.exe` novo abre no navegador. Os artefatos passam a ter nomes sem espaço (`HubManager-Setup-X.exe`, `HubManager-Portable-X.exe`) para o `latest.yml` casar com o GitHub, e `npm run release:publish` envia instalador, blockmap, `latest.yml` e portátil.

### Segurança
- O PAT do Azure DevOps só é enviado a `dev.azure.com`; o redirect do PipelineArtifact para o armazenamento de blobs é seguido sem o cabeçalho `Authorization`.

## [1.40.0] - 2026-10-17
### Adicionado
- **Meu impacto (Configurações → Meu uso)**: o Hub Manager passa a calcular quanto tempo as automações economizaram. A conta é *usos com sucesso × o tempo que você levava à mão − o tempo real no app*. Falhas não contam e o resultado nunca é negativo. A tela mostra a economia dos últimos 7 dias, dos últimos 30 dias e desde o início, por módulo e por automação.
- **Linha de base editável**: para cada automação (preparar ambiente, deploy, backup e restore, regressão de QA, testes Cypress…) você informa quantos minutos levava para fazer à mão. Enquanto não informar, vale um tempo padrão, que é só uma estimativa inicial. A tela separa o tempo **confirmado** (baseado no que você informou) do **estimado** (baseado no padrão), avisa quando parte da economia ainda usa o padrão e sinaliza as automações já usadas que pedem confirmação. Zerar o tempo de uma automação zera a economia dela; o botão de restaurar volta ao padrão. Como as demais configurações, a mudança vale ao clicar em **Salvar**, e a tela mostra o efeito na hora.
- **Exportar CSV**: baixa a tabela de economia por automação (formato "CSV para Excel Brasil"), com a origem do tempo manual em cada linha (padrão ou informado, e a data), para quem recebe o arquivo saber o que é medição e o que é estimativa.
- **Nova tool MCP `usage_get_impact`** (de leitura, 164 tools no total) e **API REST** `GET /api/usage/impact` e `GET /api/usage/days`: permitem perguntar a uma IA quanto tempo você economizou. A consulta não conta como uso.
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- A contagem de uso passa a guardar também o tempo dos usos **com sucesso** (necessário para o cálculo). Contagens gravadas pela 1.39.0 continuam válidas: o tempo dos usos com sucesso é estimado a partir do total quando o campo não existe.

## [1.39.0] - 2026-10-17
### Adicionado
- **Meu uso (Configurações → Meu uso)**: o Hub Manager passa a contar, só na sua máquina, quantas vezes você executou cada automação (pipeline de ambiente, deploy, backup e restore, testes de QA, API Studio, consulta à documentação, Assistente IA…), quanto tempo cada execução levou e se terminou com sucesso. A tela mostra os totais, o uso por módulo e por semana e as ações mais usadas, nos últimos 7 dias, 30 dias ou em todo o período.
- **Privacidade da contagem**: só contadores e durações. Nunca são registrados SQL, nomes de banco ou schema, caminhos, perguntas e respostas da IA, senhas, tokens, nome ou e-mail. Cada instalação tem apenas um identificador aleatório, e nada sai da máquina. A contagem vem **ligada** e pode ser desligada na própria tela (vale ao salvar as configurações); o botão **Apagar histórico** remove tudo.
- **Contagem unificada**: o uso pela interface, pela API REST e pelas ferramentas MCP é somado por módulo. Um app aberto e vários assistentes de IA usando o MCP ao mesmo tempo gravam no mesmo arquivo (`usage-metrics.json`, na pasta de dados do app) sem perder contagem.
- **Nova tool MCP `usage_get_summary`** (de leitura): permite perguntar a uma IA quanto você usou cada automação. A própria consulta não conta como uso. No modo somente leitura (`HUB_MCP_MODE=readonly`) continua disponível.
- **API REST**: `GET /api/usage/summary` (aceita `from` e `to`) e `POST /api/usage/clear`.
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- Contagem de tools MCP atualizada nos textos da Ajuda, do README e do catálogo (`docs/MCP_TOOLS.md`), que estavam desatualizados.

## [1.38.0] - 2026-10-16
### Adicionado
- **Perfis de Deploy — Execução Seletiva & Pular Etapas**: caixas de seleção (`checkbox`) interativas em cada etapa do perfil de deploy ativo, permitindo incluir ou desmarcar etapas individuais para pular comandos demorados (como compilações `mvn clean` desnecessárias quando o build já foi feito) na execução automática.
- **Ação Rápida "Daqui em diante"**: botão dedicado em cada etapa intermediária que fatia o perfil ativo e dispara a execução imediatamente a partir daquela etapa até o final, sem necessidade de desmarcar manualmente as anteriores.
- **Controles de Seleção em Lote**: checkbox mestre com estado indeterminado e botões de ação rápida *"Marcar todas"* e *"Desmarcar todas"* no cabeçalho do painel de etapas, com contador dinâmico `Etapas (X/Y)` e badge indicando a contagem de etapas puladas.
- **Botão Dinâmico no Cabeçalho**: o botão principal de execução adapta seu texto para *"Executar Selecionadas (N)"* e tooltip explicativo quando há etapas puladas, desabilitando-se automaticamente quando nenhuma etapa estiver marcada para prevenir disparos vazios.
- **Editor de Etapas de Deploy**: adicionada a opção *"Habilitar etapa na execução automática do perfil (enabled)"* no modal de configurações avançadas de etapas de deploy.
- **Central de Ajuda**: novo tópico no FAQ e bullet atualizado no Guia dos Módulos detalhando a seleção e o pulo de etapas em perfis de deploy.

## [1.37.0] - 2026-10-15
### Adicionado
- **API Studio (Postman Integrado)**: novo módulo completo acessível via atalho `Alt+9` no grupo de Desenvolvimento & DevOps, permitindo testar, depurar e homologar APIs REST e serviços WinThor/Karaf sem necessidade de ferramentas externas pesadas.
- **Importador Nativo de Coleções Postman**: importação de arquivos `.json` de coleções nos formatos Postman v2.1 e v2.0 com reconstrução fiel da árvore de pastas e subpastas, métodos HTTP, parâmetros de query, cabeçalhos, corpos e exemplos de resposta.
- **Gerenciador de Ambientes & Variáveis**: suporte completo a variáveis de ambiente com interpolação dinâmica (`{{host}}`, `{{port}}`, `{{LOGIN}}`, `{{SENHA}}`, `{{TOKEN}}`) e variáveis dinâmicas Postman (`{{$randomInt}}`, `{{$timestamp}}`, `{{$uuid}}`).
- **Autenticação Automática WinThor**: recurso de login direto contra `/winthor/autenticacao/v1/login`, extraindo o `accessToken` e injetando automaticamente nas requisições da coleção com um único clique no botão *"Autenticar no WinThor"*.
- **Editor Monaco Integrado**: suporte a realce sintático em JSON, validação estrutural, formatação rápida (*Beautify JSON*) e visualizador de respostas com métricas de tempo em milissegundos e tamanho de payload.
- **Integração com Validador Regressivo**: botão direto na resposta HTTP para enviar payloads JSON ao Validador Regressivo da Central de Qualidade (QA Hub).
- **Servidor MCP — 4 Novas Ferramentas**: adicionadas as tools `http_send_request`, `http_list_collections`, `http_login_winthor` e `http_import_postman_collection`, elevando o catálogo total do Hub Manager para 157 ferramentas de IA.

## [1.36.0] - 2026-10-15
### Adicionado
- **DB Studio — redimensionamento interativo de colunas**: os cabeçalhos das colunas do grid de resultados agora contam com divisores interativos arrastáveis via mouse, permitindo alargar e encolher qualquer coluna livremente. O duplo-clique no divisor expande a coluna instantaneamente em +200px (até o teto de 1200px) para leitura rápida de campos volumosos.
- **DB Studio — visualizador detalhado de célula (CellViewerModal)**: duplo-clique em qualquer célula da consulta em modo de leitura (ou botão direito &gt; *"Ver valor completo..."*) abre um modal de inspeção com formatação e indentação automática de JSON, alternância de quebra de linha (*word-wrap*), contador de caracteres e botão de cópia direta.
- **DB Studio — feedback visual e proteção na cópia de células**: o clique em uma célula agora exibe notificação toast com prévia do valor e identificação da coluna copiada. Foi implementada verificação de seleção manual de texto com o mouse para evitar sobreposição involuntária da cópia automática da célula inteira.
- **Área de transferência — fallback com execCommand**: o hook `useCopyToClipboard` agora conta com fallback retrocompatível via `document.execCommand('copy')`, garantindo sucesso na cópia de células mesmo quando a API moderna `navigator.clipboard.writeText` estiver restrita por foco ou políticas de permissão da janela.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **DB Studio — largura flexível nas colunas do grid**: removida a restrição fixa rígida de `max-w-xs` (320px) em todas as células, adotando largura dinâmica baseada nas preferências do usuário e largura mínima confortável de `120px` por padrão.

## [1.35.1] - 2026-10-15
### Adicionado
- **DB Studio — seletor de pasta para Oracle Instant Client**: adicionado botão com diálogo nativo de busca no Explorer diretamente ao lado do campo de diretório do Instant Client no modal de conexão.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **DB Studio — largura do modal de conexão**: ampliado de `max-w-md` (448px) para `max-w-2xl` (672px), distribuindo com conforto todas as configurações (Host, Porta, Service Name/SID, Thick Mode, credenciais e ambiente de produção) e evitando corte/truncamento na mensagem de versão do banco.
- **Auditoria de UI/UX**: foco de teclado visível em todo o app (`:focus-visible` global) e `prefers-reduced-motion` respeitado; ~270 botões só de ícone ganharam `aria-label` e o componente `IconButton` (rótulo obrigatório) substitui os do cabeçalho. A rampa `amber` passou para amarelo, separando "aviso" do laranja do tema, e há tokens `success`/`warning`/`danger`/`info`. Cinzas crus (`slate`/`zinc`/`neutral`) saíram do cromo de UI e ficam só em console/terminal; `text-[11px]` virou `text-2xs`; raios `2xl` viraram `xl`. Cada página tem um único `<h1>` e os modais usam `<h2>`.
- **Diálogos**: 3 `confirm()` nativos (excluir perfil de deploy/ambiente e remover fontes de log) agora usam o diálogo do app; nove overlays (QuickLauncher, leitor de Markdown, drawer de análise de exceção, modais de binds/snippet/especificação/item de qualidade, onboarding) passaram a usar o `ui/Modal` (foco preso, Esc e ARIA padronizados), e os menus de clique-fora fecham com Esc.
- **Lint**: `confirm`/`alert` viram erro; `text-[11px]`, cinzas crus e `fixed inset-0` fora de `ui/Modal` geram aviso (com exceções para consoles e menus).

### Corrigido
- **DB Studio — virtualização do grid de resultados SQL**: corrigido problema no hook `useVirtualScroll` onde consultas com mais de 39 linhas travavam a rolagem na linha 39 porque a referência do container e os ouvintes de evento não eram reinicializados após o término da execução da consulta (`isExecuting`). Adicionado suporte a callback ref, handler `onScroll` reativo e espaçadores virtuais com elementos de bloco para garantir que o scrollbar represente com precisão todas as linhas retornadas (ex: 127 linhas ou milhares).
- **DB Studio — edição do grid em tabela sem chave primária**: em Oracle e PostgreSQL a consulta `SELECT * FROM <tabela>` é refeita trazendo `ROWID`/`ctid` (oculto no grid, na busca e na exportação) e UPDATE/DELETE passam a usar `WHERE ROWID = :p`/`ctid = :p`. Linhas duplicadas, BLOB, datas e números grandes deixam de impedir a alteração. No PostgreSQL só para tabelas comuns (views e partições seguem pelo fallback). MySQL sem PK continua localizando por todas as colunas, agora com aviso.

## [1.35.0] - 2026-10-06
### Adicionado
- **Instalador — telas opcionais**: depois da escolha da pasta, o assistente mostra duas telas em português que podem ser puladas com **Avançar** (e não aparecem em atualizações automáticas). **Oracle Instant Client**: explica quando é necessário (Oracle 11g ou anterior e backup com expdp/impdp), traz os links de download e do Visual C++ Redistributable, sugere a pasta `C:\oracle` (com opção de criá-la) e diz onde informar o caminho no app. **Assistente de IA**: chave de API (BYOK) ou modelo local com o Ollama. O `instalar-extras.cmd` e o LEIA-ME continuam como alternativa.

### Segurança
- A **senha e o cookie do WTA** agora ficam criptografados no `config.json` (estavam em texto plano) e não voltam mais para a tela nem para a API; a tela mostra "senha salva e protegida".
- **Servidor web/Docker**: a API key é comparada em tempo constante, 10 chaves erradas por minuto bloqueiam a origem (429), sem API key a API só responde para `localhost` (fecha DNS rebinding) e um erro dentro de uma rota não derruba mais o processo nem deixa a requisição pendurada (vira 500 em JSON).
- **MCP**: toda tool declara `readOnlyHint`/`destructiveHint`, para o cliente pedir confirmação. `HUB_MCP_MODE=readonly` registra só as 85 tools de leitura. `db_execute_query` recusa comando de escrita em conexão marcada como produção.
- **Backup com comando personalizado**: host, senha ou caminho com espaço ou aspas deixam de poder injetar argumentos. Backup e restore MySQL com `.gz` corrompido ou processo que encerra cedo deixam de derrubar o app e passam a respeitar um tempo limite de 20 min.
- **Logs**: só arquivos com extensão de log podem ser zerados e o visualizador não lê a pasta de dados do app (`config.json` e chave).
- A chave do Gemini passa no header, não mais na URL. URLs de metadados de nuvem (169.254.x.x) são recusadas. Chamadas HTTP internas ganham tempo limite ocioso de 60 s e teto de 512 MB. O Karaf em modo debug no WSL valida caminho e script. O navegador de perfil só abre `http`/`https`.
- O `config.json` é gravado de forma atômica e um segredo que não consegue ser criptografado deixa de ser gravado em texto plano.

### Corrigido
- O instalador voltou a abrir em **português (pt-BR)**: a configuração anterior forçava o inglês.
- Fechar o app no meio de um log, deploy ou backup não gera mais "Object has been destroyed", e ao sair o app encerra o Karaf embutido, os agendamentos de backup e o receptor OTLP.
- **Configurações**: escolher o arquivo de uma fonte de log perdia o caminho (só o nome era aplicado). A tela não mostra mais "Não salvo" logo na abertura quando os launchers de rotina estavam salvos sem normalizar, e depois de **importar** um arquivo ela recarrega do disco (antes continuava marcando alterações pendentes). Falha ao salvar passa a mostrar um aviso na tela.
- Docker: o healthcheck agora envia a API key (o container ficava "unhealthy"), `.env` e certificados não entram mais na imagem e o `npm ci` do runtime não depende mais do `patch-package`.
- Ajuda e README: contagem de 166 tools MCP, nível de permissão `asInvoker` e fallbacks de versão corrigidos.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- Dependências atualizadas com `npm audit fix` e remoção do `patch-package` (vulnerabilidades 26 para 21, altas 10 para 5). O patch do `fastembed` foi removido (a versão 2.1.1 não precisa mais dele).
- **Diálogos**: as confirmações (`window.confirm`) e avisos (`alert`) do app, que travavam a janela e ignoravam o tema, viraram um diálogo próprio e toasts. O diálogo respeita Esc, clique fora e Tab (o foco não escapa para a tela de trás), devolve o foco ao fechar e é lido corretamente por leitores de tela. Os avisos importantes (como os alertas de uma importação de configurações) pedem um "Entendi" em vez de sumir sozinhos. Os 49 modais do app (Karaf, containers, Git, banco, documentação, qualidade e outros) passam pelo mesmo `Modal`: foco preso e devolvido, nome acessível e camada padronizada. Esc e clique fora continuam sem fechar os formulários e editores, como antes; os visualizadores (histórico, logs, diff, detalhes) fecham com Esc.
- A tela de Configurações foi reorganizada por dentro (de 1204 para 241 linhas, com a lógica em hooks por assunto e testes das regras puras), sem mudar o que o usuário vê.
- O registro de canais IPC do app (um arquivo de 1588 linhas, uma função com 24 parâmetros) foi dividido em 18 arquivos por assunto, e o adaptador web (2205 linhas) em 16 módulos. Saíram 10 canais IPC que ninguém chamava, e um teste agora confere que todo canal chamado pelo preload tem handler, que nenhum handler fica sem uso e que cada evento escutado é emitido.
- O instalador não leva mais os planos internos de `docs/superpowers`. Removidos scripts e módulos sem uso (`extract_tools`, `releaseNotesUtils`, `NetworkPortScanner`).

## [1.34.0] - 2026-10-06
### Adicionado
- **Banco de Dados — abas de consulta**: cada aba tem a sua conexão, o seu editor, o seu resultado (com filtros, ordenação e plano de execução) e a sua transação (sessão própria, com commit e rollback independentes). As abas continuam montadas quando ocultas, então trocar de aba ou de banco não apaga o resultado das outras e dá para **comparar dados entre conexões diferentes**. Clicar numa conexão da sidebar volta para a aba mais recente dela ou abre uma nova com a consulta padrão do banco; o botão **+** abre outra aba na conexão selecionada (até 12) e o botão do meio do mouse fecha. A barra indica o banco por cor e mostra um ponto âmbar quando há alterações pendentes.
- O texto e a conexão de cada aba **persistem entre aberturas**; abas de conexões apagadas somem.
- Fechar uma aba com alterações pendentes (alterações do grid não aplicadas ou comandos sem commit) pede confirmação e encerra a sessão com rollback.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- Ao trocar de conexão, o editor deixa de manter o texto da conexão anterior: cada conexão tem a sua aba, com a consulta padrão do banco na primeira vez.
- A lista de tabelas e as colunas da sidebar ficam em cache **por conexão**: alternar entre bancos não recarrega a lista, e colunas de tabelas com o mesmo nome em bancos diferentes não se misturam mais.
- O histórico de execuções é único e compartilhado entre as abas.

### Testes
- Lógica de abas (criar, selecionar, fechar, reabrir por conexão, reconciliar com as conexões existentes e persistência) coberta por testes.

## [1.33.0] - 2026-10-06
### Adicionado
- **Banco de Dados — transações**: cada conexão ativa ganha uma sessão própria, com barra **Auto-commit / Manual**, **Commit (F11)**, **Rollback (F12)**, contador de alterações pendentes e **Cancelar consulta**. Conexões marcadas como **Ambiente de produção** (novo campo no cadastro) começam em modo manual. Há confirmação para `UPDATE`/`DELETE` sem `WHERE` (em auto-commit) e para `DROP`/`TRUNCATE`, e aviso ao voltar para auto-commit com alterações pendentes. No PostgreSQL, um erro dentro da transação desfaz só o comando que falhou. Fechar o app faz rollback do que estiver pendente.
- **Banco de Dados — editor Monaco**: destaque de sintaxe, busca, múltiplos cursores, comentar linhas e formatar (`Ctrl+Shift+F`). O **autocomplete** funciona no cursor e conhece o contexto: colunas após `alias.` (carregadas sob demanda), tabelas após `FROM`/`JOIN`, colunas das tabelas do comando em `SELECT`/`WHERE`/`ON` (mesmo com o `FROM` depois do cursor), funções por dialeto, palavras-chave e snippets (`sel`, `ins`, `upd`, `cte`, `begin`...). `Ctrl+Enter` executa a seleção ou o comando sob o cursor; `F5` executa o script inteiro, parando no primeiro erro.
- **Banco de Dados — descrever tabela**: painel com colunas (PK, FK, NOT NULL, default, comentário), constraints (com navegação pelas chaves estrangeiras), índices, triggers e DDL, aberto pelo botão ⓘ da tabela ou por `F4` no editor. A sidebar passou a filtrar por tipo de objeto (tabelas, views, procedures, functions, packages, sequences, triggers, sinônimos, types), com contagem e selo de objeto inválido. Suporta `OWNER.TABELA` no Oracle (DDL por `DBMS_METADATA`), PostgreSQL e MySQL.
- **Banco de Dados — resultados**: exportar em **Excel (.xlsx)**, **CSV para Excel Brasil** (`;`, BOM e vírgula decimal), CSV padrão e JSON; botão **Carregar mais** quando o resultado atinge o limite (de 100 até 10.000 linhas); edição do grid **em lote** com **Aplicar** e **Descartar**, na mesma transação do editor; plano de execução em **árvore** (Oracle e PostgreSQL) com custo próprio por operação, alertas de *full scan* e produto cartesiano e predicados.
- Cadastro de conexão: opção **Usar SSL/TLS** para PostgreSQL e MySQL, antes inacessível pela interface.

### Corrigido
- **PL/SQL**: blocos `BEGIN ... END;` perdiam o `;` final e davam ORA-06550; o `/` terminador também passa a ser tratado.
- **PostgreSQL e MySQL**: as consultas traziam todas as linhas para a memória antes do corte; agora usam `LIMIT`, e há timeout de 60 s. O resultado avisa "Limite atingido" quando existem mais linhas.
- A conexão compartilhada era fechada no meio de uma consulta mais longa que 30 s, e o cache ignorava senha, modo SID/Service, Thick e SSL.
- Clicar numa tabela com maiúsculas ou símbolos no PostgreSQL (ex.: `public.Clientes`) gerava um `SELECT` que falhava; agora o nome vai entre aspas quando o banco exige.
- Resultado sem linhas dizia "nenhum resultado corresponde aos filtros" e oferecia remover filtros; agora informa que a consulta rodou e não retornou linhas.

### Testes
- Novos testes para sessões e transações, autocomplete, divisão de scripts, catálogo por banco, exportação (incluindo leitura do `.xlsx` gerado), edição em lote e plano em árvore. Os caminhos de transação foram verificados por mutação.

## [1.32.0] - 2026-10-06
### Adicionado
- **Qualidade em páginas próprias**: o menu **QA** do cabeçalho agora abre quatro páginas separadas — **Homologação** (Matriz, Prontidão e Roadmap; atalho `Alt+Q`), **Validador Regressivo**, **Test Runners** e **TAUT (Cypress)**. Cada página mostra só o que é dela; Release, Exportar Relatório e Novo Cenário ficam apenas em Homologação. A Matriz de Validação é única e compartilhada, então o resultado de um runner continua atualizando os cenários vinculados. As novas páginas também aparecem na busca rápida (`Ctrl+K`).
- **Matriz de Validação**: editar cenário já criado (título, alvo, categoria e notas), exportar os cenários exibidos em **CSV** (UTF-8, com proteção contra injeção de fórmula no Excel), ordenar por Status, Cenário, Alvo, Categoria e Atualizado (em Status, falhas e bloqueios vêm primeiro), coluna **Atualizado**, contador "Exibindo N de M" com *Limpar filtros* e cards de métrica clicáveis que filtram a Matriz por status.
- **Primeiro uso**: ao concluir o tour, os caminhos obrigatórios vazios (repositórios, IDE) são preenchidos com o que a detecção automática encontrar, e o app avisa quais foram preenchidos. Nunca sobrescreve valores já configurados.
- **Instalador (NSIS)**: sempre em pt-BR, com atalhos de Desktop e Menu Iniciar e execução ao finalizar declarados explicitamente.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Marca**: "Dev Manager" deu lugar a **Hub Manager** na interface, na Central de Ajuda, nas descrições das tools MCP, no README, no DOCKER.md, no AGENTS.md, no LEIA-ME e nas notas de release. O README e o LEIA-ME apontam o instalador `Hub Manager Setup <versão>.exe` e a variável `HUB_MANAGER_EXE`; o launcher do MCP continua aceitando `DEV_MANAGER_EXE`. A pasta de dados, o `dev-manager-mcp.cmd` e o nome do servidor MCP não mudaram.
- **Configurações → Qualidade**: deixa claro que a sincronização com Zephyr, Jira e Azure ainda não existe (as fontes só ficam registradas); o selo "ATIVA" virou "SELECIONADA".
- **Remover cenário** da Matriz pede confirmação.
- Removido o código sem uso de *evidências* (`QualityEvidence` e a seção do relatório em Markdown), que nenhuma tela utilizava.

### Corrigido
- **Onboarding reaparecia na 2ª abertura**: o app apagava os marcadores gravados quando o usuário pulava a introdução antes de o Electron responder a primeira execução. Recarregar a janela também não reabre mais o onboarding nem o "O que há de novo", e a versão do app passa a ser lida na primeira execução.
- **"Detectar automaticamente"** sobrescrevia caminhos já configurados com vazio quando a detecção não achava nada; agora só preenche campos vazios.
- **Dados ao atualizar**: a pasta de dados do Electron (`localStorage`: Matriz de Qualidade, tema, marcadores de onboarding) fica fixa em `%APPDATA%\dev-manager`. A troca do nome do pacote para `hub-manager` a moveria e faria quem atualiza perder esses dados.
- **Sincronização de Test Runners com a Matriz**: o aviso podia mostrar contagem errada; runner abortado agora marca o cenário como *Bloqueado* (antes virava *Falha*); vínculos que já não existem na Matriz são avisados.
- **Prontidão** sem cenários mostra "Sem cenários para avaliar" em vez de "Bloqueado".
- **Acessibilidade na Qualidade**: rótulos nos filtros, busca, status, ações de linha e campo de release; o modal de cenário tem `role="dialog"`, fecha com `Esc` e a tabela anuncia a ordenação (`aria-sort`). A tabela da Matriz tem largura mínima por coluna, para não espremer o texto em telas estreitas.

### Testes
- Cobertura de `readinessScore`, tolerância numérica das asserções e das regras de sincronização e edição da Matriz (lógica extraída dos hooks para funções puras). Verificado por mutação: as 5 alterações propositais de código que antes passavam sem falha agora são detectadas.

## [1.31.3] - 2026-10-05
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Identidade do Produto (Rebranding)**: o cockpit agora se chama **Hub Manager**, com o subtítulo oficial *"Cockpit Integrado de Operação, Desenvolvimento e Qualidade"*. O novo posicionamento reflete a evolução da plataforma para atender toda a squad (Dev, QA, PO e SME) em fluxos de infraestrutura, banco de dados, catálogo de rotinas, qualidade de software e observabilidade.
- **Legibilidade**: nenhum texto da interface fica abaixo de 11px. O novo token `text-2xs` (11px) substituiu todas as fontes de 7 a 10,5px em badges, rótulos de seção, dicas de atalho e consoles.
- **Qualidade**: as abas agora estão agrupadas em Automação (TAUT, Test Runners), Validação (Matriz, Validador Regressivo) e Entrega (Prontidão, Roadmap). Os badges decorativos ("QA Hub", "Automação", "Oracle QA") saíram; ficam só a contagem da Matriz e a nota de Prontidão. Abas renomeadas: "TAUT (Cypress)", "Matriz" e "Prontidão (PO)".
- **Configurações**: as abas ficam em três grupos separados por divisor, e o contador só aparece quando há itens (antes mostrava 0). A barra virou o componente `SettingsTabsNav`.
- **Contraste**: o texto do botão primário atinge 4,5:1 em todos os temas (texto escuro nos temas escuros; laranja e verde do tema claro levemente mais escuros). No tema claro, tons fixos como `text-emerald-500`/`-600` e o texto secundário em chips ficam mais escuros, preservando consoles e superfícies escuras.

### Corrigido
- **Acessibilidade**: os campos de Configurações agora têm rótulo associado (`label` ligado ao campo ou `aria-label`), incluindo busca, perfis de ambiente, launchers por extensão, portas monitoradas e o toggle do WinThor Start. Leitores de tela leem o nome do campo, e o rótulo não some mais ao digitar.
- **Central de Ajuda**: os nomes das abas de Qualidade no Guia dos Módulos e nos atalhos acompanham a nova interface.

## [1.31.2] - 2026-10-05
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Qualidade — Painel de Prontidão (PO)**: os cartões por categoria (Rotinas Delphi, Serviço Karaf, API REST, Fluxo E2E) agora mostram números reais calculados da Matriz de Validação (aprovados/total, barra de progresso e contagem de pendentes, em teste, falhas e bloqueados). Antes eram textos fixos, que sugeriam ler a saúde do Karaf.
- **TAUT**: o cabeçalho mostra "Cypress não detectado" quando não há versão no projeto (antes exibia "Cypress 15.6.0" fixo). O placeholder do campo Release deixou de sugerir `v1.24.0`.

### Corrigido
- **Matriz de Validação**: cenários-modelo antigos já gravados no navegador (um "Aprovado" e um "Em teste" com testador "QA Team", nunca verificados) voltam a *pendente* ao abrir a tela, e a release `v1.24.0` antiga é limpa. Itens editados pelo usuário são preservados.

## [1.31.1] - 2026-10-05
### Adicionado
- **Prefixo das chaves de cenário Zephyr (TAUT)** em Configurações > Diretórios & IDE (`tautKeyPrefix`): restringe a cobertura e o Intake CSV às chaves de um projeto (ex.: `PROJ-T`). Vazio aceita qualquer chave no formato `ABC-T123`.
- Detecção automática do projeto TAUT por qualquer pasta `taut*` (além de `cypress-tests`, `cypress` e `e2e-tests`) no diretório de projetos.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Qualidade — Matriz de Validação**: os 4 cenários-modelo iniciais agora nascem como *pendentes* (antes, um vinha "Aprovado" sem verificação) e a Release padrão ficou vazia (era `v1.24.0`). Dados inválidos no `localStorage` não quebram mais a tela.
- **Qualidade — Roadmap**: status refletem o que já existe (*Disponível*) e o que *ainda não foi implementado*.
- **Qualidade — Prontidão**: com falha, bloqueio ou pendência, o veredito nunca é "Release Pronta".
- **Qualidade — Fontes (Zephyr/Jira/Azure)**: o botão *Testar* agora informa que a validação é só local e que a sincronização ainda não está implementada.
- **TAUT**: sem CSV em `Insumo/` a porcentagem de cobertura não é calculada (`baselineMissing`), em vez de dar 100% trivial. O nome "TAUT-Mississauga" e o prefixo `DDWMISSI-T` deixaram de ser fixos no código, na UI, na Ajuda e nas tools MCP.
- **Validador Regressivo**: suíte só é aprovada se houver asserções e todas puderem ser verificadas; JSON de payload inválido gera erro (antes era ignorado) e a issue de exemplo deixou de ser pré-preenchida.
- **Test Runners**: o comando respeita aspas (ex.: `node -e "..."`) e um diretório de trabalho inexistente falha com mensagem, em vez de rodar na pasta do próprio app.
- **Perfil de deploy de exemplo** vem com as etapas desabilitadas (as coordenadas Maven são fictícias).
- **WSL/INFR e Rotinas**: removidos caminhos pessoais fixos; a detecção usa a pasta do usuário atual e o header de Rotinas mostra "não configurada" quando não há diretório.
- A tool MCP `db_save_backup_config` agora explica que o cron só é reagendado pelo app desktop/servidor.

### Corrigido
- **DB Studio**: Ctrl+Enter executa a query mesmo com a lista de sugestões aberta (antes aceitava a sugestão e substituía o texto digitado).
- `saveSettings` deixou de responder sucesso quando a gravação do `config.json` falha.
- O erro do botão *Simular Tráfego* (APM) deixou de ser engolido.

### Segurança
- A tool MCP `settings_save` devolvia as configurações sem sanitizar (senhas e tokens em texto puro); agora responde com os segredos ofuscados, como `settings_get`.
- O sincronismo de `.env` do TAUT não grava mais credencial padrão da API quando o login do WTA não está configurado.

## [1.31.0] - 2026-10-02
### Adicionado
- **Importação e Seleção de Conexões Oracle via `tnsnames.ora`**:
  - **Configuração de Caminho de Rede em Configurações > Banco de Dados**: Novo campo com botão de seleção de arquivo (`.ora`) no Windows Explorer para definir o caminho do arquivo `tnsnames.ora` (ex.: `C:\oracle\product\11.2.0\dbhome_1\network\admin\tnsnames.ora`);
  - **Configuração Automática de `TNS_ADMIN`**: Ao iniciar conexões ou inicializar o Oracle Thick Client, o Dev Manager detecta automaticamente o diretório do `tnsnames.ora` e ajusta as variáveis de ambiente necessárias e o `configDir` do driver Oracle;
  - **Seletor Visual de Conexões no DB Studio**: No modal de criação/edição de conexões Oracle (`ConnectionModal`), agora há um seletor visual (`OracleTnsSelector`) que lê o arquivo configurado, exibe todos os aliases cadastrados e preenche instantaneamente o nome, host, porta, base de dados (SID ou Service Name) e modo de conexão com 1 clique;
  - **Fallback Manual no Modal**: Caso o caminho não esteja definido nas configurações globais, o usuário pode selecionar um arquivo `.ora` pontual diretamente dentro do próprio modal de conexão;
  - **Parser Puro de TNS**: Novo utilitário (`tnsnamesParser.ts`) com suporte a comentários, múltiplos aliases na mesma definição, `SERVICE_NAME`, `SID` e protocolo `TCP`;
  - **Nova Ferramenta MCP (`db_list_tns_entries`)**: Total do catálogo expandido para **166 ferramentas**, permitindo que assistentes de IA inspecionem aliases e parâmetros de rede de arquivos `tnsnames.ora`;
  - **Sincronização nos Três Transportes**: Handlers IPC `db:parse-tnsnames`, rotas REST `POST /api/db/tnsnames/parse` e `GET /api/db/tnsnames`, e tool MCP correspondente.

## [1.30.0] - 2026-10-02
### Adicionado
- **Suporte Nativo a Apache Karaf no WSL 2 (Linux Virtualizado)**:
  - **Seletor de Ambiente em Configurações > Apache Karaf**: Nova seção dedicada (`KarafWslSection`) permitindo alternar entre o modo padrão *Local (Windows Nativo)* e *WSL 2 (Linux Virtualizado)* sem nenhum impacto ou quebra no ambiente Windows existente;
  - **Detecção Automática de Distribuições WSL**: Listagem automática das distribuições instaladas (Ubuntu, Debian, etc.) com status de execução em tempo real e seleção rápida via dropdown;
  - **Resolução Híbrida de Caminhos Linux e Windows UNC**: O Dev Manager agora aceita tanto caminhos do Linux (ex: `/home/usuario/karaf`) quanto caminhos UNC de rede do Windows (`\\wsl.localhost\Ubuntu\home\usuario\karaf`), mapeando-os de forma bidirecional transparente;
  - **Execução Transparente de Comandos OSGi**: Comandos de deploy (`bundle:list`, `feature:install`, diagnósticos OSGi e verificações JMX) passam a ser executados diretamente via `wsl.exe -d <distro> -- <path>/bin/client` quando configurado em modo WSL;
  - **Inicialização em Debug e Encerramento Limpo**: Inicialização do servidor Karaf em modo Debug (via terminal externo ou console integrado) invocando o container Linux no WSL, com liberação limpa de processos via `pkill -f karaf` no reset de ambiente;
  - **Fallback de Rede Inteligente**: Checagem de disponibilidade do Karaf via porta SSH (`8101`) com teste em `127.0.0.1` e fallback automático para o IP virtual da distro WSL caso o localhost forwarding não esteja ativo;
  - **Documentação e Central de Ajuda**: Novo tópico de FAQ completo adicionado na Central de Ajuda (Alt+9) com orientações passo a passo e dicas de rede espelhada (`networkingMode=mirrored` no `.wslconfig`).

## [1.29.0] - 2026-10-02
### Adicionado
- **Obtenção Flexível de Payloads de Integração no Validador Regressivo (Banco Oracle & API REST Externa)**:
  - **Consulta Direta no Banco Oracle (`PCINTEGRACAOCORE`)**: Novo modal interativo (`QaFetchPayloadModal` / `QaOraclePayloadTab`) com botão *"Obter Payload"* na aba de dados, permitindo localizar instantaneamente os payloads originais de transações recepcionadas pelo PDVSync e WSH gravados na tabela `PCINTEGRACAOCORE` (coluna `DADOSTRANSFORMADOS`);
  - **5 Modos Especializados de Filtro no Banco**:
    - *CPF/CNPJ do Consumidor (`cgcEnt`)*: Localiza transações diretamente pelo documento do cliente gravado no JSON (ex.: `68886626088`);
    - *Cupom e Filial*: Busca combinada por número do cupom fiscal e código de filial da venda;
    - *Chave NFC-e / NF-e*: Filtro por chave SEFAZ de 44 dígitos (`chaveNfce` / `chaveNfe`);
    - *ID Externo ou Interno*: Busca por identificador de integração (ex.: `pdvsync-vendamensagem-...`);
    - *Últimas Transações*: Listagem dos registros mais recentes recebidos na fila de integração;
  - **Busca Direta via API REST Externa (`QaApiPayloadTab`)**: Nova aba permitindo disparar requisições HTTP (`GET` ou `POST`) diretamente para endpoints de serviços de mensageria, gateways ou microsserviços externos. Suporte a cabeçalhos customizados (tokens, Bearer, API Keys), corpo em JSON e extração flexível via JSONPath (ex.: `data.pedido`);
  - **Persistência de Preferências**: Armazenamento automático da última URL de API e headers configurados para agilizar testes subsequentes;
  - **Auto-Mapeamento de Binds em 1 Clique**: Ao carregar o payload para o teste regressivo, o Dev Manager formata o JSON e extrai automaticamente os parâmetros de bind (`:codFilial`, `:numCupom`, `:chaveNfe`, `:vlTotal`, etc.) para execução imediata das asserções;
  - **Novas Ferramentas MCP (`qa_fetch_incoming_payload` e `qa_fetch_api_payload`)**: Total do catálogo expandido para **165 ferramentas**, permitindo que assistentes de IA localizem payloads no banco ou consultem APIs externas diretamente;
  - **Sincronização nos Três Transportes**: Handlers IPC `qa:search-core-payloads` e `qa:fetch-api-payload`, rotas REST `POST /api/qa/payloads/search` e `POST /api/qa/payloads/fetch-api`, e tools MCP correspondentes.

## [1.28.2] - 2026-10-02
### Adicionado
- **Novos Templates Oficiais de Homologação no Validador Regressivo Oracle (`QaRegressionRunner`)**:
  - **Pré-Venda Balcão Omni (TV7 e TV8 — Entrega / Encomenda / Retira)**: Bateria automatizada cobrindo validação de cabeçalho (`PCPEDC` com `NUMPEDHUBE` e `NUMPEDENTFUT`), itens do TV7 (`PCPEDI` com validação de `TIPOENTREGA` 'RI'/'RP'/'EN'/'EF', status `NUMCAR Gravado` e status de desconto `PERCOM`), itens futuros do TV8, validação cadastral e de cidade do cliente (`PCCLIENT`/`PCCIDADE`) e validação da mensageria no PDVSync (`PCINTEGRACAOCORE` garantindo status de sucesso `RECEBIDO`/`RESGATADA` e alertando falhas em `DISPONIVEL`);
  - **Movimentação de Caixa — Sangria e Suprimento (PDV / ECF)**: Validação das operações financeiras de frente de caixa com verificação da fila de mensageria (`PCFILAMENSAGEMHISTORICO` com tipo `SANG`/`SUPR`), vales de caixa de ECF (`PCVALECXECF` com tipo 'A' para sangria e 'U' para suprimento) e réplica para a tesouraria/retaguarda (`PCVALECX`);
  - **Inutilização de Numeração NFC-e (SEFAZ)**: Validação do registro de inutilização fiscal na `PCINUTILIZACAONFCE` com verificação de protocolo SEFAZ autorizado (`PREENCHIDO_INUTILIZACAO = 'S'`), faixas inicial e final e justificativa;
  - **Enriquecimento da Venda PDV Fim-a-Fim**: Inclusão de novos passos no template de Venda (`wsh-venda-pdv-completa`) para conferência de baixa real no estoque (`PCLOGESTOQUE`), custos do produto (`PCMOV` com custos financeiro, contábil, reposição e real), itens ajustados por embalagem (`PCPEDI` com `QTUNIT`) e cálculo de troco / pagamentos digitais e TEF (`PCPRESTECF` com `CODBANDEIRA_AJUSTADO` e `NSU_AJUSTADO`);
  - **Inicialização Automática de Novos Templates Padrão**: Ajustado o `QaRegressionService.ensureDefaultTemplates` para inicializar automaticamente quaisquer novos templates padrão sem sobrescrever templates customizados ou duplicar arquivos já existentes.

### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Modularização de Templates (Regra de 300 Linhas)**: Subdivisão do catálogo de templates padrão em submódulos dedicados em `src/main/utils/qaTemplates/` (`templateVendaPdv.ts`, `templateCancelamento.ts`, `templateKitCesta.ts`, `templatePreVendaTv7Tv8.ts`, `templateMovimentacaoCaixa.ts`, `templateInutilizacaoNfce.ts`), mantendo todos os arquivos com menos de 250 linhas.

## [1.28.1] - 2026-10-02
### Adicionado
- **Exportação & Guia Prático de Templates no Validador Regressivo (`QualityPage` / `QaRegressionRunner`)**:
  - **Exportação Direta do Template Selecionado**: Botão *"Exportar Template"* adicionado na barra superior do Validador Regressivo, permitindo baixar o cenário ativo em arquivo `.json` identado (`{template-id}.json`) com 1 clique;
  - **Exportação no Editor de Templates**: Opção *"Exportar JSON"* adicionada na barra de ações de edição de templates (`QaRegressionTemplatesManager`), permitindo salvar o template em disco local antes ou depois de persistir no banco;
  - **Exportação em Lote (Backup Completo)**: Novo botão *"Exportar Todos"* na listagem geral do Gerenciador de Templates, gerando um bundle JSON com todos os cenários cadastrados para compartilhamento entre o time de QA e versionamento;
  - **Guia Didático Interativo ("Como Usar")**: Novo modal (`QaRegressionTemplatesHelpModal`) acessível tanto no Validador Regressivo quanto no Gerenciador de Templates, com 4 abas didáticas:
    - *Fluxo Passo a Passo*: Conceito dos templates e ciclo de 6 etapas desde a escolha do banco até a evidência no Jira;
    - *Tipos de Asserção*: Tabela explicativa detalhada de `JSONPath`, `Literal`, `<S>` (preenchido), `<N>` (nulo), `<0>` (zero) e `Regex` com sintaxes e exemplos de uso;
    - *Exportação & Compartilhamento*: Instruções de exportação individual, em lote e importação JSON;
    - *Exemplo de JSON*: Código canônico de template com botão de 1 clique para copiar (`Copiar JSON`);
  - **FAQ Detalhado na Central de Ajuda**: Novo tópico na Central de Ajuda (Alt+9) cobrindo criação, configuração de binds nomeados e exportação de templates;
  - **Utilitário Dedicado (`qaTemplateExportUtils`)**: Módulo puro de serialização, sanitização e download de templates com cobertura de testes unitários automatizados (`qaTemplateExportUtils.test.ts`).

## [1.28.0] - 2026-10-01
### Adicionado
- **Integração & Cockpit de Automação TAUT (Cypress E2E + Oracle + Zephyr Scale)**:
  - **Novo Painel "Automação TAUT" na Central de Qualidade (`QualityPage`)**: Cockpit visual dedicado para conectar o projeto de testes automatizados da equipe de qualidade (`TAUT-Mississauga`) com resolução automática de caminho e monitoramento do ambiente.
  - **Sincronização de Ambiente em 1 Clique (`syncEnvFromDevManager`)**:
    - Sincronização automática das credenciais da conexão Oracle ativa no Dev Manager (`USER_BD`, `PASS_BD`, `TNS_NAME`, `INSTANT_CLIENT`) diretamente para o arquivo `.env` do TAUT;
    - Parametrização dinâmica das URLs da API do WinThor Anywhere (`URL_API_WINTHOR`, `URL_API_AUTH`, `URL_API_PARAMETRO`), permitindo alternância instantânea entre as versões `v39` e legado.
  - **Disparador Inteligente por Tags Cypress (`@cypress/grep`)**:
    - Execução headless com filtragem por tags com seleção rápida de chips: Meta-tags (`@esteira`, `@critico`, `@regressao`, `@contrato`, `-@develop`) e Módulos de Negócio (`@winthor-pedido-venda`, `@winthor-tributacao`, `@winthor-financeiro`, `@winthor-fiscal`, `@winthor-logistica`, `@winthor-wms`);
    - Suporte a abertura interativa da interface gráfica do Cypress com 1 clique (`cy:open`);
    - Terminal streaming integrado com saída em tempo real e botão de abortar/cancelar seguro com encerramento de árvore de processos (`killProcessTree`).
  - **Relatório e Rastreabilidade Zephyr Scale (`COVERAGE.md`)**:
    - Mapeamento e vinculação de cenários de teste documentados em planilhas CSV (`Insumo/*.csv`) com specs Cypress (`cypress/e2e/**/*.cy.ts`) através dos identificadores de teste Zephyr (`DDWMISSI-T\d+`);
    - Painel visual com cards de métricas (Total de Cenários, Automatizados, Pendentes e Taxa de Automação), busca textual por ID, descrição ou arquivo, e filtros rápidos por status.
  - **Catálogo de Specs & Suítes Cypress**:
    - Listagem e agrupamento automático de arquivos `.cy.ts` por submódulo, contadores de testes e lista de tags declaradas nos blocos `it`/`describe`.
  - **Orquestrador de Intake CSV com IA (Subagente 0)**:
    - Leitor automático de arquivos CSV de insumo na pasta `Insumo/`;
    - Extrator inteligente de cenários e gerador de prompt estruturado e plano de implementação para acelerar a criação de novas specs Cypress com assistentes de IA seguindo o padrão do TAUT Mississauga.
  - **Novas Ferramentas no Servidor MCP (Total: 161 Ferramentas)**:
    - `taut_get_status`: Inspeciona o diretório do projeto TAUT, versão do Cypress, variáveis do `.env` e status do banco Oracle;
    - `taut_run_tests`: Dispara execução de testes Cypress (headless ou interativo) com suporte a tags do `@cypress/grep` e specs específicos;
    - `taut_get_coverage`: Analisa a cobertura de testes do Zephyr Scale cruzando arquivos de insumo CSV com specs implementadas;
    - `taut_list_specs`: Cataloga todos os arquivos de especificação `.cy.ts` com tags e contadores de testes;
    - `taut_sync_env`: Sincroniza credenciais do Oracle ativo e URLs de API do Dev Manager para o `.env` do TAUT;
    - `taut_process_csv_intake`: Lê planilhas de insumo CSV e monta prompt/plano de implementação formatado para assistentes de IA.
  - **Sincronização nos Três Transportes**:
    - **Electron IPC**: Handlers `taut:get-status`, `taut:save-path`, `taut:get-coverage`, `taut:list-specs`, `taut:sync-env`, `taut:process-intake`, `taut:run-tests`, `taut:abort-tests`;
    - **Servidor Express / REST & WebSocket**: Endpoints `/api/taut/*` e canal de streaming em tempo real `taut:chunk`;
    - **Documentação e Central de Ajuda**: Atualizada a contagem total para 161 tools MCP em `docs/MCP_TOOLS.md` e na Central de Ajuda (`HelpModulesTab`, `helpData`).

## [1.27.0] - 2026-10-01
### Adicionado
- **Runner de Testes Automatizados & Cockpit de Automação (Central de Qualidade)**:
  - **Aba "Test Runners" na Central de Qualidade (`QualityPage`)**: Nova visão com gerenciamento visual e execução de suítes de testes automatizados com terminal interativo e streaming de stdout/stderr via WebSocket/IPC.
  - **Suporte Multi-Framework / Multi-Linguagem**:
    - **Backend Java / Apache Karaf**: Execução de `mvn test` e `mvn verify` (JUnit / Mockito), com resolução de executáveis Maven (`mvnw.cmd` e `mvn`), detecção de `JAVA_HOME` e parsing nativo de relatórios Surefire/Failsafe;
    - **Testes Web End-to-End**: Integração com **Playwright** (`npx playwright test`) e **Cypress** (`npx cypress run`), com extração automática de contadores de specs e testes passados, com falha ou ignorados;
    - **Contratos e Testes de API REST**: Integração com **Newman / Postman CLI** (`npx newman run`), com parsing da tabela de asserções do Postman;
    - **Scripts Customizados**: Suporte a qualquer comando/script arbitrário definido pelo desenvolvedor ou QA.
  - **Presets Prontos de Início Rápido**:
    - Botões para adicionar com 1 clique runners pré-configurados para Maven Unit/Integration, Maven Verify com Fail-Safe, Playwright E2E, Cypress E2E e Newman API Collections.
  - **Sincronização com a Matriz de Validação**:
    - Vínculo direto de suítes de teste a um ou múltiplos cenários da Matriz de Validação;
    - Botão *Sincronizar com Matriz* que atualiza instantaneamente o status dos cenários vinculados (para *Aprovado* ou *Falhas/Bugs*) e carimba a evidência com a data, hora e contadores da execução, refletindo automaticamente no Score de Prontidão da release do PO.
  - **Histórico Persistido & Controle de Processos**:
    - Armazenamento em disco das últimas 100 execuções analíticas com filtros e visualização de saída;
    - Cancelamento seguro e imediato via botão *Abortar*, com encerramento em árvore de processos (`killProcessTree` / `taskkill /F /T`).
  - **Sincronização Completa nos Três Transportes**:
    - **Electron IPC**: Handlers `test-runner:list`, `test-runner:save`, `test-runner:delete`, `test-runner:execute`, `test-runner:abort`, `test-runner:get-history` e `test-runner:clear-history`;
    - **Servidor Express / REST**: Endpoints `/api/test-runner/list`, `/api/test-runner/save`, `/api/test-runner/execute`, `/api/test-runner/abort`, `/api/test-runner/history` e transmissão de chunks em tempo real via canal WS `test-runner:chunk`;
    - **Servidor MCP**: Novas ferramentas para assistentes de IA (`test_runner_list`, `test_runner_execute`, `test_runner_history`), totalizando **155 ferramentas**.

## [1.26.0] - 2026-10-01
### Adicionado
- **Validador Regressivo & Asserções de Banco (QA Studio / Oracle QA)**:
  - **Módulo Dedicado na Central de Qualidade (`QualityPage`)**: Nova aba *Validador Regressivo* com cockpit integrado para equipes de QA e desenvolvedores executarem baterias automatizadas de consultas SQL e validações de integridade no banco Oracle em 1 clique.
  - **Esteira de Asserções Fim-a-Fim do WinThor**:
    - Validação encadeada de todo o ciclo de vida de dados: Mensageria (`PCFILAMENSAGEMHISTORICO`), Documentos Eletrônicos (`PCDOCELETRONICO`), Cabeçalhos Fiscais e Venda (`PCNFSAID`, `PCPEDCECF`, `PCPEDC`), Dados do Consumidor (`PCVENDACONSUM`), Movimentação e Estoque (`PCMOV`, `PCPEDIECF`, `PCPEDI`), Contas a Receber / TEF (`PCPREST`, `PCPRESTECF`), Consistência de RCA / Operador x Matrícula (`PCEMPR`), Decomposição de Kits / Cestas (`PCPEDICESTA` + `PCEMBALAGEM`) e Fluxos de Cancelamento/Estorno (`PCNFCAN`, `PCNFCANITEM`).
  - **Mapeamento Inteligente por JSONPath & Regras Estritas**:
    - Suporte a extração de dados diretamente do payload JSON da API ou PDV colado na tela (`$.vlTotal`, `$.produtos[*].qt`, `$.consumidorFinal.cgcEnt`);
    - Botão *Mapear Binds* (varinha mágica) que varre o JSON e auto-preenche variáveis `:codFilial`, `:numCupom`, `:chaveNfe`, `:numPed`, etc.;
    - Avaliação de regras estritas: `<S>` (espera preenchido/not null), `<N>` (espera vazio/nulo), `<0>` (espera zero), valores literais e expressões regulares;
    - Encadeamento dinâmico de variáveis: passos anteriores podem extrair dados (ex.: `NUMTRANSVENDA`, `NUMPED`) e alimentar automaticamente os passos seguintes.
  - **Gerenciador de Cenários & Pasta Dedicada de Templates**:
    - Templates salvos em pasta dedicada (`qa-templates/`) no diretório de dados do app (ou customizável em configurações);
    - Templates padrão canônicos pré-carregados: *Venda PDV — Integração WSH Mississauga (Fim-a-Fim)*, *Cancelamento de Venda PDV* e *Venda com Kit / Cesta*;
    - Criação, edição, duplicação e exclusão visual de cenários, com editor de query SQL e regras de asserção por coluna;
    - Importação e exportação de templates em arquivos `.json` para fácil compartilhamento entre o time de QA.
  - **Exportação de Evidências em 1 Clique para Jira & Confluence**:
    - Botão *Copiar Markdown (Jira)*: Gera relatório completo com métricas de asserção, tabelas comparativas (Esperado vs Retornado no Banco), status visual (Aprovado / Divergência) e queries SQL executadas, já com o código da issue do Jira informado (ex.: `DDWMISSI-T966`);
    - Botão *Jira Table*: Gera tabela em formatação Confluence/Jira markup clássico com cores semânticas.
  - **Sincronização nos Três Transportes**:
    - **Electron IPC**: Handlers `qa:list-templates`, `qa:get-template`, `qa:save-template`, `qa:delete-template`, `qa:execute-suite` e `qa:get-templates-dir`;
    - **Servidor Express / REST (Headless & Docker)**: Endpoints `/api/qa/templates`, `/api/qa/templates/:id`, `/api/qa/execute` e `/api/qa/templates-dir`;
    - **Servidor MCP**: 3 novas ferramentas para assistentes de IA (`qa_list_templates`, `qa_get_template` e `qa_run_regression_suite`), elevando o catálogo total do cockpit para **152 ferramentas**.
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Reorganização dos Menus do Header & Central de Ajuda**:
  - **Botão Dedicado da Central de Ajuda na Barra de Ações**: A Central de Ajuda (`HelpCircle`, `Alt+9`) foi movida de dentro do dropdown de desenvolvimento para um botão de acesso rápido na barra superior direita (ao lado de Configurações, Status, Tema e Atualizar), com destaque visual ativo e integração ao tour de boas-vindas (`data-tour="help"`).
  - **Estruturação dos 4 Pilares Temáticos de Navegação**:
    - **Infraestrutura**: *Ambiente Dev*, *Containers*, *Deploy*, *Logs em Tempo Real* e *APM & Traces*;
    - **Dados & Rotinas**: *Banco de Dados* e *Catálogo de Rotinas*;
    - **Desenvolvimento & DevOps**: *Git & DevOps* (`Alt+5`) e *Documentação Semântica (RAG)* (`Alt+7`);
    - **Qualidade & Homologação**: Mantido como pilar estratégico independente (`nav-qa`), abrigando a *Central de Qualidade (QA Studio)* (`Alt+Q`) e preparado para a expansão das próximas telas e suítes de teste;
    - No seletor compacto para telas menores (< md), adicionada a seção *Sistema & Suporte* com navegação direta para a Central de Ajuda e Configurações.

## [1.25.0] - 2026-10-01
### Adicionado
- **Grupos de Containers Personalizados & Inicialização em 1 Clique (Containers & Docker)**:
  - **Painel Superior de Grupos (`ContainerGroupsBar`)**: Nova barra fixa no topo da tela de Containers exibindo cartões para cada grupo salvo (ex.: *Stack Backend*, *Bancos de Dados*, *Mensageria*), com contadores de status em tempo real (ex.: <code className="font-mono text-emerald-500 font-bold">X/Y rodando</code>), semáforo visual de execução (*Rodando*, *Parcial*, *Parado*), botões de ação rápida (*Subir Grupo* com streaming de progresso e *Parar* conjunto), edição e exclusão.
  - **Modal Inteligente de Grupos (`SaveEnvironmentModal`)**: Assistente remodelado para criação e edição de grupos, permitindo buscar e selecionar livremente qualquer container detectado no Docker local ou distribuições WSL via checkboxes, reordenar a sequência de subida e definir um tempo de espera opcional (*Delay/Warm-up* em segundos) entre a subida de cada container (ideal para bancos de dados ou message brokers que exigem estabilização antes dos serviços dependentes).
- **Seleção Múltipla & Barra Flutuante de Ações em Lote**:
  - **Seleção por Checkbox nos Cards**: Cada cartão de container (`ContainerCard`) agora conta com caixa de seleção dedicada e destaque visual ao ser selecionado, além de atalho no cabeçalho para *Selecionar Todos* ou *Limpar Seleção*.
  - **Barra de Ações em Lote (`ContainerBatchBar`)**: Barra flutuante contextual no rodapé da página exibindo a quantidade de containers marcados e botões de comando em lote em 1 clique:
    - **Subir Selecionados**: Inicia todos os containers selecionados de uma vez;
    - **Parar Selecionados**: Interrompe com segurança todos os containers marcados;
    - **Reiniciar Selecionados**: Executa reinicialização sequencial rápida do lote;
    - **Criar Grupo (N)**: Transforma a seleção atual instantaneamente em um novo grupo persistido, já abrindo o modal com os slots preenchidos.
- **Parada Coordenada & Sincronização nos Três Transportes (Electron, Express e MCP)**:
  - **`DockerService.stopContainerSequence`**: Novo método central de negócio no serviço de Docker com notificações de progresso em tempo real (`onProgress`) e tratamento de erros;
  - **Transporte IPC (Desktop)**: Handlers registrados `docker:stop-sequence` e aliases `container:start-sequence` e `container:stop-sequence`, com interfaces tipadas no `preload` e no `apiBridge`;
  - **Transporte REST / Express (Headless)**: Novos endpoints `POST /api/docker/stop-sequence` e `POST /api/containers/stop-sequence`;
  - **Servidor MCP**: Novas ferramentas disponibilizadas para agentes e LLMs: `docker_stop_sequence` e `docker_start_sequence`.
- **Documentação e Central de Ajuda**:
  - Card de Containers no Guia dos Módulos (`HelpModulesTab.tsx`) atualizado com Grupos de Containers e Ações em Lote;
  - Nova pergunta no FAQ da Central de Ajuda (`HelpPage.tsx`) com passo a passo sobre a criação de grupos, warm-up e controle em lote;
  - Catálogo de Ferramentas MCP (`docs/MCP_TOOLS.md`) atualizado para o total de 149 ferramentas.

## [1.24.0] - 2026-10-01
### Adicionado
- **Expansão do Dev Manager para QA & Donos de Produto (1ª Etapa - Módulo de Qualidade)**:
  - **4º Grupo Temático no Header ("Qualidade & Homologação")**: Novo menu superior ao lado de Infraestrutura, Dados e Desenvolvimento, com acesso rápido às ferramentas de qualidade e atalho global dedicado <kbd className="font-mono text-primary font-bold">Alt+Q</kbd>.
  - **Central de Qualidade (QA Hub)**: Nova página dedicada (`QualityPage`) concebida especificamente para apoiar analistas de qualidade (QA) e Product Owners (PO) no ciclo de homologação:
    - **Matriz de Validação & Homologação**: Tabela interativa para acompanhamento ágil de cenários de teste vinculados a rotinas Delphi, serviços Karaf, APIs e fluxos E2E, com alteração rápida de status (*Pendente*, *Em Teste*, *Aprovado*, *Falha/Bug*, *Bloqueado*), inclusão de novos cenários e persistência em `localStorage`.
    - **Painel de Prontidão da Release (PO)**: Semáforo executivo com cálculo automático de prontidão (*Readiness Score* de 0 a 100%) e taxa de sucesso dos testes para orientar a decisão de subida para produção.
    - **Exportação de Relatórios de Homologação em Markdown**: Botão *Exportar Relatório* que gera um resumo executivo com métricas e tabela de validação pronto para colar no Teams, Slack, Azure DevOps ou Jira.
    - **Apoio Direto ao Teste**: Atalhos em 1 clique para inspecionar logs em tempo real na tela de Logs, consultar massa de dados no Database Studio e disparar rotinas locais para teste.
    - **Roadmap & Futuras Demandas**: Painel documentando a evolução contínua planejada para QA e POs (automação de testes E2E com runners, central de evidências assistida e geração de massa de dados com IA).
  - **Configurações de Origens de Dados de Qualidade (Zephyr, Jira, Azure DevOps)**:
    - **Nova Aba "Qualidade & QA" em Configurações**: Gerenciamento centralizado de provedores de testes com templates pré-configurados para *Zephyr Scale (Cloud v2)*, *Zephyr Squad / Jira Server*, *Jira Software (Bugs & Histórias)* e *Azure DevOps Test Plans*;
    - **Criptografia em Repouso de Segredos**: Todos os tokens de API, Zephyr Tokens e PATs são persistidos no `config.json` criptografados com **AES-256-GCM** via `ConfigService` e `secretsCrypto`, protegendo credenciais em repouso e impedindo vazamentos em texto plano;
    - **Validação & Teste de Conectividade**: Botão de teste direto no card da fonte para verificar parâmetros e status operacional antes de salvar;
    - **Vinculação com o QA Hub**: O cabeçalho da Central de Qualidade identifica a fonte de teste ativa em tempo real com indicador visual pulsante e atalho direto para alternar ou cadastrar novas integrações.
  - **Integração Global ao Cockpit**:
    - **Busca Rápida (Ctrl+K)**: Novo comando *Central de Qualidade (QA Hub)* cadastrado no Quick Launcher;
    - **Busca nas Configurações**: Novos termos indexados (*zephyr, scale, squad, jira, test plans, homologacao, token*);
    - **Tour Guiado de Boas-Vindas**: Novo passo `nav-qa` no tour de navegação;
    - **Central de Ajuda**: Módulo 11 documentado no Guia dos Módulos, card na Visão Geral, atalho `Alt + Q` na tabela de atalhos e perguntas dedicadas no FAQ sobre o QA Hub e configuração de integrações.
- **Filtro por Famílias de Versão & Seleção em Lote no Catálogo da Rotina 801**:
  - **Agrupamento Automático por Release Line**: Dropdown dinâmico no cabeçalho do catálogo que extrai e agrupa automaticamente todas as funcionalidades pelas suas famílias de versão (ex: `Versão 1.39.x`, `Versão 1.38.x`, `Versão 0.39.x`).
  - **Seleção Rápida em 1 Clique**: Botão de conveniência `+ Selecionar N da vX.X.x` exibido junto ao filtro para marcar instantaneamente todos os serviços ou rotinas da release desejada para instalação combinada.
- **Assistente de Instalação Direta & Montagem de Ambientes**:
  - **Modal "+ Instalação Direta"**: Permite aos desenvolvedores especificar manualmente qualquer nome de feature (ex.: `winthor-atualizacao-dados`, `winthor-ferramenta-servidor`), o tipo do projeto (`SERVICO` ou `ROTINA`) e a versão desejada, mesmo que não conste na lista ativa retornada pela API do catálogo.
  - **Campo de Versão Alvo (Override) em Lote**: Permite definir uma versão global na barra de ações em lote para aplicar a todos os itens selecionados de uma só vez.
  - **Override Dinâmico no Drawer de Detalhes**: Ao inspecionar uma feature individual, o desenvolvedor pode alterar a versão e acompanhar em tempo real o recálculo das coordenadas Maven e dos comandos Karaf (`feature:repo-add` e `feature:install`).
- **Pré-registro Isolado de Repositórios (`repo_add_only`) no Karaf e MCP**:
  - Nova ação no instalador do Karaf, na interface visual (botão *Registrar Repositórios* na barra de lote e *Apenas Repositório* no drawer) e na tool MCP (`routine801_install_features` com `action: 'repo_add_only'`), permitindo cadastrar os repositórios Maven no Karaf previamente sem forçar a instalação imediata das features.
- **Expansão de Ferramentas MCP & Testes da Rotina 801**:
  - Parâmetros `action` (`install` | `repo_add_only`) e `targetVersionOverride` adicionados à ferramenta `routine801_install_features`.
  - Cobertura de testes unitários em `routine801Utils.test.ts` e `Routine801Service.test.ts` para inferência Maven, famílias de versão, override de versão e execução isolada de repositório.
- **Visualização Otimizada para Queries Grandes no DB Studio**:
  - **Divisor Vertical Redimensionável (Splitter)**: O editor SQL agora pode ter sua altura ajustada livremente clicando e arrastando o divisor com o mouse (de 140px até 800px), com o tamanho preferido persistido automaticamente no navegador.
  - **Modo Maximizar / Foco (Tela Cheia do Editor)**: Botão *Maximizar / Restaurar* na barra superior do editor que expande o editor para ocupar 100% da altura da tela, permitindo navegar e editar queries SQL complexas de centenas de linhas sem espremer o conteúdo. Duplo clique no divisor também alterna o modo maximizado.
  - **Gutter com Números de Linha Sincronizado**: Coluna de números de linha à esquerda da área de código com alinhamento preciso, rolagem perfeitamente sincronizada com o texto e destaque visual da linha atual onde o cursor está posicionado.
  - **Barra de Métricas e Status do Editor**: Indicador em tempo real exibindo a posição do cursor (`Ln X, Col Y`), total de linhas e contagem de caracteres da consulta.
  - **Formatação Inteligente de SQL (Beautify / Indent)**: Botão *Formatar SQL* na barra de status que adiciona quebras de linha e indentação organizada em cláusulas principais (`SELECT`, `FROM`, `WHERE`, `AND`, `OR`, `JOIN`, `GROUP BY`, `ORDER BY`), preservando rigorosamente strings literais e comentários.
  - **Quebra Automática de Linha (Word Wrap)**: Botão comutador *Wrap: ON / OFF* para alternar entre quebra automática de linha ou rolagem horizontal contínua.
  - **Ajuste de Tamanho da Fonte (Zoom)**: Botões *A-* e *A+* para ajustar o tamanho da fonte do editor (de 10px a 18px), salvo nas preferências locais.
  - **Recolhimento da Barra Lateral de Conexões e Tabelas**: Botão de toggle no topo da sidebar que permite recolher o painel lateral para uma barra compacta de 48px, liberando mais de 240px de largura horizontal para inspecionar queries largas com múltiplos joins e colunas.
- **Suporte Abrangente a Parâmetros e Variáveis de Consulta**:
  - **Múltiplos Formatos de Variáveis**: O sistema agora detecta, gerencia e interpola:
    - Bind Variables nativas (<code className="font-mono">:VAR</code>);
    - Variáveis de substituição do Oracle / SQL*Plus / WinThor (<code className="font-mono">&amp;VAR</code> e <code className="font-mono">&amp;&amp;VAR</code>);
    - Variáveis de script e sessão (<code className="font-mono">@VAR</code>);
    - Placeholders de templates dinâmicos (<code className="font-mono">${'{VAR}'}</code> e <code className="font-mono">#{'{VAR}'}</code>).
  - **Eliminação de Erros de Sintaxe no Oracle (`ORA-00911: invalid character`)**: Consultas contendo variáveis de substituição (`&VAR`, `@VAR`, `${VAR}`) agora são interpoladas com segurança e convertidas em literais formatados antes do envio ao driver do Oracle, dispensando intervenções manuais.
  - **Painel e Modal Enriquecido de Parâmetros**:
    - Botão *Parâmetros* sempre acessível no cabeçalho do editor com badge dinâmico indicando o número de variáveis identificadas;
    - Badges visuais identificando a origem do prefixo da variável (`: Bind`, `& SQL*Plus`, `@ Script`, `${} Template`);
    - Suporte ao tipo **Lista IN** (`list`) para cláusulas como `WHERE CODCLI IN (:CLIENTES)`, formatando itens múltiplos separados por vírgula sem quebrar aspas;
    - Opção para adicionar novas variáveis manualmente pelo modal (+ Adicionar Variável Manual);
    - Opção de limpar valores em 1 clique e botão *Substituir no SQL (Inline)* para visualizar a query resolvida no editor antes de executar.
- **Suíte de Testes para Formatação e Variáveis Expandida**:
  - Criação de `sqlFormatUtils.test.ts` cobrindo formatação de SQL, preservação de literais/comentários e cálculo de métricas.
  - Expansão de `sqlBinds.test.ts` e `DatabaseService.test.ts` cobrindo extração e interpolação de `:VAR`, `&VAR`, `&&VAR`, `@VAR`, `${VAR}` e listas `IN`.

### Corrigido
- **Resolução da Falha "No matching features" na Instalação via Karaf CLI**:
  - O Dev Manager agora infere automaticamente a URL canônica padrão do WinThor no repositório Maven (`mvn:br.com.pcsist.winthor.<servico|rotina>/<nome>-features/<versao>/xml/features`) caso a API da Rotina 801 não retorne um repositório explícito.
  - O comando `feature:repo-add` passa a ser executado preventivamente antes do `feature:install`, garantindo que o catálogo de features seja indexado na JVM do Apache Karaf e impedindo o erro `Error executing command: No matching features`.
  - Detecção aprimorada de falhas no stdout do `client.bat`, alertando o desenvolvedor caso o Karaf rejeite o comando mesmo quando o script bat finalizar com código 0.

## [1.23.0] - 2026-09-30
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- **Componentização & Decomposição Modular do Frontend**:
  - **Refatoração dos 4 Maiores Módulos Monolíticos**: Redução de mais de 82% do volume de código acumulado nos arquivos raiz das páginas e modais centrais (de 15.764 para 2.813 linhas totais), particionando e extraindo 44 novos componentes atômicos, focados e reutilizáveis:
    - **Configurações (`SettingsPage.tsx`)**: De 3.428 para 1.183 linhas (-65%), desacoplando as 9 abas de configuração (`DirsTab`, `KarafTab`, `AzureTab`, `ServicesTab`, `PortsTab`, `AutomationTab`, `LogsTab`, `BackupTab`, `AiTab`), a barra de pesquisa rápida (`SettingsSearchBar`) e o checklist de setup inicial (`SetupChecklistCard`).
    - **Contêineres Docker (`ContainersPage.tsx`)**: De 5.020 para 770 linhas (-85%), particionando 16 submódulos dedicados em `src/renderer/src/components/containers/` (cabeçalho, barra de topologia de rede, painel Docker Compose, cards de contêiner e 12 modais operacionais carregados sob demanda).
    - **Gerenciador de Bundles OSGi (`KarafBundleManagerModal.tsx`)**: De 3.984 para 598 linhas (-85%), particionando a tabela, barra de escopos, cabeçalho e modais de histórico, snapshots, diagnóstico e features em `src/renderer/src/components/karaf/`.
    - **Central de Ajuda (`HelpPage.tsx`)**: De 3.332 para 262 linhas (-92%), particionando o catálogo de dados estáticos (`helpData.tsx`), catálogo de perguntas frequentes, lista de atalhos globais, visão geral e aba sobre o sistema em `src/renderer/src/components/help/`.
  - **Performance de Renderização & Hot Reload**: O carregamento de páginas e a renderização do React tornaram-se consideravelmente mais ágeis e eficientes através do isolamento de estado local por componente e renderização condicional de modais pesados apenas quando acionados.

### Adicionado
- **Suíte de Testes Automatizados para a Central de Ajuda (`helpData.test.ts`)**:
  - Testes unitários puros co-localizados cobrindo a integridade dos dados, categorias, FAQs pesquisáveis, atalhos de teclado e URLs de download oficiais.
- **Governança Arquitetural & Memória no `AGENTS.md`**:
  - Formalização de regras estritas de tipagem do TypeScript/React 18 (`RefObject<T>` nativo), resolução de profundidade relativa de imports (`../../../../../shared/types`) e preenchimento de literais de contratos de dados em novos componentes.

### Corrigido
- **Resolução de Tipos e Contratos no TypeScript**:
  - Corrigidos caminhos relativos de importação em componentes de 3º nível em `containers/` e `settings/tabs/`.
  - Alinhada a tipagem de referências `useRef` para elementos HTML (`<pre>` e `<input>`) no React 18, eliminando incompatibilidades na prop nativa `ref`.
  - Ajustados objetos literais em `validateSinglePath` para satisfazer o contrato completo exigido por `PathStatusInfo`.
- **Preservação e Resolução de Senhas do Banco de Dados e Apache Karaf**:
  - **Injeção de ConfigService no `DatabaseService` e `BackupService`**: Os serviços de banco de dados e backup agora resolvem automaticamente as senhas criptografadas salvas em `config.json` a partir do ID da conexão ou da tupla `(host, port, user, database)` quando a senha trafega sanitizada da UI (`password: ''`), solucionando o erro `ORA-01017: invalid username/password` e falhas de autenticação ao testar conexões, listar tabelas, executar queries, rodar Explain Plan e executar backups lógicos.
  - **Indicadores de Senha Salva (`hasKarafPass` e `hasPassword`)**: Introduzidas flags booleanas retornadas na sanitização de segredos para indicar à interface se a credencial já está configurada e criptografada no sistema.
  - **Checklist de Configuração Inicial**: Corrigido o cálculo de `karaf-creds` em `computeSetupChecklistStatus` para reconhecer `hasKarafPass`, marcando a etapa como concluída quando a senha do Karaf estiver salva.
  - **Experiência Visual nos Modais (`ConnectionModal` e `KarafTab`)**: Exibição de badge informativo (`Senha salva e protegida. Deixe em branco para mantê-la ou digite para alterá-la`), placeholder especial e botão de alternância (Exibir/Ocultar com ícones Eye/EyeOff) para inspecionar a digitação de senhas.

## [1.22.0] - 2026-09-29
### Adicionado
- **Visualizador de Diff de Arquivos & Ação "Abrir na IDE" (Hub Git & Azure DevOps)**:
  - **Inspeção de Alterações Pendentes (Uncommitted Changes)**: Novo painel no repositório selecionado listando arquivos alterados com badges semânticos de status (`M` Modificado, `A` Adicionado, `D` Deletado, `?` Não rastreado, `R` Renomeado).
  - **Visualizador de Diff Integrado (`DiffModal`)**: Modal visual completo com realce de sintaxe colorido (linhas verdes para inserções, vermelhas para remoções, blocos de cabeçalho `@@` e limites de diff extenso) permitindo inspecionar o diff de um arquivo específico ou de todo o repositório em relação a `HEAD`.
  - **Ação Rápida "Abrir na IDE"**: Atalho em 1 clique presente no painel de alterações, na barra lateral do modal de diff e no cabeçalho para abrir instantaneamente o arquivo selecionado no IntelliJ IDEA ou no editor padrão configurado no sistema.
  - **Inspeção Prévia no Commit**: Lista de arquivos na janela de commit rápido tornou-se clicável, abrindo o diff do arquivo para conferência antes do envio (`git commit && git push`).
- **Criação Integrada de Branch por Tarefa (Azure DevOps & Jira)**:
  - **Modal Inteligente de Branch por Tarefa (`TaskBranchModal`)**: Criação e checkout de branches padronizadas vinculadas a itens de trabalho diretamente pelo Dev Manager.
  - **Importação por URL ou Texto com Smart Parsing**: Identificação e extração automática de IDs de tarefas e títulos a partir de URLs do Azure DevOps (`.../workitems/edit/10482`), URLs do Jira (`.../browse/SRE-1234`) ou texto livre (`SRE-1234 Ajustes no faturamento`).
  - **Busca Integrada de Tarefas via API / WIQL**: Consulta direta a tarefas no Jira (JQL) e Azure DevOps (Work Items / WIQL) usando o token configurado, com preenchimento automático de tipo (`feature/`, `bugfix/`, `hotfix/`).
  - **Gerador de Slug e Validação Git Pura**: Conversão automática do título da tarefa em slug normalizado (sem acentos nem caracteres ilegais) e validação estrita das regras de nomenclatura de branches Git (`validateBranchName`).
  - **Seleção de Branch Base**: Suporte para definir a branch base de origem (`baseBranch`, ex: `develop` ou `main`) tanto na criação local quanto no checkout.
- **Segurança & Criptografia de Credenciais**:
  - **Criptografia AES-256-GCM para Token do Azure DevOps (`azureDevOpsToken`)**: Novo campo de token pessoal (PAT) integrado ao `ConfigService`, criptografado em repouso em `.secrets.key` e sanitizado contra vazamentos em respostas REST e IPC.
- **Exposição Unificada nos Três Transportes (IPC, REST & MCP)**:
  - **IPC Electron & Preload**: Novos canais `git:open-file-in-ide`, `git:create-task-branch`, `git:fetch-tasks` e suporte a `baseBranch` em `git:checkout-branch`.
  - **Servidor Express REST**: Endpoints `POST /api/git/create-task-branch`, `POST /api/git/open-file-in-ide`, `GET /api/git/tasks` e `POST /api/git/checkout`.
  - **Servidor MCP (Model Context Protocol)**: Novas ferramentas `git_create_task_branch` e `git_list_tasks` (totalizando **145 ferramentas** no catálogo oficial) e parâmetro `baseBranch` em `git_checkout_branch`.
- **Central de Ajuda & Documentação**:
  - Atualização do card de Git & Azure DevOps no Guia dos Módulos, novo tópico dedicado no FAQ sobre visualização de diff e criação de branches por tarefa, e atualização de `docs/MCP_TOOLS.md` com prompts e documentação de 145 tools.

## [1.21.0] - 2026-09-29
### Adicionado
- **Statement Tracer: Captura de Parâmetros (Binds) e Interpolação SQL Executável**:
  - **Captura Nativa de Variáveis Bind (`v$sql_bind_capture`)**: Inspeção automática e sob demanda dos parâmetros passados nas execuções de queries no banco Oracle, trazendo posição (`:1`, `:NOME`, `?`), tipo de dado (VARCHAR2, NUMBER, DATE, TIMESTAMP), nome e valor capturado real sem depender de logs nem de ferramentas externas como *Statement Tracer for Oracle* (`OraTracer.exe`).
  - **Eliminação de `log:set trace root` no Apache Karaf**: Permite que desenvolvedores depurem rotinas Delphi do WinThor e serviços Java/OSGi inspecionando queries parametrizadas diretamente no cursor cache do Oracle, evitando ligar o modo `TRACE` que satura arquivos de log (`karaf.log`), esgota I/O de disco e degrada a performance da JVM.
  - **Motor Puro de Interpolação de SQL (`oracleSqlInterpolator`)**: Mecanismo inteligente e isolado para substituição dos marcadores de bind pelos literais correspondentes formatados (strings com escape de aspas simples, números, datas com `TO_DATE` / `TO_TIMESTAMP` e `NULL`), preservando literais de texto existentes, blocos de comentários (`--` e `/* */`) e operadores de atribuição/cast (`:=`, `::`).
  - **Inspetor Dedicado no DB Studio (`StatementInspector`)**:
    - **Visualização Integrada e Gaveta de Detalhes**: Painel integrado ao Statement Tracer com contadores visuais de parâmetros e cursor child na tabela.
    - **Tabela de Parâmetros**: Visualização clara de cada variável bind com badges coloridos de tipo de dado.
    - **SQL Executável em 1 Clique**: Exibição da instrução final pronta para rodar com botões *"Copiar SQL"* e *"Usar no Editor"* (que transfere a query já interpolada direto para a aba de execução SQL do Database Studio).
- **Exposição Unificada nos Três Transportes (IPC, REST & MCP)**:
  - **IPC Electron & Preload**: Novo canal `db:get-oracle-statement-binds` tipado no `electronAPI` (`apiBridge.getOracleStatementBinds`).
  - **Servidor Express REST**: Endpoint `POST /api/db/oracle-statement-binds` aceitando conexão, `sqlId` e instrução SQL bruta com fallback seguro.
  - **Servidor MCP (Model Context Protocol)**: Nova ferramenta `db_get_oracle_statement_binds` (totalizando **143 ferramentas** no catálogo oficial) permitindo a agentes de IA inspecionar os parâmetros passados em qualquer query Oracle recente.
- **Central de Ajuda & Documentação**:
  - Atualização do card de Banco de Dados no Guia dos Módulos, novo tópico dedicado no FAQ explicando como inspecionar binds e evitar `log:set trace root`, e atualização do catálogo `docs/MCP_TOOLS.md` com prompts de exemplo.

## [1.20.0] - 2026-09-29
### Adicionado
- **Visualização em Gráfico Waterfall e Régua de Tempo Semântica (APM & Observabilidade)**:
  - **Régua de Tempo Visual Multi-Camada (Time Budget)**: Decomposição analítica e gráfica do tempo total de execução de cada trace dividindo proporcionalmente entre **🌐 Requisição HTTP** (I/O de rede e filtros de despacho), **☕ Processamento Java** (regras de negócio e serviços OSGi no Apache Karaf) e **🗄️ Queries JDBC** (consultas e comandos SQL no banco Oracle/PostgreSQL).
  - **Filtros e Chips Interativos por Camada**: Botões na régua de tempo para inspecionar e isolar instantaneamente spans de HTTP, Java ou JDBC, com opacidade dinâmica nos nós secundários preservando a árvore hierárquica.
  - **Modo Tela Cheia no Traces Explorer**: Botão de alternância entre painel lateral deslizante (*Split Drawer*) e modal expandido de alta resolução para inspeção aprofundada de traces complexos com muitos spans aninhados.
  - **Identificação Visual de Gargalos**: Destaque automático no Time Budget para detecção imediata do componente causador de maior latência (Gargalo no Banco vs Gargalo em Java vs Rede/HTTP) com atalho direto para a aba de Queries SQL.
  - **Destaque e Tags de Chamadas Lentas no Waterfall**: Spans e consultas demoradas (&gt;= 300ms) recebem automaticamente o badge `⚡ Lenta` com coloração semântica diferenciada na barra de duração.
- **Detecção Automática de Consultas e Endpoints Lentos (OTLP)**:
  - **Menu e Painel Rápido "Top Lentos"**: Popover dedicado na barra de ferramentas do Traces Explorer consolidando contadores de traces lentos (&gt;400ms), traces críticos (&gt;1s) e traces com queries de banco, com atalhos em 1 clique para filtrar os endpoints e queries mais demorados capturados pelo receptor OTLP.
  - **Novos Presets de Filtro Rápido**: Adicionados os presets `🐢 Lentos`, `🗄️ Queries Lentas` e `🌐 Endpoints Lentos` na barra de ferramentas.
  - **Alternador de Ordenação Rápida**: Botão para alternar entre ordenação por horário mais recente (`Mais Recentes`) e ordenação por latência decrescente (`Mais Lentos`).
  - **Ranking de Latência no Dashboard**: No Dashboard de APM, adicionada alternância entre *Mais Solicitados (Volume)* e *Mais Lentos (p95)* na lista de endpoints, além de botão *Filtrar* direto nos cards de queries mais lentas.
- **Exposição Unificada nos Três Transportes**:
  - Filtros `sortBy` ('time' | 'duration') e `slowOnly` suportados no serviço de APM (`ApmService`), nos canais IPC, nos endpoints REST (`GET /api/apm/traces`) e na ferramenta MCP `apm_get_traces`.

## [1.19.0] - 2026-09-29
### Adicionado
- **Monitor de Memória Heap e Non-Heap da JVM (JMX / Karaf)**:
  - **Telemetria em Tempo Real com Curva Visual**: Novo modal interativo (`KarafJvmMemoryModal`) com gráfico SVG contínuo mostrando a evolução temporal do consumo de memória Heap e Non-Heap (Metaspace/CodeCache), com contagem de threads ativas, classes carregadas e tempo de atividade (Uptime) da JVM.
  - **Detecção e Alertas de OutOfMemoryError (OOM)**: Alertas visuais multinível (`NORMAL`, `WARNING` a partir de 70% e `CRITICAL` a partir de 85% com flag `isNearOom`), avisando com antecedência riscos de esgotamento de memória no Apache Karaf.
  - **Disparo de Garbage Collection (GC) em 1 Clique**: Ação direta na interface para forçar a execução imediata do GC na JVM via JMX (`java.lang:type=Memory`) ou comando nativo do Karaf, com feedback visual em tempo real.
- **Log Analyzer & Destaque de Exceções Críticas WinThor**:
  - **Parser Contínuo de Exceções**: Mecanismo de análise e destaque visual em tempo real de falhas críticas do ecossistema WinThor e OSGi, cobrindo `ORA-XXXXX` (catálogo integrado de 11+ códigos de erro Oracle com explicações em português), `NullPointerException`, `BundleException` / falhas de resolução OSGi, `OutOfMemoryError`, `ClassNotFoundException` e falhas de conexão de rede.
  - **Badges Clicáveis e Gaveta de Diagnósticos (`LogExceptionAnalyzerDrawer`)**: Exibição de pílulas com códigos de erro diretamente nas linhas do console de log com navegação em 1 clique para a linha afetada, filtros por categoria de falha e sugestões imediatas de comandos de diagnóstico com botão de cópia rápida.
- **Gerenciador de Features Maven e Repositórios Karaf**:
  - **Aba Interativa de Features e Repositórios (`KarafFeaturesManagerModal`)**: Interface dedicada com duas abas operacionais acessível a partir da página de Deploy:
    - **Features Karaf**: Lista completa de features OSGi com filtros rápidos (Todas, Apenas Instaladas, Apenas WinThor), busca instantânea por nome ou repositório e instalação/desinstalação em 1 clique.
    - **Repositórios Maven**: Visualização de todos os repositórios registrados (`feature:repo-list`), identificação visual de repositórios WinThor, atualização em 1 clique (`feature:repo-refresh`), remoção segura e formulário com template para adicionar novas URLs Maven (`mvn:groupId/artifactId/version/xml/features`).
- **Exposição Unificada nos Três Transportes (IPC, REST & MCP)**:
  - **IPC Electron & Preload**: Novos canais `karaf:get-jvm-memory`, `karaf:trigger-gc`, `karaf:list-feature-repos`, `karaf:add-feature-repo`, `karaf:remove-feature-repo`, `karaf:refresh-feature-repo`, `karaf:list-all-features` e `karaf:analyze-log`.
  - **Servidor Express REST**: Endpoints `/api/karaf/jvm-memory`, `/api/karaf/gc`, `/api/karaf/feature-repos*`, `/api/karaf/features*` e `/api/karaf/analyze-log`.
  - **Servidor MCP (Model Context Protocol)**: 8 novas ferramentas registradas para agentes de IA (totalizando **142 ferramentas**): `karaf_get_jvm_memory`, `karaf_trigger_gc`, `karaf_list_feature_repos`, `karaf_add_feature_repo`, `karaf_remove_feature_repo`, `karaf_refresh_feature_repo`, `karaf_list_all_features` e `karaf_analyze_log`.
- **Central de Ajuda & Documentação**:
  - Documentação completa no Guia dos Módulos (Perfis de Deploy e Logs), novos tópicos no FAQ cobrindo telemetria JVM, alertas de OOM e resolução de erros ORA, e catálogo de ferramentas em `docs/MCP_TOOLS.md` atualizado para 142 tools.

## [1.18.0] - 2026-09-29
### Adicionado
- **Gerenciador de Rollback de Rotinas (.bak) com Reversibilidade Segura**:
  - **Histórico Completo de Versões**: Nova aba dedicada *"Histórico & Rollback"* e botão direto de rollback (<RotateCcw />) em cada card de rotina, listando todos os backups `.bak` existentes no disco com carimbo de data/hora legível, tamanho formatado e versão do executável.
  - **Restauração em 1 Clique com Proteção Preventiva**: Botão de restauração rápida que substitui o executável ativo pela versão de backup escolhida, gerando automaticamente uma cópia de segurança prévia (`_pre_rollback.bak`) antes de sobrescrever o arquivo ativo, impedindo regressões acidentais.
  - **Exclusão de Backups Obsoletos**: Possibilidade de remover arquivos `.bak` antigos diretamente pela interface gráfica, liberando espaço em disco.
- **Leitura de Versão do Executável (PE Header / FileVersion)**:
  - **Parser PE Nativo de Baixo Custo de I/O**: Implementado leitor de cabeçalho Portable Executable (PE Header / `.rsrc`) em TypeScript puro (`peVersionUtils.ts`), capaz de localizar e parsear a estrutura binária `VS_FIXEDFILEINFO` e blocos `StringFileInfo` UTF-16LE via seek direto no descritor de arquivo sem ler binários inteiros de 50MB-100MB em memória.
  - **Exibição Visual de Versão nos Cards**: Cada rotina no catálogo agora exibe automaticamente um badge verde com a sua `FileVersion` real gravada no binário (ex.: `v30.0.12`), com tooltip detalhando `ProductVersion`, permitindo conferir a versão homologada em disco e compará-la com a Central de Controle (CCW).
- **Download em Lote de Rotinas (Batch Download)**:
  - **Atualização Massiva em 1 Clique**: Nova aba e atalho no cabeçalho *"Atualização em Lote"* para atualizar simultaneamente todas as rotinas marcadas como Favoritas, todas as rotinas de um módulo funcional específico (ex.: `MOD-001`) ou uma lista livre de códigos.
  - **Monitoramento em Tempo Real**: Barra de progresso visual percentual e lista interativa exibindo o status individual de cada rotina (Pendente, Baixando com animação, Concluída ou Falha).
  - **Relatório Consolidado**: Resumo ao final com contagem de sucessos, falhas e duração total da operação.
- **Exposição Completa nos Três Transportes (IPC, REST & MCP)**:
  - **IPC Electron & Preload**: Handlers `routines:list-backups`, `routines:restore-backup`, `routines:delete-backup`, `routines:get-version` e `routines:batch-download`, com tipagem estrita no `electronAPI` e suporte a streaming de progresso.
  - **Servidor Express REST**: Endpoints `GET /api/routines/backups`, `POST /api/routines/restore-backup`, `DELETE /api/routines/backup`, `GET /api/routines/version-info` e `POST /api/routines/batch-download`.
  - **Servidor MCP (Model Context Protocol)**: 5 novas ferramentas expostas a agentes de IA (totalizando **134 tools**):
    - `routines_list_backups`: Lista backups de uma rotina com data, tamanho e versão extraída.
    - `routines_restore_backup`: Restaura um `.bak` criando preventivamente `_pre_rollback.bak`.
    - `routines_delete_backup`: Remove um arquivo `.bak` do disco.
    - `routines_get_executable_version`: Inspeciona o cabeçalho PE de qualquer `.EXE` no disco.
    - `routines_batch_download`: Orquestra downloads em lote com retorno consolidado via helper `collect()`.
- **Central de Ajuda & Documentação**:
  - Novo item de FAQ cobrindo rollback, leitura de versão PE e atualização em lote.
  - Atualização do Guia de Módulos (Catálogo de Rotinas) e da contagem oficial no catálogo `docs/MCP_TOOLS.md` (134 ferramentas).

## [1.17.0] - 2026-09-29
### Adicionado
- **Integração com a Central de Controle WinThor (CCW) & Atualização Automatizada de Rotinas**:
  - **Download Direto da Nuvem para o Ambiente Local**: Integração direta com a Central de Controle de Rotinas da PC Sistemas / TOTVS (`https://centraldecontrole.pcinformatica.com.br`). Permite baixar rotinas oficiais pelo seu código numérico (ex.: `132`, `316`, `530`) ou nome do executável e versão WinThor (padrão `30`).
  - **Extração e Descompactação Automática de ZIPs**: Tratamento transparente tanto para downloads que entregam executáveis binários `.EXE` diretos quanto para pacotes compactados `.ZIP`, utilizando parser puro em TypeScript (`zlib.inflateRawSync`) compatível com ambientes corporativos restritos.
  - **Backup Preventivo Automático (`.bak`)**: Antes de substituir qualquer executável existente na pasta do módulo em `C:\Winthor\Prod` (ex.: `MOD-001\PCSIS101.EXE`), o Dev Manager gera automaticamente uma cópia de segurança renomeada com carimbo de data e hora (ex.: `PCSIS101.EXE.20260929_120000.bak`), prevenindo regressões acidentais.
  - **Instalador de Arquivos Locais**: Aba para selecionar executáveis (`.exe`) ou pacotes compactados (`.zip`) baixados manualmente no disco e instalá-los diretamente no diretório do módulo WinThor com criação preventiva de backup.
  - **Árvore de Rotinas CCW**: Navegação completa pela árvore oficial de módulos e rotinas disponibilizada pela PC Sistemas (com suporte a cookie de autenticação `suukie` em repouso seguro com AES-256-GCM).
  - **Modal Interativo na Interface (`CcwRoutineModal`)**:
    - Botão destacado no cabeçalho da página de Rotinas: *"Atualizar Rotina (CCW)"*.
    - Botão de atualização rápida no cartão de cada rotina do catálogo, preenchendo automaticamente o código e versão.
    - Recarregamento automático do catálogo local após cada download ou instalação.
  - **Configurações Centralizadas**:
    - Novos campos nas Configurações (Aba Geral / Diretórios): URL Base da CCW, Versão WinThor padrão e Cookie de Sessão opcional.
  - **Exposição Multi-Transporte (REST & MCP)**:
    - Rotas Express REST: `POST /api/routines/download-ccw`, `POST /api/routines/install-local`, `GET /api/routines/ccw-catalog`, `GET /api/routines/ccw-download-url`.
    - 4 novas ferramentas no Servidor MCP (totalizando 129 tools): `routines_download_ccw_routine`, `routines_install_local_file`, `routines_get_ccw_catalog` e `routines_get_ccw_download_link`.
- **Central de Ajuda & Documentação**:
  - Novo item de FAQ sobre download e atualização de rotinas da CCW com backup preventivo.
  - Atualização do Guia de Módulos (Catálogo de Rotinas) e visão geral do ecossistema.
  - Atualização do catálogo oficial de ferramentas em `docs/MCP_TOOLS.md` para 129 ferramentas com exemplos práticos.

## [1.16.0] - 2026-09-28
### Adicionado
- **Diagnóstico Inteligente de Dependências OSGi & Ações Rápidas em 1 Clique**:
  - **Parser Causal de Exceções de Resolução (`karafResolutionParser`)**: Extração profunda de erros `ResolutionException`, `Unable to resolve root` e `missing requirement` emitidos pelo Apache Karaf e Pax URL. O parser percorre a cadeia causal (`caused by:`), identifica o bundle impactado, o tipo de requisito (`osgi.wiring.package`, `osgi.identity`, `bundle`, etc.), o nome do pacote ou classe ausente e analisa filtros LDAP (ex.: `(&(osgi.wiring.package=...)(version>=1.39.0)(!(version>=2.0.0)))`) para extrair restrições de versão mínima, máxima ou intervalos.
  - **Correlação Automática com o `pom.xml`**: O Dev Manager inspeciona o `pom.xml` do projeto em compilação/deploy, correlaciona o pacote ausente com a lista de `<dependency>` do Maven (ignorando blocos comentados) e aponta com exatidão o `groupId`, `artifactId` e a versão esperada.
  - **Card Interativo de Ação Rápida no Console de Deploy**: Ao ocorrer falha de dependência, a interface de Deploy exibe um card destacado acima do terminal detalhando o pacote ausente, faixa de versão e opções imediatas com 1 clique:
    - **Executar Perfil de Deploy da Dependência**: Se houver um perfil ou projeto cadastrado correspondente (ex.: perfil `matcon`), permite executá-lo diretamente para compilar e instalar a versão local necessária no Karaf.
    - **Instalar Release do Nexus**: Dispara os comandos oficiais do Karaf (`feature:repo-add` e `feature:install`) para obter a release remota do repositório Maven.
    - **Verificar Bundles no Karaf**: Executa `bundle:diag` ou comando de diagnóstico de fiação para investigar bundles com falha de ativação.
  - **Diagnóstico no Console de Logs**: Banner formatado com o resumo da falha, módulo POM mapeado e comandos sugeridos injetado no stream de logs (`deploy:log-chunk`).
- **Central de Ajuda**:
  - Novo item de FAQ e atualização do Guia de Módulos cobrindo diagnósticos de resolução OSGi, pacotes ausentes e opções de recuperação em 1 clique.

### Corrigido
- **Timeouts Silenciosos em Resolução de Dependências Maven/Karaf**:
  - Prevenção de timeouts indeterminados causados por dependências ausentes tentando conexões remotas; agora a causa raiz é diagnosticada e apresentada com clareza ao desenvolvedor.

## [1.15.4] - 2026-09-25
### Corrigido
- **Catálogo de Rotinas & Execução de Processos (Eliminação do erro `spawn EFTYPE`)**:
  - **Lançamento Seguro de Processos (`launchProcessSafely`)**: No Windows, disparar executáveis via `child_process.spawn()` sem shell invoca `CreateProcessW` diretamente. Quando o executável requer elevação de privilégios UAC (Administrador), está sob lock de antivírus ou é um script/atalho, o sistema operacional retorna `ERROR_BAD_EXE_FORMAT` (193), traduzido pelo libuv como `spawn EFTYPE`. Criado o utilitário central `launchProcessSafely` em `src/main/utils/routineLaunchUtils.ts`, que no Windows delega a execução ao Shell (`cmd.exe /c start "<título>" /d "<diretório>" "<executável>" [args...]`), preservando o diretório de trabalho (`cwd`) essencial para o carregamento de DLLs e arquivos INI das rotinas Delphi compiladas e tratando elevações UAC transparentemente.
  - **Eliminação de Falso Fallback Concorrente no WinThor Start**: Quando o WinThor Start demorava mais de 3.000ms na inicialização a frio, o `launchViaWinthorStart` tratava a demora prematuramente como `winthorStartOffline: true` e imediatamente tentava fazer fallback para execução direta via `spawn()`. Essa concorrência instantânea com o WinThor Start ativo causava contenção de arquivos e disparava o erro `spawn EFTYPE`, enquanto o WinThor Start completava a abertura em segundo plano (fazendo a rotina abrir apenas no segundo clique). O tempo limite de requisição ao WinThor Start foi ampliado de 3s para 8s, e expirações (`WINTHOR_START_TIMEOUT`) ou erros da API do serviço (`WINTHOR_START_ERROR`) não mais disparam o fallback concorrente às cegas.
  - **Reconhecimento Estendido de Prefixos de Rotinas**: O extrator de códigos de rotinas (`extractRoutineCode`) agora reconhece prefixos de nomenclatura oficiais do ecossistema WinThor como `PC` (ex.: `PC1406.EXE`), `PCINF` (ex.: `PCINF000.EXE`), `PCROT` e `ROTINA`, além de `PCSIS` e `ROT`.
  - **Correção no Ciclo de Renovação de Token WTA**: Ao renovar o token expirado com sucesso após um retorno HTTP 401, o sinalizador `isAuthRejected` agora é resetado apropriadamente, assegurando que tentativas seguintes com o novo token não sejam bloqueadas.
  - **Resiliência em Aplicativos Externos e IDE**: O `WindowsService` (`launchIntelliJ` e `launchExternalApp`) também foi migrado para o `launchProcessSafely`, garantindo inicialização imune a falhas de `EFTYPE` ao disparar editores ou ferramentas terceiras.

### Adicionado
- **Ação de Contingência com 1 Clique na Interface de Rotinas**:
  - Quando o WinThor Start apresentar indisponibilidade, timeout de resposta ou recusa de credencial, o banner de alerta no Catálogo de Rotinas exibe imediatamente o botão interativo **"Tentar abrir direto (sem autenticação)"**, permitindo ao desenvolvedor abrir a rotina localmente de forma isolada sem precisar esperar ou desligar a integração nas configurações.
- **Central de Ajuda**:
  - Nova pergunta detalhada no FAQ da Central de Ajuda sobre a resolução do erro `spawn EFTYPE`, o papel do diretório de trabalho (`cwd`), a prevenção de concorrência com o WinThor Start e o funcionamento do inicializador seguro.

## [1.15.3] - 2026-09-25
### Corrigido
- **Catálogo Oficial WinThor / Rotina 801 & Karaf CLI (Timeouts e Isolamento de JVM)**:
  - **Eliminação de Timeout Prematuro (30s) em Comandos Pesados**: O `executeKarafCommand` possuía um tempo limite fixo e curto de 30.000ms (30s), insuficiente para comandos pesados como `feature:install`, `feature:repo-add` e `bundle:install` que realizam download de artefatos Maven remotos (Nexus/Artifactory) e resolução de pacotes OSGi. Comandos pesados agora contam automaticamente com até 300.000ms (5 minutos) de tolerância (e 180s para adição de repositórios), além de permitir especificação dinâmica de tempo limite por chamada.
  - **Isolamento do Agente OpenTelemetry no `client.bat`**: Corrigida injeção indevida do `opentelemetry-javaagent.jar` via `JAVA_TOOL_OPTIONS` nas ferramentas CLI (`client.bat`). O agente de APM destina-se exclusivamente ao container Karaf (`winthor.bat` / `karaf.bat debug`). Ao ser carregado no `client.bat`, ele introduzia sobrecarga de inicialização na JVM, hooks de rede e emitia logs informativos no `stderr` (`[otel.javaagent ...] INFO io.opentelemetry...`), que eram erroneamente capturados como avisos e falhas na interface.
  - **Sanitização de Ruídos de Stderr**: Criação da função `filterBenignStderr` no `KarafService` para descartar linhas de ruído benignas da JVM e do Karaf (`Picked up JAVA_TOOL_OPTIONS`, `client.bat: Ignoring predefined value for KARAF_HOME`, logs informativos do Otel), assegurando que apenas erros e exceções legítimas do container OSGi sejam reportados.
  - **Fechamento Automático de Stdin em Processos Batch**: O utilitário `runCapturedProcess` agora encerra imediatamente o stream de `stdin` (`proc.stdin?.end()`) para processos não interativos, prevenindo que ferramentas CLI ou shells fiquem bloqueados indefinidamente aguardando entrada do teclado.
  - **Aumento de Timeout na API da Ferramenta Servidor**: O timeout da requisição HTTP no modo API da Rotina 801 (`/winthor/ferramenta/servidor/v1/sistema/instala-com-dependencias`) foi ampliado de 60s para 180s (3 minutos) para acomodar instalações volumosas no servidor.
- **Tipagem Preload e Integridade do Build**:
  - Declarada a assinatura de `isKarafRunning: (sshPort?: number) => Promise<boolean>` na interface `ElectronAPI` (`electronAPI.d.ts`), eliminando inconsistências de tipagem TypeScript no `apiBridge.ts` e na página de Deploy.
- **Validação de Executável Karaf (`client.bat`)**:
  - Em `executeKarafCommand`, a validação de existência do executável do cliente Karaf no disco agora é executada antes do teste de conectividade da porta SSH, emitindo diagnóstico imediato e preciso caso o caminho esteja incorreto ou o arquivo não exista.
- **Detecção de Conexões Recusadas e Rede**:
  - Refatorado o utilitário `isConnectionRefusedError` em `routineLaunchUtils.ts` para inspecionar apenas propriedades reais do erro (`message`, `code`, `name` e `cause`), removendo a leitura direta de `err.stack` e evitando falsos-positivos com identificadores internos de runners de teste (`runWithTimeout`).
- **Testes Unitários & Central de Ajuda**:
  - Ajustados os mocks de `isKarafRunning` e `getKarafClientExecutable` nas suítes de testes (`Routine801Service.test.ts` e `KarafService.test.ts`).
  - Sincronizados todos os fallbacks de versão para `1.15.3` na Central de Ajuda (`HelpPage.tsx`) e no servidor MCP (`src/mcp/index.ts`).

### Adicionado
- **Seletor de Modo de Instalação na Rotina 801**:
  - Novo controle interativo no cabeçalho do Catálogo Oficial permitindo alternar com 1 clique entre o modo **Console Karaf** (execução via `client.bat` com telemetria em tempo real no console) e **API WTA** (disparo direto pelo endpoint REST da ferramenta servidor), proporcionando uma alternativa imediata e resiliente caso qualquer dos métodos encontre restrições locais.
- **Central de Ajuda**:
  - Seção do FAQ sobre a Rotina 801 atualizada com instruções sobre os modos de instalação, download de pacotes Maven pesados e timeouts estendidos.

## [1.15.2] - 2026-09-25
### Corrigido
- **Perfis de Deploy & Karaf CLI (Prevenção de Falsos Positivos)**:
  - **Detecção de Sessão Falha (`client.bat`)**: Corrigida falha crítica onde o `client.bat` no Windows retornava exit code `0` com a mensagem `"Failed to get the session."` quando o Karaf estava offline, fazendo com que o pipeline de deploy registrasse falsos sucessos (`"PERFIL EXECUTADO COM SUCESSO!"`). O parser de erros do `KarafService` agora reconhece adequadamente mensagens de falha de conexão SSH (`Failed to get the session`, `Connection refused`, `ConnectException`, `Session is closed`), sinalizando o erro real e emitindo dicas de diagnóstico para o desenvolvedor.
  - **Validação Prévia do Container OSGi**: Implementada checagem antecipada de disponibilidade do Apache Karaf (porta SSH 8101) em `DeployService.executeProfile`. Caso o perfil contenha etapas Karaf (`karaf-command`, `karaf-bundle`) e não inclua uma etapa de inicialização prévia, a execução é interrompida imediatamente antes do primeiro passo, evitando esperas de 60s+ em compilações Maven inúteis (`mvn clean install`).
  - **Proteção em `deploy` e `buildAndDeployMaven`**: Adicionada verificação prévia de status do Karaf também nos deploys diretos e nas instalações de features da Rotina 801 (`karaf_cli`).

### Adicionado
- **Serviço Central e Transportes (`isKarafRunning`)**:
  - Nova checagem `isKarafRunning` exposta no processo principal Electron (`karaf:is-running`), no preload (`window.electronAPI.isKarafRunning`), na API Web/Docker (`GET /api/karaf/status`) e no MCP (`karaf_is_running`), unificando o diagnóstico de conectividade SSH local.
- **Interface de Deploy**:
  - Banner contextual de alerta na tela de Deploy avisando quando o perfil ativo requer o Karaf mas o container OSGi se encontra offline, acompanhado de botão de ação rápida para iniciar o Karaf Embutido em modo debug diretamente da tela.
- **Documentação e Central de Ajuda**:
  - Nova pergunta no FAQ da Central de Ajuda detalhando o comportamento do `client.bat`, a importância da porta SSH e como resolver falhas de sessão.
  - Atualização do catálogo de ferramentas MCP (`docs/MCP_TOOLS.md`) para 125 ferramentas com a inclusão de `karaf_is_running`.

## [1.15.1] - 2026-09-24
### Corrigido
- **Rotina 801 (Catálogo Oficial do WinThor - Porta 8889)**:
  - **Resolução IPv4/IPv6 (Happy Eyeballs)**: Corrigida falha de comunicação falso-positiva onde a aplicação reportava que `http://localhost:8889` não estava respondendo (apesar da porta responder normalmente no navegador e cURL). No Windows com Node.js 18+, o `localhost` resolve primariamente para IPv6 (`::1`), enquanto a JVM do Apache Karaf/Jetty escuta apenas na pilha IPv4 (`127.0.0.1`). O utilitário central `httpRequest` agora adota o algoritmo Happy Eyeballs (RFC 8305) com `autoSelectFamily: true`, timeout de 250ms e fallback transparente e imediato para `127.0.0.1` em caso de recusa de conexão.
  - **Autenticação e Renovação Automática WTA**: Implementado envio dinâmico de credenciais de sessão (`suukie` cookie e header `Authorization: Bearer <token>`). Caso o catálogo responda com HTTP 401/403 (sessão expirada ou protegida), o serviço autentica automaticamente via `POST /winthor/autenticacao/v1/login` utilizando as credenciais salvas e repete a requisição de forma transparente.
  - **Diagnóstico Real de Erros na UI**: Substituído o banner fixo genérico de indisponibilidade pela exibição do motivo real retornado pela API (`reason`), prevenindo falsos diagnósticos de rede quando o servidor recusa autenticação ou o bundle não está instalado.
  - **Drawer de Conexão com Alternância Rápida**: Adicionados botões de atalho no modal para alternar instantaneamente a URL entre `http://localhost:8889` e `http://127.0.0.1:8889`.
  - **Sincronização de Inicialização**: Eliminada condição de corrida na montagem do modal, garantindo o carregamento prévio das configurações de autenticação antes da consulta ao catálogo.

### Adicionado
- **Central de Ajuda (FAQ)**: Incluído tópico de troubleshooting detalhado sobre a porta 8889 e a convivência entre pilhas IPv4/IPv6 no Karaf sob Windows, orientando como testar o endpoint e alternar para `127.0.0.1` caso a resolução de nomes local esteja instável.

## [1.16.0] - 2026-09-25
### Adicionado
- Pasta do release mais completa: o `npm run build:electron` passa a gerar também `LEIA-ME.txt` (instalação, links dos downloads opcionais e registro do MCP, com a versão preenchida), `instalar-extras.cmd` (instala o modelo do RAG e extrai o Oracle Instant Client colocados na pasta) e `mcp/`, um servidor MCP autossuficiente que roda com o próprio `Dev Manager.exe` instalado, sem Node.js nem código-fonte. Novos scripts `npm run build:mcp` e `npm run release:folder`.
- Central de Ajuda: FAQ "O que preciso baixar à parte?" com links do Oracle Instant Client, Visual C++ Redistributable, modelo do RAG e Ollama; o FAQ do MCP ganha o passo a passo para quem usa o app instalado.
- **APM & Traces**: nome do serviço reportado pelo Java Agent (`otel.service.name`) configurável pela UI (`settings.apmServiceName`, tela Como Conectar), com fallback genérico `karaf-app` no lugar do nome fixo `karaf-winthor`. O anexo automático do agente ao Karaf passa a ser opt-in via o toggle "Anexar o agente automaticamente" (`settings.apmInstrumentationEnabled`, desligado por padrão) — antes bastava o `opentelemetry-javaagent.jar` existir em `<karaf>/bin` para ser anexado sempre, poluindo o log do Karaf mesmo com ninguém olhando o APM.
- **Database Studio**: grade de resultados editável no estilo planilha quando o resultado vem de um `SELECT * FROM <tabela única>` (ex.: clique numa tabela na sidebar) — botão "Nova linha", duplo-clique para editar célula (com `[NULL]` para gravar nulo) e exclusão de linha pelo menu de contexto. `DatabaseService` ganha `insertRow`/`updateRow`/`deleteRow` (binds posicionais, validação de tabela/colunas como identificadores SQL, `UPDATE`/`DELETE` sem `WHERE` bloqueado por segurança), expostos nos três transportes sem duplicar lógica de negócio.
- Configurações: busca rápida entre as abas que realça o campo encontrado, toggle de exibir/ocultar nas credenciais WTA (senha e cookie de sessão, mesmo padrão já usado na senha do Karaf) e indicador de alterações não salvas (badge ao lado do botão Salvar + aviso ao tentar fechar a janela com edições pendentes).
- Banco de Dados: aviso de primeiro uso quando não há nenhuma conexão cadastrada, com atalho direto para criar uma ou abrir Configurações.
- Central de Ajuda: botão "Rever Tours das Telas" reativa os tours individuais de cada módulo (Banco, Rotinas, Deploy, Containers, Git...), que antes ficavam perdidos para sempre depois da escolha inicial de pular no modal de onboarding.
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- Configurações: botões "Restaurar Padrões" (serviços monitorados, processos conflitantes, portas e fontes de log) passam a pedir confirmação e usam estilo destrutivo, evitando perda acidental de listas configuradas manualmente.

## [1.15.0] - 2026-09-24
### Adicionado
- **Statement Tracer (Oracle)**: nova aba no DB Studio com captura contínua de atividade (`v$session`/`v$sql`) rodando em segundo plano no processo do app (não no componente React) — sobrevive a trocar de aba ou navegar para outra página do Dev Manager, então dá pra iniciar a captura, ir disparar uma ação em outro app conectado ao mesmo Oracle e voltar depois para ver a linha do tempo de qual sessão rodou qual SQL. Intervalo de consulta configurável (2s a 30s, piso de 2s) e parada automática de segurança após 30 minutos. Consultas pontuais também ficam expostas via MCP (`db_get_oracle_active_sessions`, `db_get_oracle_recent_statements`).
- Tools MCP de captura contínua do Statement Tracer: `db_start_oracle_capture`, `db_get_oracle_capture_state` (com `limit`, padrão 50), `db_stop_oracle_capture` e `db_clear_oracle_capture`. A IA liga a captura, o usuário executa a ação no app/rotina e a IA lê quais SQLs rodaram. A captura é própria do servidor MCP e independente da iniciada na tela do app.
- **APM & Traces (OpenTelemetry)**: receptor OTLP/HTTP embutido (JSON ou Protobuf, com gzip/deflate), dashboard (vazão, latências p50/p95/p99, taxa de erros, % do tempo em banco, endpoints e queries lentas) e Traces Explorer (waterfall, atributos, SQL, stacktrace e decomposição do tempo entre banco, chamadas externas e aplicação). O Karaf iniciado pelo Cockpit anexa o `opentelemetry-javaagent.jar` automaticamente quando ele está em `<karaf>/bin`.
- Porta do receptor configurável em **APM & Traces → Como Conectar**: a porta nova é aberta antes de fechar a atual, então uma porta ocupada (ex.: por um OTel Collector/SigNoz local) não derruba o receptor em uso; o anexo automático do agente segue a porta escolhida.
- Tools MCP `apm_*` (overview, traces, detalhes, serviços e status do receptor). Como o servidor MCP roda em outro processo, elas consultam o buffer do app por uma API local do receptor — somente loopback, sem CORS e protegida por um token publicado na pasta de dados do usuário.
- **Git & Azure DevOps**: contagem de alterações pendentes de todos os repositórios (em lote, com concorrência limitada, só ao abrir/sincronizar a tela), link "Ver no GitHub/GitLab/Azure", seletor de branch de destino do PR montado a partir das branches reais do origin, lista de branches com filtro incluindo branches locais ainda não publicadas e branches que só existem no origin (o checkout cria a local rastreando o origin), aviso de HEAD destacado e suporte a remotes SSH/SCP, ao formato legado `{org}.visualstudio.com`, a worktrees/submódulos e a `packed-refs`.
- Tools MCP de leitura de Git: `git_get_status`, `git_get_diff` (com limite de tamanho configurável) e `git_get_commit_history`; `git_list_projects` ganha `includeUncommittedCount`.
- Onboarding: atualização de versão passa a mostrar só um resumo do changelog (sem resetar Welcome/Tour), e o tour inicial leva direto para Configurações quando faltam caminhos essenciais (repositórios/IDE).
- Catálogo de tools MCP (`docs/MCP_TOOLS.md`) passa a documentar as tools `apm_*` e `routine801_*`, além de 27 tools que existiam mas não estavam listadas (`env_batch_*`, `env_check_admin`, `env_launch_server_debug`, 13 tools `karaf_*` de console embutido/bundles/histórico, `profile_kill_port`, `profile_stop_step`, `routines_*`, `settings_*`, `system_check_path` e `system_auto_detect_paths`), com uma seção nova de Catálogo de Rotinas (123 tools no total).
- Central de Ajuda cobre as funcionalidades das últimas versões: card de **APM & Traces** no Guia dos Módulos e na Visão Geral, Statement Tracer no card de Banco de Dados, branches remotas/upstream/worktrees e GitHub/GitLab no card de Git, WinThor Start no card de Rotinas, e FAQs sobre o Statement Tracer, conexão do Java Agent ao receptor APM, WinThor Start/WTA e criptografia de segredos.
- **Notas de Versão e Guia de Instalação na Release**: geração automática dos arquivos `RELEASE_NOTES.md` (Markdown) e `LEIA-ME.txt` (texto puro com quebras CRLF para o Bloco de Notas) na pasta `release/` ao empacotar os instaladores (`npm run build:electron`) ou sob demanda via `npm run release:notes`. Os arquivos acompanham os executáveis com instruções claras para quem for instalar, comparativo entre o instalador padrão e a versão portátil, instruções sobre o Windows SmartScreen, requisitos de sistema e resumo das alterações desta versão.
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- Nova identidade visual do ícone/logo (fundo índigo mais claro, fonte de luz e reflexo), aplicada ao `AppLogo`, `icon.svg`, `icon.png` e `favicon.ico`.
- Welcome do onboarding reduzido de 3 telas para 1 (saudação + escolha de tema + começar).
- Listagem de tabelas do DB Studio sobe o teto de 500 para 50.000 tabelas (schemas de ERP passam fácil de alguns milhares), com a sidebar renderizando a lista em blocos conforme o scroll.
- Cabeçalho do gerenciador de bundles do Karaf quebra linha em telas estreitas, com botões de altura uniforme.
### Segurança
- A URL do remote Git devolvida pela API web e pelo MCP tinha usuário/PAT embutidos (ex.: `https://user:PAT@dev.azure.com/...`) — agora é sanitizada.
- O `GitAzureService` passa a validar o caminho do projeto no próprio service (e não só nas rotas), recusando caminhos UNC que apontariam o git para `.git/config`/hooks de terceiros, já que IPC, servidor web e MCP o chamam diretamente.
### Corrigido
- `git checkout` de um nome sem branch correspondente (ex.: `.` ou `src`) descartava as alterações locais desses caminhos; agora o nome é sempre tratado como branch.
- Fetch/pull/push ficavam presos indefinidamente num prompt de credencial ou de host SSH sem resposta; agora têm tempo limite de 3 minutos, e o estouro encerra a árvore inteira de processos (credential helper, `git-remote-https`, `ssh`). O `git status` de segundo plano também tem limite e usa `--no-optional-locks` para não disputar o `index.lock` com a IDE.
- Commit & Push numa branch nova sem upstream dependia de casar a mensagem de erro do git em inglês (falhava com o git em português); agora detecta o upstream antes, publica em `origin` com o mesmo nome e configura o tracking. A existência de algo no stage também deixou de depender do idioma do git. Erros de commit aparecem dentro do modal (mantendo a mensagem digitada), e falha só no push fecha o modal com o aviso em destaque.
- Diff de arquivo não rastreado vinha vazio (passa a ser exibido como arquivo novo); cliques rápidos em arquivos diferentes podiam mostrar o diff errado; e o painel continuava exibindo branch/contagem anteriores após checkout ou commit.
- Onboarding: condição de corrida no primeiro uso reabria Welcome/Tour depois que o usuário já tinha pulado; o botão "Ver Tour Guiado" da Central de Ajuda reabria a introdução completa em vez de só o tour; e o botão "Pular introdução" não recebia clique de mouse real (coberto pelo container de conteúdo).
- O receptor OTLP descartava com resposta 200 o array JSON do exemplo cURL da própria tela de conexão (e JSON com espaço/BOM), tratados como protobuf; as rotas do servidor web não aceitavam protobuf — formato padrão do Java Agent — nem payloads acima de 100KB.
- Decoder protobuf endurecido contra payload malformado (um varint longo tinha custo quadrático e podia travar o processo principal) e contra zip bomb; payload grande passa a receber 413, que o exportador não retenta.
- A tela de APM não carregava dados no modo Web/Docker (`api` do apiBridge era capturado antes do `initApiBridge`).
- O % do tempo em banco contava spans SERVER aninhados e spans sem pai como tempo total, e a taxa de erro do cabeçalho virava 100% com o filtro "Erros" ativo.
- O drawer do trace selecionava o span errado, a aba Atributos mostrava sempre o mesmo span, a aba de erro não exibia o stacktrace e as queries SQL apareciam sem os números.
- `Alt+0` abria Configurações, embora o menu e o Quick Launcher o anunciassem como atalho do **APM & Traces**; agora abre o APM. A tabela de atalhos da Ajuda e do README dizia que `Alt+8` abria Configurações (abre Logs) e não citava `Alt+0`.
- A Central de Ajuda informava 73 tools MCP; são 123.

## [1.14.0] - 2026-09-23
### Adicionado
- Criptografia em repouso (AES-256-GCM) dos segredos gravados no `config.json` — senha do Karaf, senhas de conexão de banco, tokens do Confluence/Jira e API keys de provedores LLM, antes salvos em texto plano no disco.
- Fuzzy match com destaque de trecho correspondente e ordenação por relevância no Quick Launcher (`Ctrl+K`).
- Autenticação por API key também no handshake do WebSocket do modo Web/Docker (`/ws`): antes, um cliente que não fosse navegador podia se conectar sem enviar o header `Origin` e, com isso, contornar por completo a autenticação já exigida nas rotas REST — inclusive para enviar comandos ao Karaf embutido (`karaf:input`).
- Paridade do servidor MCP com IPC/REST para backup/restore de banco (`db_run_backup`, `db_list_backups`, `db_restore_backup`, `db_run_restore_drill`, `db_save_backup_config`, `db_list_backup_history`, `backup_test_webhook`) e para o observador de logs (`logs_check_file`, `logs_read_last_lines`, `logs_clear_file`) — nenhum dos dois tinha qualquer tool exposta a assistentes de IA até aqui.
- Verificação de build (`npm run build`) adicionada ao pipeline de CI, além de lint/typecheck/test.
### Alterado
- **Abertura do Hub mais rápida para quem já usa o app**: de ~5,4 s para ~2 s (animação enxuta e saída automática); quem abre pela primeira vez continua vendo a abertura completa.
- **Onboarding e tour atualizados para o menu lateral e as Integrações**: o passo "Checklist" dizia "Quatro itens" para uma lista de cinco (agora usa a contagem real), textos que falavam em "cabeçalho" agora dizem "menu lateral", o passo de IA & MCP e o final apontam para a tela Integrações, o tour guiado ganhou o passo "Integrações" e o convite dos tutoriais por tela não diz mais "Tour geral concluído" para quem pulou o tour.
- Code-split das páginas via `React.lazy`: bundle inicial do renderer reduzido de 1.19MB para 247KB.
- Documentação esclarece que o modo Web/Docker é single-tenant (sem isolamento por usuário).
- Lógica de preservação de credenciais existentes ao salvar configurações (antes duplicada em `registerIpc.ts` e `server/index.ts`, ausente no MCP) centralizada em `ConfigService.saveSettings`.
### Corrigido
- 35 erros de typecheck e a maior parte dos avisos pré-existentes do ESLint (52 no total) acumulados após a modernização do cockpit de containers, incluindo 3 falhas de teste que quebravam o CI desde então.
- Credenciais de webhook (`docSyncTargets`/`backupWebhooks`, usadas por sincronização de documentação e notificações de backup) ficaram de fora da criptografia em repouso acima e também não eram mascaradas em `GET /api/settings`/`settings:get` — trafegavam e ficavam gravadas em texto plano, diferente das demais credenciais. Corrigido; e a proteção contra reaproveitar uma credencial salva quando só o destino (host/URL) muda — que já existia para API keys de LLM só na importação de configurações — passou a valer para todo campo de segredo, em todo caminho de salvamento.
- Teste de isolamento de cache do `ConfigService` (`cada instância... não vaza entre instâncias`) dependia da resolução de mtime do sistema de arquivos e falhava esporadicamente; passou a forçar o avanço do mtime como o teste vizinho já fazia.

## [1.13.0] - 2026-09-21
### Adicionado
- **Integração WinThor Start (DataSnap REST) & WTA**:
  - Abertura de rotinas desktop do WinThor (extensões `.EXE`, `.PC`, etc.) através do serviço local **WinThor Start** (`http://localhost:9195`), permitindo iniciar telas com contexto autenticado sem necessitar do menu aberto.
  - Autenticação automática no portal WinThor Anywhere (WTA) via endpoint `POST /winthor/autenticacao/v1/login` para obtenção dinâmica de tokens e parâmetros de inicialização de rotinas (`matriculaWinthor`, `usuarioBd`, `senhaBd`, `serverBd`, `token`).
  - Suporte a payload de sessão fixo (`winthorStartDefaultPayload`) como contingência e fallback permanente.
  - Monitoramento nativo da porta `9195` (`WinThor Start (Launcher Delphi)`) e `8889` (`Portal Web Local (WTA)`) no cockpit de portas monitoradas.
  - Painel de configuração visual dedicado em **Configurações > Diretórios** e badge de status em tempo real no **Catálogo de Rotinas**.
  - Fallback automático para execução direta (`spawn`) ou launcher customizado caso o serviço local esteja inativo.
- **Distribuição & Assinatura de Código (Code Signing)**:
  - Pipeline de empacotamento com suporte ativo e validado à assinatura digital de binários (`.exe`, instalador NSIS e desinstalador) via certificado corporativo (`.env.codesign`), prevenindo bloqueios do Windows SmartScreen na distribuição interna.

## [1.12.0] - 2026-09-17
### Adicionado
- Sistema completo de Onboarding Guiado e Tours Interativos (`src/renderer/src/components/onboarding/`):
  - Tour global no cabeçalho apresentando as principais ferramentas e recursos do cockpit (Infraestrutura, Banco de Dados, Desenvolvimento, Busca Rápida `Ctrl+K`, Diagnósticos/Rede, Configurações e Atualização).
  - Tours interativos contextuais dedicados em todas as telas do cockpit (Ambiente, Containers, Banco de Dados, Deploy Karaf, Git/Azure DevOps, Logs, Documentação RAG, Rotinas WinThor e Configurações).
  - Coordenação inteligente (`tourCoordinator` e `usePageTour`) para evitar sobreposição, abrindo os tours por página apenas após o usuário concluir ou dispensar o tour inicial.
  - Persistência de progresso e conclusão salva individualmente no `localStorage`.
- Gerador automático e validador de ícones para distribuição Desktop (`scripts/generate-icons.cjs`):
  - Garante a presença e conformidade dos ícones `.ico` e `.png` (mínimo 256x256) no pipeline do Electron através do hook de npm `prebuild`.
  - Configuração explícita de ícone Windows em `electron-builder.json5`.

## [1.10.0] - 2026-09-16
### Adicionado
- Autocomplete no editor SQL da página de Banco de Dados: sugere palavras-chave, tabelas e colunas (com resolução de `alias.coluna` a partir das cláusulas `FROM`/`JOIN`); navegação por setas, `Tab`/`Enter` pra aceitar, `Esc` pra fechar.
### Corrigido
- Listagem de tabelas do PostgreSQL considerava só o schema `public`, ocultando tabelas de outros schemas — agora lista todos (exceto `pg_catalog`/`information_schema`), qualificadas como `schema.tabela`; `getTableColumns` resolve o schema correspondente.

## [1.9.1] - 2026-09-16
### Corrigido
- Testes de `BackupService` (placeholders, tokenização de comando, mascaramento de senha) usando `require()` num projeto ESM, quebrando a suíte (`Cannot find module`) — trocados por `import` normal.

## [1.9.0] - 2026-09-16
### Adicionado
- Comando de backup personalizado por conexão: template com placeholders (`{filePath}`, `{connectString}`, `{directory}`, etc.), tokenizado e executado via `execFile` (sem shell), bloqueando metacaracteres de encadeamento (`; & | < > \``) e mascarando a senha nos logs — `BackupService.runCustomCommandBackup`.

## [1.8.2] - 2026-09-16
### Corrigido
- Ações de serviço/processo da Automação (Karaf e perfis de deploy) agora checam o estado atual antes de agir — não tentam mais parar um serviço já parado ou iniciar um já em execução, eliminando falhas genéricas enganosas.
- Botão único e inteligente para as etapas de serviço Windows (`service-start`/`service-stop`) na Automação: o rótulo e a ação seguem o estado real do serviço (Iniciar/Parar), no lugar do par Executar/Parar que antes convergia pra mesma ação.

## [1.8.1] - 2026-09-16
### Corrigido
- Teste desatualizado de `formatErrorMessage` (ORA-01008) que ainda usava a assinatura síncrona antiga.
- Substituição de bind `NULL` não aplicada no modo `auto` do interpolador de SQL (`substituteBindVariables`).

## [1.8.0] - 2026-09-16
### Adicionado
- Editor de variáveis de bind (`:PARAMETRO`) na página de Banco de Dados: detecta placeholders no SQL antes de executar, abre modal pra preencher valores tipados (auto/string/number/date/null) e cacheia os últimos valores usados (`src/renderer/src/utils/sqlBinds.ts`).
- Execução de etapa individual de um Perfil de Deploy (Karaf/Docker/comando genérico) sem rodar o perfil inteiro (`DeployService.executeSingleStep`).

## [1.7.1] - 2026-09-16
### Corrigido
- Detecção de colisão de porta local identifica o processo real escutando a porta (via `tasklist`) e só alerta quando ele não parece ser o motor de banco esperado — antes disparava até contra o próprio banco local correto.
### Adicionado
- Progresso ao vivo (streaming) das ações de bundle Karaf (instalar, reinstalar, gerenciar ciclo de vida, desinstalar, atualizar versão) no Gerenciador de Bundles, em vez de só o resultado final ao término.

## [1.7.0] - 2026-09-15
### Adicionado
- Detecção de colisão de porta local em falha de autenticação de banco: quando o host é loopback, avisa sobre possível túnel SSH que perdeu a porta pra um serviço local já rodando.

## [1.6.1] - 2026-09-15
### Corrigido
- 15 achados de segurança/robustez identificados na revisão das melhorias de containers: injeção de comando via senha/distro WSL/nome de container, TLS desligado por padrão no build do Electron, `spawn('wt.exe')` sem handler de erro, salvamento de ambiente quebrado no modo web, tradução de caminho Windows→WSL ausente no compose/build, progresso de containers congelado no modo web, detecção de status Docker/WSL desatualizada, validações ausentes em handlers IPC, entre outros.

## [1.6.0] - 2026-09-15
### Adicionado
- Gerenciamento de containers Docker/Podman bem mais completo (`ContainersPage.tsx`) com suporte a WSL (`WslService.ts`).

## [1.5.0] - 2026-09-13
### Adicionado
- Histórico persistido de deploys/builds Karaf (`settings.karafDeployHistory`, até 200 entradas): botão "Histórico de Deploys" no Gerenciador de Bundles, `karaf_get_deploy_history` (MCP), `GET /api/karaf/deploy-history`, `karaf:list-deploy-history` (IPC).
- Notificações desktop (toast + notificação nativa) para deploy/build Karaf concluído ou falho, e para reindexação automática do RAG concluída (`NotificationService.ts`).
- Auto-reindex do RAG por observação de arquivos (`chokidar`): toggle "Reindexar automaticamente ao detectar mudanças" na aba Documentação.
- `JiraSource`: nova fonte do RAG multi-fonte — projetos/JQLs do Jira indexados como documentação, painel "Fontes Jira" na aba Documentação.
- Perfis de Ambiente (`settings.environmentProfiles`): presets nomeados dos diretórios/portas com "Salvar estado atual como perfil" e "Ativar".

## [1.4.0] - 2026-09-12
### Adicionado
- Ação `bundle:resolve` e visualizador de log real do Karaf no Gerenciador de Bundles.

## [1.3.2] - 2026-09-12
### Corrigido
- Mensagem de erro preservada em `/api/db/test` no modo web (antes era engolida/genérica).

## [1.3.1] - 2026-09-12
### Corrigido
- Mensagens de erro engolidas no modo web e rótulo de PR fixo no provider Azure DevOps.

## [1.3.0] - 2026-09-12
### Adicionado
- Export CSV do histórico de backup, presets de webhook, e melhorias em compose/karaf/confluence/drill.

## [1.2.0] - 2026-09-12
### Adicionado
- Webhook de backup, restore drill, PR multi-provider, Docker Compose, log Karaf persistido, fonte Confluence e auto-update.

## [1.1.0] - 2026-09-12
### Adicionado
- Melhorias no backup de banco: lock contra execuções concorrentes, retenção por idade, compressão, histórico e notificação.

---

### Já incluído no [1.0.0]
- `git_checkout_branch`, `env_launch_app` e gerência de bundles Karaf via MCP (`karaf_list_bundles`, `karaf_manage_bundle`, `karaf_install_bundle`, etc.) — commit `49ecb34`, anterior à tag `v1.0.0`.
