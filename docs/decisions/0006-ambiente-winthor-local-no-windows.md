# 0006 — Ambiente WinThor em dois modos: containers e local no Windows

- **Data:** 2026-12-09
- **Estado:** os quatro passos da entrega estão feitos (topologia comum, modo local, ligar e parar, assistente do
  modo local). Nada disso foi testado ainda numa máquina Windows real.
- **Fontes:** Tutorial WinThor Anywhere v1.11, TDN "WSH - Winthor Smart Hub", guia interno "Configuração inicial
  integração" e o relato do time sobre como Dev e QA usam hoje.

## Problema

A tela **Ambiente WinThor** (antes "WinThor & WSL") só conhece o ambiente em containers (Oracle, WTA e WSH em Docker
no WSL, decisão [0004](0004-ambientes-winthor-infr-docker.md)). O mesmo ambiente também existe instalado direto no
Windows, e é assim que parte do time trabalha. A tela precisa servir aos dois sem virar duas telas.

## Como o ambiente local funciona

| Peça | Como é instalada | Como roda | Onde fica |
|------|------------------|-----------|-----------|
| Banco Oracle | Instalação local (11g no guia interno) | Serviço do Windows | Pasta do Oracle; `tnsnames.ora` em `network\admin` |
| WTA (Karaf) | Instalador "WinThor Anywhere" (Central de Controle → Downloads) | Serviço do Windows. Dev para o serviço e sobe pelo `karaf.bat` em debug. QA acessa o console por SSH (PuTTY) | `C:\pcsist\produtos\winthor` (mais `artemis` e `winthor-jdk`) |
| WSH | Instalador `.exe` "Winthor integracao core" (Central de Controle → Downloads) | Serviço do Windows | `C:\pcsist\produtos\winthor-integracao-core` |

O que o Hub precisa respeitar:

- **WTA:** as portas HTTP, SSH, RMI e Mensageiro são escolhidas na instalação, então se lê da instalação, não se
  assume. O banco é apontado por TNS ou por host/porta/alias. O instalador pede 8 GB de RAM e 20 GB de disco.
- **Serviço ou `karaf.bat`, nunca os dois:** disputam as mesmas portas. O Hub já trata isso em `karafServiceGuard.ts`.
- **WSH:** depende do WTA no ar e dos serviços `winthor-integracao-2650` e `winthor-integracao-config` instalados pela
  rotina 801. A conexão com o banco está em `dbConfig.properties`; o log em `logs\winthor-integracao-core.out.log`.
  O instalador tem três opções, e a 3 ("atualização da versão") troca só o `.jar` e mantém a configuração.
- **Layouts do WSH (rotina 2650) só se instalam ou atualizam com o serviço do WSH parado**, e não têm rollback.
- **Ordem de subida** igual à dos containers: banco → WTA → WSH.

## Decisão

1. **Uma tela, dois modos.** O ambiente ganha um modo: `containers` (hoje) ou `local`. Menu, título e os três cartões
   (Banco Oracle, Servidor WTA, WinThor Hub) são os mesmos; o primeiro cartão é a distro WSL num modo e a máquina no
   outro. Nada na tela leva "WSL" ou "INFR" no nome, que são detalhes de um dos modos.
2. **Camada comum de topologia.** A página deixa de chamar o Docker direto. Um provedor por modo entrega o mesmo
   formato que `computeStackTopology` já devolve (existe, rodando, porta, nome). O provedor local lê serviços do
   Windows e portas; o de containers segue como está.
3. **Reaproveitar o que já lê a instalação local.** `karafInstallInfo.ts` já tira da pasta do Karaf as portas, o
   script de início, o JDK e o serviço Windows. O WSH local precisa do equivalente (serviço, `dbConfig.properties`,
   pasta de logs).
4. **Caminhos configuráveis.** `C:\pcsist\produtos` é o padrão do instalador e serve como primeira tentativa de
   detecção, mas a pasta fica em Configurações (regra de caminhos do AGENTS.md).
5. **"Subir WinThor" no modo local** inicia os serviços na ordem, esperando cada porta responder. Para Dev, a opção
   de subir o WTA pelo `karaf.bat` em debug no lugar do serviço.
