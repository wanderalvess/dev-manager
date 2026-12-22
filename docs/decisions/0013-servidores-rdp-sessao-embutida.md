# 0013 — Servidores (RDP): sessões embutidas em abas dentro do Hub

- **Data:** 2026-12-21
- **Estado:** implementado no app desktop (Windows). Compilação do auxiliar, eventos, motivo de queda, posicionamento da
  janela sobre a área da aba e o fechamento foram conferidos no Hub real (servidor inexistente). **Não conferido:** uma
  sessão conectada de verdade, foco de teclado, aviso de certificado e escala de tela acima de 100%. Isso precisa de um
  Terminal Server real, na máquina do usuário.
- **Complementa** a [0010](0010-servidores-rdp-com-login-salvo.md): o `mstsc` continua como alternativa.

## Problema

A tela abria o `mstsc` em janela separada. Um colega fez uma ferramenta com lista de conexões à esquerda e sessões em
abas à direita, que é como se trabalha com vários servidores. A tela do Hub ficou confusa e fora de proporção.

## Decisão

- **Layout:** lista de conexões (busca, grupos que abrem e fecham, ações ao passar o mouse) à esquerda e, à direita,
  abas de sessão com Reconectar, Desconectar e Tela cheia. Sem sessão aberta, a área mostra o convite para abrir uma.
- **Sessão no Hub:** um auxiliar nativo hospeda o controle RDP do Windows (o mesmo ActiveX do `mstsc`). O código C#
  fica em `native/rdp-host/RdpHost.cs` e é **compilado na primeira vez** pelo `csc.exe` do .NET Framework 4 que já vem
  no Windows, para `<config>/rdp-host/RdpHost-<hash>.exe`. Não há binário versionado nem dependência nova.
- **Como aparece dentro da aba:** o Chromium pinta por cima de qualquer janela filha, então o auxiliar é uma janela
  própria, sem borda, **pertencente** à janela do Hub, posicionada em cima da área da aba. Ela acompanha o tamanho da
  área (`ResizeObserver`) e o movimento da janela do Hub.
- **Conversa com o auxiliar:** linhas por `stdin`/`stdout`, texto em Base64. A **senha vai só por `stdin`**, nunca por
  argumento de linha de comando nem em log. Isso é melhor que o `cmdkey` da 0010.
- **Estados:** a janela nativa só aparece quando conectou (ou se "conectando" passar de 4 s, para o aviso de
  certificado e o pedido de login poderem ser vistos). Antes disso o Hub mostra "Conectando…"; ao cair, mostra o motivo
  em português com Reconectar, Abrir no Windows e Fechar aba.
- **Tela cheia:** coloca a janela do Hub em tela cheia e a página ocupa tudo, com a barra de abas fina.
- **Gravação da tela:** botão Gravar na barra de abas, com a mesma captura e qualidade de Evidências (MediaRecorder, MP4/WebM).
  Grava o **monitor inteiro** em que o Hub está (gravar só a janela do Hub não pegaria a sessão, que é outra janela do
  Windows). Ao parar, salva em `<config>/gravacoes-rdp/<servidor>_<data>_<hora>.mp4` ou, à escolha, vira um passo
  "Gravação NN" de uma evidência existente. As opções ficam numa faixa abaixo da barra, não num menu flutuante, porque o
  que flutuasse sobre a área da sessão ficaria atrás da janela nativa. Conferido no Hub real: o MP4 sai com a sessão, a
  barra de tarefas e notificações de outros programas; o aviso de que grava o monitor inteiro está na tela.
  **Atualização (2026-12-22):** o monitor do Hub segue como padrão, mas as opções permitem outro monitor ou uma janela, e
  a pasta de destino pode ser trocada (`gravacoes-rdp` continua a padrão). Gravador, pasta e qualidade são os mesmos de
  Evidências (`useScreenRecorder`, `recordingPreferences`). Fonte que sumiu recusa a gravação em vez de cair em outra tela.
- **Opções por servidor (2026-12-22):** área de transferência, impressoras, unidades, áudio, teclas do Windows e nível de
  autenticação ficam em `options` do servidor (`src/shared/rdpOptions.ts`) e valem nos dois caminhos: viram campos do
  comando `connect` do auxiliar e linhas do `.rdp`. O controle RDP, sozinho, conecta **sem avisar** quando o
  certificado não confere (`AuthenticationLevel` 0, lido do próprio controle); o Hub passa a mandar 2 (avisar), como o
  mstsc. Unidades de disco ficam desligadas por padrão. As seis propriedades foram gravadas e lidas de volta no controle
  real; o efeito numa sessão conectada (aviso de certificado, unidades, áudio) **não foi conferido**.
- **Conexão rápida (2026-12-22):** sessão sem cadastro, só em aba. O servidor e a senha ficam em memória no processo
  principal até a aba fechar; **Salvar conexão** grava pelo mesmo `saveServer` do cadastro.
- **Importar/exportar `.rdp` (2026-12-22):** o caminho vem só do diálogo do sistema, aberto no processo principal. O
  import devolve os campos para a tela conferir (não grava) e ignora `password 51`; o export nunca leva a senha.
- **Alternativa:** se o auxiliar não puder ser usado (não é Windows, `csc.exe` ausente, modo web), conectar volta ao
  fluxo `mstsc` da 0010.

## Alternativas descartadas

- **Janela filha (`SetParent`) dentro do Hub:** testada, não aparece; o Chromium cobre.
- **Fluxo de pixels (RDP em canvas, como o Guacamole):** exigiria servidor intermediário e protocolo próprio.
- **Binário `.exe` versionado no repositório:** não auditável; compilar do fonte, na máquina, é revisável.

## Consequências

- Janela nativa fica **por cima** de elementos do Hub. Por isso ela se esconde quando há diálogo aberto
  (`aria-modal` ou camada de Esc) e quando a página não está ativa. Toasts e menus soltos ficam atrás dela.
- Exige o .NET Framework 4 (presente no Windows 10/11). O primeiro uso compila em alguns segundos.
- Em web/Docker não há sessão embutida; só o aviso e o fluxo antigo.
- O processo auxiliar é encerrado ao fechar a aba e ao sair do Hub; ele também se encerra se a janela do Hub sumir.
