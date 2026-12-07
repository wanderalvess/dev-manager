# Tarefas pendentes

## Rotina 814 (WTA) + atualização de dependências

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
