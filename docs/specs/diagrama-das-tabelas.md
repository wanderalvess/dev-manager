# Diagrama das tabelas ligadas

- **Issue:** a criar
- **Estado:** Em andamento
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Para saber como duas tabelas se ligam era preciso abrir a descrição de cada uma e comparar as colunas de cabeça. No WinThor é pior: tabelas centrais, como `PCPEDC` e `PCPEDI`, não têm chave estrangeira declarada, e um diagrama comum não mostraria ligação nenhuma.

## Escopo

**Entra:**

- Diagrama a partir de uma tabela, com as tabelas para as quais ela aponta e as que apontam para ela.
- Ligações deduzidas pelo nome da coluna, com linha tracejada, separadas das que o banco declara.
- Acrescentar e tirar vizinhas, arrastar, aproximar e recomeçar de outra tabela.
- Gerar um SELECT com JOIN, salvar como imagem e copiar em Mermaid.

**Não entra:**

- Diagrama do schema inteiro: são milhares de tabelas, e o desenho não seria legível.
- Alterar o banco pelo diagrama.
- Guardar o desenho para abrir depois.

## Como vai funcionar

O botão direito numa tabela abre **Diagrama das tabelas ligadas**. A tabela fica no meio, as que ela referencia à direita e as que a usam à esquerda. A primeira tela traz até seis de cada lado: primeiro as chaves declaradas, depois as maiores. As vazias ficam só na lista.

Clicar numa tabela mostra as vizinhas dela ao lado, e marcar uma a põe no desenho. O limite é de 40 tabelas.

Cada caixa mostra a chave primária e as colunas que participam das ligações. "Todas as colunas" mostra até 40 por tabela.

A dedução é a mesma que a grade usa para abrir o registro ligado. No diagrama entra só a tabela mais provável de cada coluna.

O SELECT parte da tabela inicial e usa LEFT JOIN. Ele abre no editor, sem executar. Ligações que não couberam na junção e tabelas soltas aparecem em comentário.

## Riscos

- Uma ligação deduzida pode estar errada. Por isso ela é tracejada, e o SELECT avisa quando usa uma.
- As colunas são lidas de três em três tabelas, para não ocupar as conexões do banco.