6. **O Hub não instala o que tem instalador próprio** (revisto para o WSH em "Instalação semiautônoma", abaixo). No modo local o assistente confere o que falta e leva ao
   download (Central de Controle exige login); não baixa nem roda instalador em silêncio. Parar ou iniciar serviço
   pede elevação e confirmação.
7. **Só no modo containers:** backups da distro, terminal do WSL, criar ambiente e nova versão pelos scripts do
   INFR-Docker.

## Ordem de entrega sugerida

1. Camada comum de topologia, sem mudar o que a tela mostra hoje.
2. Modo local só leitura: detectar instalação, estado dos três serviços, portas, atalhos de log.
3. Ligar e parar na ordem (serviço ou `karaf.bat`).
4. Assistente do modo local: conferência de pré-requisitos e atualização do WSH.

## Confirmado pelo time (2026-12-09)

- **O local é a base, o Docker é o acelerador.** Todo mundo deve ter o ambiente local funcionando; os containers
  existem para criar ambiente mais rápido e ter várias versões ao mesmo tempo. Então os dois modos convivem na mesma
  máquina, e a tela precisa mostrar os dois e avisar de porta em disputa (WTA local e WTA de container na mesma
  porta HTTP ou SSH, banco local e banco de container na 1521).
- **Nomes dos serviços no Windows** (vistos no `services.msc`):
  - WTA: `WinThor` (descrição "WinThor Anywhere").
  - WSH: `winthor-integracao-core` (descrição "WSH - Winthor Smart Hub").
  - Banco: `OracleService<SID>` (ex.: `OracleServiceORCL`) e o listener, cujo nome termina em `TNSListener`
    (ex.: `OracleOraDb11g_home1_32bitTNSListener`). Os dois precisam estar em execução; os outros serviços do Oracle
    (VSS Writer, MTS Recovery, Job Scheduler, ClrAgent) não entram no estado do cartão.
  - O SID e o nome do home do Oracle mudam de máquina para máquina: detectar pelo padrão do nome, não por nome fixo.
- **Serviço e `karaf.bat` são excludentes**, confirmado: com um no ar o outro não sobe.
- **As conexões de banco são geridas pelo `tnsnames.ora`.** O cartão do banco mostra o alias em uso e de onde ele
  vem; trocar de banco é trocar o alias, não digitar host e porta no Hub.

## Em aberto

- Banco remoto (QA apontando para um servidor): o cartão do banco vira só "responde na porta".
- Aviso de porta em disputa entre o WTA local e um WTA de container: hoje o cartão só diz que a porta responde com
  o serviço parado ("karaf.bat ou container"), sem distinguir quem é.
- O modo local ainda não foi testado numa máquina Windows real: leitura, subida e parada foram conferidas só com
  dados simulados a partir do `services.msc` do time.
- Subir o WTA pelo `karaf.bat` direto desta tela (hoje é pela tela Karaf & OSGi).

## Como foi feito (passos 1 e 2)

- Decidido: **seletor de ambiente**, com "Local (Windows)" ao lado dos ambientes de container. A escolha de Local
  fica no navegador (`localStorage`) e não mexe nas Configurações.
- `src/shared/localWinthorEnv.ts`: formato do estado e leitura pura da lista de serviços.
- `src/main/services/winthor/localWinthorStatus.ts`: `Get-Service` pelos padrões de nome, pasta do Karaf das
  Configurações (ou a padrão do instalador) para as portas, e teste da porta HTTP do WTA.
- `src/renderer/src/utils/localWinthorTopology.ts`: converte para o mesmo `StackTopology` dos containers e monta o
  "o que fazer agora" do modo local.

## Ligar e parar (passo 3)

- **Subir WinThor** liga os serviços na ordem banco (listener, depois a instância) → WTA → WSH, pulando o que já está
  no ar. Depois de ligar o serviço do WTA, espera a porta HTTP responder (até 6 minutos) antes de ligar o WSH.
- **Subir só o banco (WTA pelo karaf.bat)** é o caminho de quem vai depurar: o Hub não liga o serviço do WTA nem o
  WSH; o WSH se liga depois pelo cartão. Se a porta do WTA já responde com o serviço parado, o Hub não liga o
  serviço (disputaria as portas) e avisa.
