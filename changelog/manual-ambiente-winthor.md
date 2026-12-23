### Alterado
- **Ambiente WinThor**: a tela começa pela escolha entre Ambiente local (Windows), Ambiente Docker ou Ver os dois, com o estado de cada um. Cada ambiente tem o próprio painel, com as ações e o próximo passo.
- **Assistente do ambiente local**: mostra as etapas em ordem, quem faz cada uma e o link para a seção do guia. Também confere os serviços da rotina 801 e a mensageria (Artemis) do WTA.
- **Assistente do ambiente local**: avisa quando o login do WTA não responde, com o botão que abre a configuração inicial, e instala os serviços da rotina 801 que faltam (2650, config e o 2660, opcional).
- **Assistente do ambiente local**: confere se o certificado sp01-ZEUS-CA está no Java do WSH e, se faltar ou estiver vencido, mostra o comando para importar.
- **Central de Ajuda**: o guia de montagem do ambiente WinThor explica como instalar o WTA e o WSH pelo Hub e o que fazer quando o WTA abre mas o login dá 404.

### Corrigido
- **Ambiente WinThor**: com o banco em container ou em outro servidor, o ambiente local aparecia como "banco não instalado". Agora o Hub confere o banco que o WTA usa e não liga o WTA se ele não responder.
- **Rotina 801**: em "API WTA", registrar repositórios instalava os pacotes. Agora o Hub avisa que só o Console Karaf registra sem instalar.
