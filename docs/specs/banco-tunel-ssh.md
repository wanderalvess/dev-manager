# Conexão de banco por túnel SSH

- **Issue:** a criar
- **Estado:** Em andamento
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados, Backup
- **Decisões relacionadas:** nenhuma

## Problema

Há bancos que só aceitam conexão a partir de um servidor intermediário. Era preciso abrir um `ssh -L` à parte, escolher uma porta livre e cadastrar `localhost`. Se o túnel não abria, o Hub podia conectar em outro banco que já usava aquela porta.

## Escopo

**Entra:**

- Seção "Conectar por túnel SSH" no cadastro da conexão: servidor, porta, usuário e senha ou chave privada.
- Confirmação da identidade do servidor SSH.
- O mesmo caminho para consultas, abas do editor, backup, restauração e o servidor MCP.

**Não entra:**

- `ssh-agent`, arquivo `~/.ssh/config` e mais de um servidor em sequência.
- Oracle RAC (SCAN): o banco manda o cliente para outro endereço, que não passa pelo túnel.
- Assistentes de instalação do WTA e do WSH: a conexão com túnel não aparece neles, porque o container não teria como usá-la.

## Como vai funcionar

O Hub abre uma porta aleatória em `127.0.0.1` que sai no servidor SSH. O driver e as ferramentas de backup recebem esse endereço no lugar do original. O host e a porta do banco são vistos a partir do servidor SSH.

Conexões com o mesmo destino usam um só login. O túnel fecha depois de um minuto sem uso ou ao encerrar o Hub. Se cair, a próxima consulta abre outro.

### Identidade do servidor

Na primeira vez, o Hub mostra a impressão digital da chave, no formato do `ssh-keygen -lf`, e não conecta até a pessoa confirmar. Se a chave mudar, ele recusa e mostra as duas. A conferência vem antes da autenticação: um servidor não confirmado nunca recebe a senha.

### Segredos

A senha do SSH e a frase da chave são criptografadas em disco e não voltam para a tela, como a senha do banco. Trocar o servidor SSH descarta as senhas salvas, inclusive a do banco. O arquivo da chave privada fica onde está: só o caminho é guardado.

## Dependência nova

`ssh2` 1.17.0, em JavaScript. O módulo nativo opcional dela (`cpu-features`) fica fora do instalador, e a recompilação de módulos nativos foi desligada, porque os demais já vêm prontos.

## Riscos

- Enquanto o túnel está aberto, outros programas da mesma máquina alcançam a porta local. O banco continua pedindo usuário e senha.
- Backup longo depende da conexão SSH: se ela cair, o backup falha e precisa ser refeito.