- **Parar** para o WSH e depois o WTA, com confirmação. **O banco fica ligado**; para pará-lo há o botão do cartão,
  com confirmação própria (derruba tudo que está conectado nele).
- Cada cartão tem Ligar/Parar da sua peça. O WTA de pé pelo `karaf.bat` não é parado pelo Hub: o aviso manda parar
  por onde foi iniciado.
- Usa `startService`/`stopService` que o Hub já tinha (`net start`/`net stop`), que exigem o Hub aberto como
  administrador. Quando o Windows recusa, o aviso diz isso (confere com `checkAdmin`).
- Lógica pura em `src/renderer/src/utils/localWinthorActions.ts` (com teste); a execução em
  `hooks/containers/useLocalWinthorActions.ts`.

## Assistente do modo local (passo 4)

- Com Local escolhido, **Assistente do ambiente** abre uma conferência em vez do assistente dos containers: banco
  (serviço, listener, `tnsnames.ora` das Configurações), WTA (serviço, pasta, portas, porta respondendo fora do
  serviço) e WSH (serviço, URL do banco no `dbConfig.properties`, log, ligado sem o WTA).
- **Não instala nada.** O que falta leva à página de Downloads da Central de Controle; o banco é da infraestrutura.
- A URL do banco do WSH é mostrada sem o que vier entre `thin:` e `@`; senha e usuário do arquivo nunca são lidos.
- Atualizar o WSH é um passo a passo (opção 3 do instalador), com o lembrete dos layouts da 2650.
- Fica para depois: conferir pelo Hub os serviços `winthor-integracao-2650` e `-config` da rotina 801, e baixar o
  instalador do WSH pela versão (o Hub já sabe a URL pública para o modo containers).
- Lógica pura em `src/shared/localWinthorChecklist.ts` (com teste); a janela em
  `components/winthor/LocalWinthorAssistantModal.tsx`.

## Instalação semiautônoma: WSH (2026-12-09)

O time pediu uma instalação em que a pessoa informa só o necessário. Começou pelo WSH, onde o Hub já tinha quase
tudo do modo containers (lista de versões publicadas, download do instalador, leitura do jar de dentro dele).

- **Atualizar o WSH local é feito pelo Hub**, sem rodar instalador: baixa o instalador oficial (ou usa um `.exe`/`.jar`
  escolhido), tira o jar, confere que é o WSH e a versão, para o serviço, copia o jar atual para
  `winthor-integracao-core.jar.bak-<versão>`, grava o novo e liga o serviço. É o que a opção 3 do instalador faz; o
  `dbConfig.properties` não é tocado. Há volta ao backup mais recente.
- **A primeira instalação continua nas telas do instalador**: o Hub baixa a versão escolhida e abre o arquivo; a
  pessoa escolhe a opção 1 e informa o banco. Rodar o instalador (IzPack) sem telas é possível em tese, mas não foi
  testado e fica em aberto.
- Se o Windows recusa parar o serviço, nada é trocado. Se o serviço não confirma que subiu (marcador
  `Started WinthorSmartHubeApplication` no log), o resultado mostra o fim do log e oferece a volta.
- As features que a versão nova exige do WTA são mostradas, mas a conferência contra o WTA local é manual (rotina
  801); no modo containers o Hub confere sozinho.
- Só no aplicativo desktop. No painel web o assistente mostra o passo a passo manual.
- Arquivos: `src/shared/localWshUpdate.ts`, `src/main/services/wsh/LocalWshUpdateService.ts` (com teste, dependências
  injetadas) e `components/winthor/LocalWshUpdatePanel.tsx`.

**Em aberto desta parte:** o nome e o lugar do jar numa instalação real (assumido `winthor-integracao-core.jar` na
raiz da pasta do WSH: confirmado depois pela lista de arquivos do próprio instalador, que grava
`${INSTALL_PATH}/winthor-integracao-core.jar`).

## Instalação semiautônoma: WTA (2026-12-09)

