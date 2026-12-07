# Plano de teste: DDWMISSI-T1612 (planos de pagamento por cobrança, pdvsync)

Para executar depois (Gemini ou outro assistente), na máquina do WinThor.
Não altera dados no WinThor: só leitura (GET e SELECT).

## Ambiente
- WinThor/WTA: `http://localhost:8889` (na máquina do WinThor). Pela rede: `http://<IP-DO-SERVIDOR-DE-TESTE>:8889`.
- Oracle 11g: `<IP-DO-SERVIDOR-DE-TESTE>:1521`, serviço `orcl`, usuário de teste (guardado fora deste arquivo). Requer Instant Client 64 bits em modo Thick.
- Login de teste: `POST /winthor/autenticacao/v1/login` com `login` e `senha` do usuário de teste (guardados fora deste arquivo).

## Passo 1: cobrança com nível de venda zero (Oracle)
Consulta somente leitura:
```sql
SELECT codcob, nivelvenda, prazomaximovenda, exportarecf
FROM pccob
WHERE codcob = '399';
```
Esperado: 1 linha, `NIVELVENDA = 0`, `EXPORTARECF = S`. Último resultado: `399 | 0 | 35 | S`.

## Passo 2: consulta de planos pelo pdvsync (API)
1. Autenticar (login acima) e guardar o `accessToken` só na sessão.
2. `GET /winthor/cliente/v1/payments/pdvsync` com os cabeçalhos:
   - `cpfCnpj`: CPF/CNPJ de um cliente de teste da cobrança 399
   - `idRetaguardaLoja`: código da filial (testado com `1`)
   - `Authorization: Bearer <accessToken>`
3. Esperado: HTTP 200, JSON com `success: true`, `hasNext`, `message` e `data`. Último resultado: 200, 18 itens.
   - Rota nova `/winthor/integracao/cliente/v1/payments/pdvsync` deu 404 neste servidor: não usar.

## Passo 3: prazo do plano (Oracle)
```sql
SELECT codplpag, numdias, usaplpagautoservico
FROM pcplpag
WHERE codplpag = 19;
```
Esperado: `NUMDIAS` menor ou igual a `PRAZOMAXIMOVENDA` da cobrança (35). Último resultado: `19 | 10 | S`.

## Evidências
- Sessão no Hub: "Simulação T1612 - planos de pagamento (pdvsync)", em Evidências.
- Já há: prova de SQL no passo 1; prova de API e prova de SQL no passo 2.
- Falta: print ou vídeo de cada passo (tela do WinThor), conferência de blocos duplicados e o resultado de cada passo (Aprovado ou Reprovado).

## Critério de aprovação
- Passo 1 aprovado se `NIVELVENDA = 0`.
- Passo 2 aprovado se a API responde 200 e `data` existe, e o plano retornado tem prazo menor ou igual ao da cobrança.
