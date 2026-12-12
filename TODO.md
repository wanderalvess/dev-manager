# Tarefas pendentes

## Rotina 814 (WTA) + atualização de dependências

**Status: implementado e testado com um WTA simulado** (botão "Rotina 814" em Rotinas → `RoutineDependenciesModal`; lógica em `services/routines/RoutineDependenciesService`, com testes; confirmação antes de atualizar; Ajuda e CHANGELOG). **Falta validar contra o WTA real** (login/cookie `suukie`, o 200 vazio do `database/update` e a reconsulta de `versaoAtual`).

Adicionar no catálogo de Rotinas uma opção para acessar/abrir a **rotina 814 (WTA)** e
**atualizar os objetos de banco que impedem a rotina de abrir**.

Contexto: ao abrir a 814, o WinThor exibe o aviso "É necessário atualizar as rotinas abaixo"
(PCINF000), listando as dependências com versão mínima:

| Versão mínima | Opção/Objeto de banco | Descrição |
|---|---|---|
| 03.00.03.000 | `LOGISTICA` | Pacote para regras logísticas (LOGISTICA) |
| 02.01.01.000 | `PERMISSAO_ACESSO.930` | Criação/Exclusão Permissão de Acesso (rotina 530) |

Ideias:
- Atalho/botão para a 814 na tela de Rotinas (hoje a busca por "930" só acha `PCSIS930.PC`,
  que é o binário local, não o objeto de banco `PERMISSAO_ACESSO.930`).
- Detectar objetos faltantes/desatualizados (pacote `LOGISTICA`, `PERMISSAO_ACESSO.930`) no
  banco Karaf (WTA) e oferecer "Atualizar dependências", equivalente ao botão do PCINF000.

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
  indicam o que precisa ser atualizado. Usar para listar pendências da 814 (`LOGISTICA`,
  `PERMISSAO_ACESSO.930`) e disparar a atualização.
### Endpoint de atualização (botão "Atualizar dependências")

`POST http://localhost:8889/winthor/ferramenta/servidor/v1/database/update?versao-winthor=Latest`

- `Content-Type: application/json`; corpo = o objeto retornado pelo `migrations/search`
  (a UI adiciona `"$selected": false`, provavelmente descartável), um objeto por requisição:

```json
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
```

- Resposta: `200 OK` com corpo vazio (`Content-Length: 0`).
- Autenticação: cookie `suukie` (JWT emitido pelo WTA, expira em ~4h). Não gravar o valor no repo;
  o app deve obtê-lo no login do WTA.
- Referer da UI: `http://localhost:8889/814/` (rotina 814).
- A confirmar: se o 200 vazio significa sucesso síncrono; reconsultar `migrations/search` depois
  para validar que `versaoAtual` mudou.