No assistente do modo local, quando não há WTA instalado, aparece **Instalar o WTA**: a pessoa informa só o que o
instalador pediria (conexão do banco por `tnsnames.ora` + alias ou por endereço/porta/SID, usuário e senha do banco,
loja, empresa, as quatro portas e a pasta) e escolhe um de dois caminhos.

- **Instalar automaticamente.** O Hub baixa o instalador oficial (zip público no mesmo bucket do WSH, ~420 MB,
  sempre a versão mais recente), desempacota e roda o Java que vem dentro dele com um arquivo de respostas
  (`java -jar winthor-setup-full.jar respostas.xml`). O instalador é um IzPack 5 e esse é o modo de instalação
  automática do próprio IzPack; o instalador continua fazendo tudo o que faz com telas (valida o banco, copia os
  arquivos, cria e liga os serviços do WinThor e do mensageiro, abre a regra de firewall).
- **Baixar e abrir o instalador.** O Hub baixa, abre e mostra uma tabela com o que digitar em cada tela.

Regras:

- **Isto muda a regra "o Hub não executa instalador"** que valia até o WSH: aqui o Hub executa o instalador do WTA,
  sempre depois de uma confirmação que diz o que ele vai fazer na máquina.
- As respostas ficam lembradas nas Configurações (`localWtaInstall`), **sem a senha**. A senha vem de uma conexão
  Oracle já salva em Banco de Dados (cifrada em disco como os demais segredos; quem a lê é o processo principal, ela
  não vai para a tela) ou é digitada na hora. Para o instalador ela vai num arquivo temporário de respostas, apagado
  ao fim (deu certo ou não); a saída do instalador é mostrada com a senha mascarada.
- Só instala em máquina **sem WTA** (sem serviço `WinThor` e sem pasta de instalação), com o Hub como administrador
  e com as portas livres (o Hub confere antes; porta ocupada por um container do WinThor é o caso comum).
- O Hub considera feito quando o instalador escreve que terminou **e** o serviço `WinThor` passa a existir. Caso
  contrário mostra o fim da saída do instalador e avisa que pode ter ficado instalação pela metade.
- O usuário do Windows para o serviço ("Configuração do Administrador") é sempre pulado; a chave dos tokens é gerada
  pelo Hub.
- Só no aplicativo desktop.
- Arquivos: `src/shared/localWtaInstall.ts` (respostas, validação e o arquivo de respostas),
  `src/main/services/winthor/LocalWtaInstallService.ts` (com teste, dependências injetadas),
  `src/main/ipc/handlers/localWtaHandlers.ts` e `components/winthor/LocalWtaInstallPanel.tsx`.

**Em aberto desta parte:** a instalação automática **nunca foi executada**. O formato do arquivo de respostas (ids
dos painéis, nomes das variáveis e dos pacotes) foi tirado de dentro do instalador 40.0.7.2 sem rodá-lo; falta o
primeiro teste em um Windows sem WTA, de preferência uma máquina virtual. Pontos a observar nesse teste: se os
validadores do instalador aceitam o modo sem telas, se a chave dos tokens gerada pelo Hub serve, e o que sobra na
máquina quando o banco recusa a conexão. Se o instalador mudar de formato numa versão futura, o caminho "abrir o
instalador" continua valendo.

## Instalação semiautônoma: WSH sem telas (2026-12-09)

Sem WSH instalado, o bloco do WSH no assistente ganha um formulário (endereço, porta e SID/serviço do banco, usuário,
senha, porta do WSH e pasta) e o botão **Instalar automaticamente**, ao lado de "Baixar e abrir o instalador".

- O instalador do WSH é um IzPack 5.1.3 e todos os seus painéis têm modo automático. O Hub roda o Java de dentro dele
  com `-defaults-file` (um arquivo com `INSTALL_GROUP=1completa`, a opção "instalação completa", que com telas é
  definida pela tela de escolha) e o arquivo de respostas com os três pacotes da instalação completa.
- **Senha:** com telas, o instalador troca a senha digitada pelo MD5 em maiúsculas da senha em maiúsculas ao sair do
  campo. Sem telas ele usa o valor como vier, então o Hub entrega já esse valor; a senha em claro não vai para o
  arquivo de respostas.
