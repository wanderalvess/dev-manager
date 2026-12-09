# 0006 — Ambiente WinThor em dois modos: containers e local no Windows

- **Data:** 2026-12-09
- **Estado:** proposta. Só os nomes da tela foram feitos; o modo local ainda não existe.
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
6. **O Hub não instala o que tem instalador próprio.** No modo local o assistente confere o que falta e leva ao
   download (Central de Controle exige login); não baixa nem roda instalador em silêncio. Parar ou iniciar serviço
   pede elevação e confirmação.
7. **Só no modo containers:** backups da distro, terminal do WSL, criar ambiente e nova versão pelos scripts do
   INFR-Docker.

## Ordem de entrega sugerida

1. Camada comum de topologia, sem mudar o que a tela mostra hoje.
2. Modo local só leitura: detectar instalação, estado dos três serviços, portas, atalhos de log.
3. Ligar e parar na ordem (serviço ou `karaf.bat`).
4. Assistente do modo local: conferência de pré-requisitos e atualização do WSH.

## Em aberto

- Nome do serviço Windows do WSH e do Oracle (varia com a versão e o SID): descobrir numa máquina real.
- O mesmo computador pode ter os dois modos ao mesmo tempo? As portas colidem se sim; a tela precisa avisar.
- Banco remoto (QA apontando para um servidor): o cartão do banco vira só "responde na porta".
