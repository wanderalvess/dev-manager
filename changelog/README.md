# Novidades ainda não lançadas

Cada PR com mudança que o usuário percebe cria **um arquivo próprio** aqui, em vez de editar o `CHANGELOG.md`. Assim, dois
PRs não disputam o mesmo trecho.

- **Nome:** livre, em kebab-case, com extensão `.md`. O nome da branch sem o prefixo costuma servir
  (`rollback-mensagem.md`).
- **Conteúdo:** uma ou mais destas subseções, com itens iniciados por `- `: `### Adicionado`, `### Alterado`,
  `### Corrigido`, `### Segurança`, `### Removido`.
- **Texto:** escrito para o usuário do Hub, porque vira o modal **Novidades da versão**.

```markdown
### Corrigido
- **Rollback**: a mensagem de sucesso sumia na hora. Agora fica na tela.
```

`npm run changelog:check` confere o formato (o CI também). No PR de release, depois de subir a versão no `package.json`,
`npm run changelog:release` reúne tudo no `CHANGELOG.md`, junto com o que estiver em `[Não lançado]`, e apaga os arquivos.
Este README é ignorado.