- Mesmas regras do WTA: confirmação antes, só em máquina sem WSH, Hub como administrador, porta do WSH livre,
  respostas lembradas nas Configurações (`localWshInstall`) sem a senha, senha da conexão Oracle salva ou digitada,
  arquivos temporários apagados ao fim, saída mostrada com a senha mascarada. O instalador recusa os usuários SYS e
  SYSTEM e o Hub avisa antes.
- Feito = o instalador escreve que terminou **e** o serviço `winthor-integracao-core` passa a existir.
- Arquivos: `src/shared/localWshInstall.ts`, `src/main/services/wsh/LocalWshInstallService.ts` (com teste) e
  `hooks/containers/useLocalWshInstall.ts`; o formulário está em `LocalWshUpdatePanel.tsx`.

**Em aberto desta parte:** como a do WTA, **nunca foi executada**; o formato veio da leitura do instalador 1.39.22.31
sem rodá-lo. Dúvidas para o primeiro teste: se `-defaults-file` junto com o arquivo de respostas é aceito e chega a
tempo para as validações do começo; se o modo automático reaplica a transformação da senha (aí a conexão do banco
falharia logo na validação, sem instalar nada); e se instaladores de outras versões têm os mesmos painéis e pacotes.

## Complementos para a integração do PDV (2026-12-09)

O guia de configuração do ambiente do time lista, além de Oracle, WinThor, WTA e WSH: Servidor de Faturamento (2099),
SiTef de demonstração, serviços do PDVSync e PDV Omni. Os três primeiros entram no assistente do modo local, no
bloco **Complementos para a integração do PDV**; o PDV Omni fica de fora (é instalado pelo BUS, com ativação por
máquina).

- Os pacotes **não têm endereço público** (vêm do drive do time ou de um colega): a pessoa escolhe o arquivo e o Hub
  instala sem telas, depois de uma confirmação e só como administrador.
- **SiTef** (`.msi`, ou o `.zip` com ele): `msiexec /i ... /qn /norestart`.
- **Servidor de Faturamento** (instalador Inno Setup, ou o `.zip` com ele): `/VERYSILENT /SUPPRESSMSGBOXES
  /NORESTART`, ou seja, as opções padrão do instalador.
- **PDVSync** (pacote `.7z`/`.zip`, não é instalador): o Hub copia para `C:\PdvSync` (pasta fixa nos scripts e
  serviços do próprio pacote, não uma escolha do Hub) e roda o roteiro de serviços dele (`instala_servicos.bat` ou `servicos.bat`, o nome muda entre versões), que cria e liga os serviços e faz
  `npm install` do serviço de controle. Antes, confere Node.js 16+, .NET 6 e que a pasta ainda não existe.
- "Instalado" é detectado por serviço do Windows cujo nome casa com `*SiTef*`, `*Faturamento*` ou `PDVSync*`.
- O que não dá para automatizar fica listado depois da instalação: token do SiTef, variáveis de ambiente e inquilino
  do PDVSync, atualização de estruturas pelo Gerenciamento de Carga. O Hub não grava as variáveis `LOGCENTRAL_*`
  (são credenciais do time); só avisa quais faltam.
- Arquivos: `src/shared/localExtras.ts`, `src/main/services/winthor/LocalExtrasService.ts` (com teste),
  `src/main/ipc/handlers/localExtrasHandlers.ts` e `components/winthor/LocalExtrasPanel.tsx`.

Na mesma leva, a instalação sem telas do WSH passou a **conferir o instalador antes de rodar**: o da versão 1.35 pede
endereço e porta do WTA em vez da porta do WSH, então o Hub só instala sem telas quando a tela de configuração do
instalador pede exatamente os campos que ele sabe responder; senão manda usar o instalador.

**Em aberto desta parte:** nada foi executado em Windows. Os nomes reais dos serviços do SiTef e do Servidor de
Faturamento não são conhecidos (os padrões são um palpite; se não casarem, o Hub mostra "não encontrado" mesmo com o
produto instalado e deixaria instalar de novo). O instalador do Faturamento não foi aberto por dentro: se ele tiver
telas próprias pedindo dados, o modo silencioso usa os valores padrão.
