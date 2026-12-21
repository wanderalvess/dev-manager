# 0010 — Servidores (RDP): Terminal Server em grupos, com login salvo

- **Data:** 2026-12-20
- **Estado:** implementado (tela **Servidores (RDP)** em Infraestrutura, API REST). Testado com o `mstsc` e o cofre
  do Windows **simulados**; abrir a sessão de verdade e a reconexão depois da suspensão precisam ser conferidas na
  máquina do usuário.

## Problema

O desenvolvedor acessa vários Terminal Servers (QA, homologação, produção) por uma ferramenta que não organiza a lista
em grupos, não guarda o login com segurança e trava quando o PC volta da suspensão.

## Decisão

- **Cadastro:** nome, DNS ou IP, porta, usuário, domínio, senha, grupo e observação. Servidores e grupos ficam no
  `config.json` (`terminalServers`, `terminalServerGroups`). Apagar um grupo move os servidores para "Sem grupo".
- **Conectar sem programa de terceiros:** o Hub gera um arquivo `.rdp` em `<config>/rdp/<id>.rdp` e abre o `mstsc.exe`
  nele. O arquivo **não leva a senha**. Tem `autoreconnection enabled:i:1` e `autoreconnect max retries:i:20`, que
  reabrem a sessão sozinhos quando o PC volta da suspensão (o defeito da ferramenta atual).
- **Senha:** criptografada em repouso, como os demais segredos (`secretsCrypto`, AES-256-GCM). Na resposta da API vai
  sempre vazia, com `hasPassword`. Na hora de conectar, o Hub grava a credencial no cofre do Windows com
  `cmdkey /generic:TERMSRV/<host>` e a remove com `cmdkey /delete` 30 segundos depois (ou se o `mstsc` não abrir). É
  o que faz o `mstsc` entrar sem perguntar, sem a senha aparecer em arquivo nenhum.
- **Edição:** senha em branco mantém a salva; trocar o servidor ou a porta descarta a senha antiga (ela era de outro
  destino); a opção "Remover a senha salva" a apaga.
- **Segurança de execução:** `cmdkey` e `mstsc` rodam por `execFile` com lista de argumentos, sem shell. Antes de
  conectar o servidor é validado de novo (um `config.json` editado à mão não vira comando): host sem espaço, porta ou
  caractere de comando; nome, usuário e senha sem caractere de controle (quebra de linha injetaria linhas no `.rdp`);
  id restrito a letras, números e hífen por ser nome de arquivo.
- **Só no Windows.** Em outro sistema a conexão recusa com uma mensagem clara; o cadastro continua funcionando.

## Alternativas descartadas

- **`mstsc /v:host` puro:** não leva o login, e a pessoa digitaria a senha toda vez.
- **Gravar `password 51:b:` no `.rdp`:** exige a criptografia DPAPI do usuário do Windows e deixa o segredo num arquivo
  em disco.
- **Cliente RDP embutido no Hub:** descartado aqui, depois adotado na [0013](0013-servidores-rdp-sessao-embutida.md); o `mstsc` ficou como alternativa.
- **Tool MCP para conectar:** não criada, de propósito. A IA não deve abrir sessão remota com credencial salva, e a
  ação é gráfica (não há resultado para devolver).

## Consequências

- A senha passa pela linha de comando do `cmdkey` durante a conexão, visível a processos da mesma sessão do usuário
  por instantes. É o mesmo nível de exposição de quem digita o login no `mstsc`, e foi aceito para evitar a senha em
  arquivo. Se isso virar problema, a troca é chamar a API `CredWrite` por um módulo nativo.
- O servidor REST abre o `mstsc` na máquina onde o backend roda. Com o Hub acessado por outro PC, a janela abre no PC
  do servidor, não no do navegador. Hoje o uso é o app desktop, onde são a mesma máquina.
