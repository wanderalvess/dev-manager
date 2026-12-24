# Cada conexão com o seu tempo limite

- **Issue:** a criar
- **Estado:** Entregue
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Fora da aba do editor, as telas dividem uma conexão por banco, e ela atende uma consulta por vez. Sem limite, uma queda de
rede prende todas. Com um limite fixo de 60 segundos, um banco lento nunca termina a consulta que precisa de dois minutos.

No PostgreSQL e no MySQL, os 60 segundos valiam também na aba do editor, que tem o botão **Cancelar** para isso.

## Escopo

**Entra:**

- campo **Tempo limite das consultas** no cadastro da conexão, em segundos, para os três bancos;
- aba do editor sem limite nos três bancos;
- no MySQL, o comando que passou do limite é interrompido no servidor. Antes ele continuava rodando e segurava a conexão;
- no PostgreSQL, o Hub também desiste sozinho quando o servidor não responde mais;
- conexão que o banco encerra enquanto está parada não derruba mais o processo do Hub, e a próxima consulta abre outra.

**Não entra:**

- opção "sem limite" fora do editor: uma queda de rede prenderia as telas para sempre;
- backup e restauração, que usam as ferramentas do próprio banco e têm limites próprios.

## Como vai funcionar

O campo fica no cadastro da conexão. Vazio, vale 60 segundos. Aceita de 10 a 1800 (30 minutos).

Quando a consulta passa do limite, a mensagem diz qual é o limite daquela conexão e como resolver: conferir a rede,
restringir com um filtro, aumentar o limite ou usar a aba do editor.

Conexões com limites diferentes para o mesmo banco não dividem a conexão aberta.

## Critérios de aceite

- [x] Dado o campo vazio, quando uma tela consulta o banco, então o limite é de 60 segundos.
- [x] Dado 300 no campo, quando a conexão abre, então o limite é de 5 minutos no Oracle, no PostgreSQL e no MySQL.
- [x] Dado um valor fora da faixa no `config.json`, quando o Hub lê, então ele usa o mais próximo dentro dela.
- [x] Dada uma consulta na aba do editor, quando passa do limite da conexão, então ela continua até terminar ou ser cancelada.
- [x] Dado um comando que passou do limite no MySQL, quando o erro aparece, então o comando parou no servidor e a próxima
  consulta da fila é atendida.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos (`config.json`, REST, tools MCP, JSON de uso) | Campo opcional `queryTimeoutSeconds` na conexão, também aceito nas tools MCP e devolvido por `db_list_connections`. Conexões já salvas continuam com 60 segundos |
| Modo Web/Docker e MCP (disponível, só leitura, não se aplica) | Igual ao aplicativo |
| Métrica de uso e Central de Ajuda | Cartão de Banco de Dados |

## Validação

Os testes usam os drivers `mysql2` e `pg` de verdade contra servidores de mentira que falam o protocolo. No Oracle, o teste
confere que o driver guarda o limite na conexão.

Conferido também em PostgreSQL 16 e MySQL 8.4 reais, em contêineres descartáveis. Com o limite de 10 segundos, o comando
parou no servidor, a consulta da fila foi atendida e a aba do editor passou do limite sem ser cortada. Com o servidor congelado
no meio da consulta, o PostgreSQL devolveu o erro em 15 segundos e o MySQL em 17. Descongelados, a consulta seguinte funcionou.

Falta conferir a queda de rede num Oracle real. No modo Thin do Oracle, o limite não interrompe um comando que espera a trava de
outra sessão: o banco só responde quando ela é solta.
