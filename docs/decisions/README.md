# Registro de decisões

Decisões de produto e arquitetura, uma por arquivo, numeradas e datadas (`NNNN-titulo.md`). Uma decisão explica **por que**
um caminho foi escolhido; o que será construído fica na [spec](../specs/README.md).

## Registrar

1. Copie o [_modelo.md](_modelo.md) com o próximo número livre e acrescente a linha na tabela.
2. Se outro PR usar o mesmo número, quem for mesclado por último renumera o seu.
3. Decisão aceita não é reescrita. Mudou de ideia? Crie outra e marque a antiga como **Substituída por NNNN**. Atualizar
   implementação, validação e links é permitido.

Três informações separadas:

- **Estado:** Proposta, Aceita, Substituída por NNNN ou Descartada. O aceite é o merge do PR, feito ou pedido pelo mantenedor.
- **Implementação:** não iniciada, parcial ou feita.
- **Validação:** pendente, simulada (só com dublês), parcial ou real.

## Decisões

| Nº | Data | Decisão | Estado | Implementação | Validação |
|----|------|---------|--------|---------------|-----------|
| [0001](0001-medir-adocao-e-impacto.md) | 2026-10-17 | Medir adoção e impacto do Hub Manager (Dev e QA) | Aceita | parcial (épico #11 aberto) | não registrada |
| [0002](0002-divergencia-de-versao-osgi-guiada.md) | 2026-10-22 | Divergência de versão OSGi: o operador decide e confirma | Aceita | feita | não registrada |
| [0003](0003-rastreio-de-integracao-ponta-a-ponta.md) | 2026-10-25 | Rastreio de Integração ponta a ponta (WinThor → WSH → CH → PDV) | Proposta | parcial; **rever o estado** | pendente |
| [0004](0004-ambientes-winthor-infr-docker.md) | 2026-11-04 | Ambientes WinThor (INFR-Docker): criar, verificar e diagnosticar pelo Hub | Aceita | feita | parcial |
| [0005](0005-console-do-container.md) | 2026-12-09 | Console do container: texto livre só no Electron; servidor e MCP só leitura do catálogo | Aceita | feita | não registrada |
| [0006](0006-ambiente-winthor-local-no-windows.md) | 2026-12-09 | Ambiente WinThor em dois modos: containers e local no Windows | Aceita | feita | parcial; instalação sem telas nunca executada |
| [0007](0007-lynn-como-ia-do-hub-e-mcp-no-servidor.md) | 2026-12-11 | LYNN como IA do Hub e MCP do Hub no servidor para o Garden | Aceita | parte 1 em andamento; parte 2 não iniciada | pendente |
| [0008](0008-rotinas-pelo-azure-devops.md) | 2026-12-17 | Rotinas pelo Azure DevOps (versão liberada) como alternativa à CCW | Aceita | feita | simulada; falta o Azure real |
| [0009](0009-documentacao-do-codigo-pelo-openwiki.md) | 2026-12-18 | Documentação do código vem do OpenWiki da esteira; mapeamento próprio vira plano B | Aceita | feita | simulada; falta uma pasta da esteira |
| [0010](0010-servidores-rdp-com-login-salvo.md) | 2026-12-20 | Servidores (RDP): `.rdp` com reconexão automática e senha só no cofre do Windows por 30 s | Aceita | feita | simulada; falta um servidor real |
| [0011](0011-perfil-de-trabalho-e-baixar-tudo.md) | 2026-12-20 | Perfil de trabalho (QA, rotina, serviço) como receita que orquestra serviços existentes | Aceita | parcial | pendente |
| [0012](0012-analise-de-cobertura-de-testes.md) | 2026-12-20 | Análise de cobertura (issue × casos do Zephyr) no Hub, com matriz e PDF; a IA propõe e o QA decide | Proposta | não iniciada; falta o prompt do Gem | pendente |
| [0013](0013-servidores-rdp-sessao-embutida.md) | 2026-12-21 | Servidores (RDP): sessões embutidas em abas por um auxiliar nativo compilado na máquina; mstsc como alternativa | Aceita | feita | parcial; falta sessão conectada |
| [0014](0014-casos-e-ciclos-do-zephyr-pelo-mcp.md) | 2026-12-22 | Casos e ciclos do Zephyr pelo servidor MCP, sem IA no meio; a autorização é a do servidor | Aceita | feita | simulada; falta o Zephyr real |
| [0015](0015-processo-para-varias-pessoas.md) | 2026-12-22 | Spec antes do código e responsável por módulo | Aceita; item 2 substituído pela 0016 | parcial | pendente |
| [0016](0016-spec-como-registro.md) | 2026-12-23 | Spec é registro e não espera aceite | Aceita | feita | pendente |
