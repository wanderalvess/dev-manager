# Tarefas pendentes

## Rotina 814 (WTA) + atualização de dependências

**Status: implementado e testado com um WTA simulado** (aba "Objetos de banco (814)" em Rotinas → `WtaObjectsArea`; lógica em `services/routines/RoutineDependenciesService`). A consulta foi conferida no WTA real; **falta validar a atualização**.

No aviso "É necessário atualizar as rotinas abaixo" (PCINF000), "Rotina : 814 (WTA)" é onde os objetos são atualizados;
quem os exige é a rotina que está sendo aberta. A lista vem do `.DEP` dela (XML; `shared/routineRequirements`):

- `rotinaDep` = nome do objeto e `opcao` 0: objeto do WTA, com a versão mínima em `versao`.
- `rotinaDep` = `PCINFTAB.PC` etc.: opção de rotina antiga. O WTA não informa (fica em `PCVERSAOBD`, no Oracle).
- Dentro do `.PC` o `.DEP` é protegido por senha. O Hub usa a cópia que o WinThor deixa em `C:\WinThor\Spool\Executaveis`
  (`main/utils/routineDepFile`) e confere pelo CRC do índice do zip que ela é da versão instalada.

Pendente:
- Conferir também as opções de rotinas antigas (`PCVERSAOBD`).

### API de migrations (descoberta)

`GET http://localhost:8889/winthor/ferramenta/servidor/v1/migrations/search?versao-winthor=Latest&nome=930&page=0&size=25`

Exemplo de resposta para `nome=930`:

```json
[
  {
    "nome": "PERMISSAO_ACESSO.930",
    "descricao": "Permissão rotina 930",
    "tipo": "PERMISSAO_ACESSO",
    "versao": "2.1.01.000",
    "versaoAtual": "00.00.00.000",
    "data": "2022-07-19T08:01:51.738",
    "status": "APROVADO",
    "updatable": true
  }
]
```

- `versao` (disponível) vs `versaoAtual` (instalada, `00.00.00.000` = não instalado) e `updatable`
  indicam o que precisa ser atualizado.

### Endpoint de atualização (botão "Atualizar dependências")

`POST http://localhost:8889/winthor/ferramenta/servidor/v1/database/update?versao-winthor=Latest`

- `Content-Type: application/json`; corpo = uma **lista com um item**, o objeto retornado pelo
  `migrations/search` (a UI adiciona `"$selected": false`, descartável). Com o objeto solto o WTA responde 400
  (`Cannot deserialize instance of java.util.ArrayList`). Na recusa, o motivo vem em `detailedMessage` e `details[]`:

```json
[{
  "nome": "PERMISSAO_ACESSO.930",
  "descricao": "Permissão rotina 930",
  "tipo": "PERMISSAO_ACESSO",
  "versao": "2.1.01.000",
  "versaoAtual": "00.00.00.000",
  "data": "2022-07-19T08:01:51.738",
  "status": "APROVADO",
  "updatable": true
}]
```

- Resposta: `200 OK` com corpo vazio (`Content-Length: 0`).
- Autenticação: cookie `suukie` (JWT emitido pelo WTA, expira em ~4h). Não gravar o valor no repo;
  o app deve obtê-lo no login do WTA.
- Referer da UI: `http://localhost:8889/814/` (rotina 814).
- A confirmar: se o 200 vazio significa sucesso síncrono. O Hub reconsulta `migrations/search` logo depois e conta como
  falha se `versaoAtual` não mudou.
