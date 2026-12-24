# Instalar o WinThor pelo assistente do ambiente local

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Em andamento; falta validar numa máquina limpa e com a infraestrutura
- **Autor:** a definir
- **Módulos:** Ambiente WinThor (modo local)
- **Decisões relacionadas:** [0006](../decisions/0006-ambiente-winthor-local-no-windows.md). Spec irmã:
  [abertura-de-rotina](abertura-de-rotina.md)

## Problema

O assistente do ambiente local instala o WTA e o WSH, mas trata o WinThor desktop como instalação por chamado e só diz
"confira você". Sem ele, a máquina tem o ambiente no ar e não abre rotina nenhuma.

Um pacote real analisado em 2026-12-24 tem 11 GB extraídos: 5,5 GB são `Spool` e só 134 MB são o menu e as bibliotecas.

Hoje o time compartilha a pasta do WinThor entre si e abre um chamado só para a infraestrutura **ativar** a instalação.

## Escopo

**Entra:** etapa WinThor no assistente local, depois do WTA; cópia do menu e das bibliotecas a partir de um pacote que a
pessoa escolhe; `Winthor.ini`; conferência do Oracle Client de 32 bits; WinThor Start; pasta das rotinas nas Configurações.

**Não entra:** a ativação, que continua com a infraestrutura; WinThor em container (o menu é um programa Windows
com telas), instalar o Oracle Client, gerar o `Winthor.ini` (o formato é codificado) e distribuir arquivos do WinThor
junto com o Hub.

## Como vai funcionar

1. **Pacote.** A pessoa escolhe um `.zip` ou uma pasta, inclusive de rede. O Hub lê o índice, acha `Prod\PCINF000.EXE` e
   `Prod\Lib` e recusa o pacote sem eles, dizendo o que faltou.
2. **O que copiar.** Padrão: menu e bibliotecas. Opcional: as rotinas do pacote, se houver espaço no disco.
   Nunca copia `Spool`, cópias antigas (`.old`, `.bak`, `-backup`), arquivos soltos na raiz nem preferências de usuário.
3. **Conexão.** Usa o `Winthor.ini` do pacote ou outro que a pessoa indicar. O Hub não mostra nem registra o conteúdo.
4. **Oracle Client.** Procura a `oci.dll` e confere se é de 32 bits. Sem ela, avisa e deixa instalar, mas não dá como pronto.
5. **WinThor Start.** O botão abre no navegador o instalador publicado pelo WTA local; a pessoa baixa e conclui.
6. **Conferência.** Confere tamanho e CRC do que saiu do zip, o WinThor Start na porta 9195 e preenche a pasta das
   rotinas nas Configurações, se ela estiver vazia ou não existir.
7. **Ativação.** Com os arquivos no lugar, a etapa fica como "Falta ativar" e mostra um texto pronto para copiar no
   chamado. Só passa a "Pronto" quando a pessoa marca "Já foi ativado": o Hub não abre o chamado nem confere a ativação.

**Destino.** Sempre `C:\Winthor`: o menu tem caminhos fixos para `C:\WinThor\Spool`.

**Pasta que já existe.** Nada é apagado. Arquivo que falta entra; menu ou biblioteca diferente é trocado com cópia
`.bak`; `Winthor.ini`, rotinas e `Spool` ficam como estão. A lista do que muda aparece antes de confirmar.

**Falha no meio.** A etapa para, diz qual arquivo falhou e pode ser retomada. Arquivo em uso pede para fechar o WinThor.

**Segurança.** O zip só pode gravar dentro de `C:\Winthor` (caminho com `..` ou absoluto é recusado).

## Como saber que está pronto

- [x] Testes: pacote sem menu, zip com caminho malicioso, disco cheio, pasta existente e arquivo em uso.
- [x] Uma `C:\Winthor` existente mantém rotinas, `Winthor.ini` e `Spool`.
- [x] `oci.dll` de 64 bits não é aceita como cliente do menu.
- [x] O conteúdo do `Winthor.ini` não aparece na tela nem em log.
- [ ] Numa máquina limpa, o menu abre e uma rotina abre pelo Hub.

## A confirmar

- O que a infraestrutura faz na ativação (Oracle Client, `Winthor.ini`, licença ou cadastro da máquina) e como o Hub
  pode conferir que ela foi feita. Disso depende se os passos 3 a 5 são do Hub ou do chamado.
- Se o `Winthor.ini` de uma máquina funciona em outra com o mesmo banco.
- Se o menu precisa de bibliotecas registradas no Windows, como a `midas.dll`.
- Se criar `C:\Winthor` exige o Hub como administrador.
