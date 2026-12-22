# Plano: chamados do Hub Manager no Jira

**Status:** pendente. Depende de um projeto no Jira corporativo onde todos os usuários do Hub possam criar itens.

## Como é hoje

A tela **Suporte e feedback** (menu lateral) envia o texto ao Google Chat de quem mantém o Hub e mostra um protocolo
(`HUB-AAAAMMDD-XXXX`). Não há status, histórico nem anexos, e o Chat é o único lugar onde o chamado fica.

- Envio: [SupportTicketService.ts](../src/main/services/SupportTicketService.ts)
- Campos, validação e mensagem: [supportTicket.ts](../src/shared/supportTicket.ts)
- Tela: [components/support](../src/renderer/src/components/support)

## Tarefa 1: criar o chamado no Jira

- [ ] Definir o projeto, o tipo de item e os campos obrigatórios.
- [ ] Criar o item com o login do Jira de cada pessoa, sem chave compartilhada no app.
- [ ] Levar os campos atuais e o protocolo.
- [ ] Permitir anexar prints, com prévia antes do envio.
- [ ] Trocar a mensagem do Google Chat por um aviso curto: protocolo, título, tipo e link do item.
- [ ] Decidir o que acontece com quem não tem o Jira configurado (sugestão: continuar enviando só ao Chat).
- [ ] Se o Jira aceitar e o Chat falhar, considerar o chamado aberto e não criar outro ao tentar de novo.

## Tarefa 2: tela "Meus chamados"

Depende da tarefa 1.

- [ ] Listar os chamados que a pessoa abriu, do mais novo para o mais antigo.
- [ ] Mostrar o status em linguagem simples: recebido, em andamento, esperando você, resolvido.
- [ ] Mostrar as respostas e permitir responder.
- [ ] Avisar no botão do cabeçalho quando houver novidade.

## Ao entregar cada tarefa

- Atualizar a Central de Ajuda, o README e o CHANGELOG.
- Não registrar aqui endereço interno, chave de projeto nem nome de cliente: o repositório é público.
