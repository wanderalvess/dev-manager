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
