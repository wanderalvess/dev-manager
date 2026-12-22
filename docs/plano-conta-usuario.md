# Plano: conta de usuário no Hub Manager

**Status:** pendente, para fazer depois.

## Como é hoje

O Hub não tem conta nem perfil. A tela **Suporte e feedback** sugere o nome e o e-mail do Git da máquina e lembra o que
foi usado no último envio ([gitAuthor.ts](../src/main/utils/gitAuthor.ts),
[supportAuthor.ts](../src/renderer/src/components/support/supportAuthor.ts)). O papel (Dev/QA) fica nas configurações.

## Etapa 1: Meu perfil, sem senha

- [ ] Tela com nome, e-mail, time e papel, guardados só nesta máquina.
- [ ] Preencher na primeira vez com os dados do Git; a pessoa confere e pode trocar.
- [ ] Usar o perfil em chamados e feedback, no lugar do que a tela guarda hoje.
- [ ] Manter o feedback anônimo por padrão, mesmo com perfil preenchido.
- [ ] Não juntar o perfil às métricas de uso, que continuam só com o ID aleatório da instalação.

## Etapa 2: entrar com a conta do Portal Tech

- [ ] Confirmar que todos os usuários do Hub têm conta no Portal e conseguem acessá-lo.
- [ ] Definir como o Portal faz o login de um app desktop.
- [ ] Levar perfil e preferências (tema, módulos, favoritos) para qualquer máquina da pessoa.
- [ ] Base para "Meus chamados" ([plano-chamados-jira.md](plano-chamados-jira.md)).

## Regras

- O login é opcional: o Hub funciona inteiro sem conta e com o Portal fora do ar.
- Senhas de banco, tokens e conexões nunca vão para a conta; continuam criptografados só na máquina.
- O modo Web/Docker compartilha uma configuração entre todos que o acessam: perfil por pessoa ali exige desenho próprio.
