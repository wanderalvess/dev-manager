# HTTP MCP com autenticação WTA das Configurações

## Contexto

`http_login_winthor` exige usuário e senha como argumentos, enquanto `http_send_request`
aceita somente token manual para Bearer. Nenhuma das duas tools usa as credenciais WTA
salvas no Hub. Além disso, o login manual usa `localhost:8181` como URL padrão, que pode
não corresponder à URL WTA configurada.

## Desenho aprovado

Adicionar a `http_send_request` um `authMode` opcional com `none`, `bearer` e
`settings-wta`. Se omitido, manter o comportamento atual: token informado significa
Bearer; sem token, chamada sem autenticação. `bearer` exige token; `settings-wta`
rejeita token manual para evitar ambiguidade.

Em `settings-wta`, obter login, senha, token e URL de WTA via `ConfigService`; reutilizar
o fluxo de autenticação existente da Validação de API, que tenta login com a senha
configurada e usa o token salvo como alternativa. A URL de login é derivada de `wtaUrl`
configurada, acrescentando `/winthor/autenticacao/v1/login`. Se nenhuma autenticação
válida puder ser obtida, retornar erro claro e não chamar a API de destino.

Manter o formato do resultado HTTP e as regras existentes de interpolação. Não incluir
segredos nos snapshots da requisição ou na evidência: mascarar Authorization, Cookie,
Set-Cookie e ocorrências do token conhecido nos valores retornados. A autenticação
explícita por token continua disponível e retrocompatível.

## Alternativas consideradas

1. **Autenticação opcional com credenciais salvas em `http_send_request` (escolhida):**
   atende o fluxo numa chamada, sem exigir que o modelo receba senha ou token.
2. Adicionar apenas leitura de credenciais salvas a `http_login_winthor`: ainda exige
   passar token à chamada seguinte e amplia a exposição do segredo.
3. Usar exclusivamente `qa_run_api_scenario`: já usa Configurações e gera relatório,
   mas não resolve o fluxo HTTP direto solicitado.

## Verificação

- Testes unitários cobrem compatibilidade sem `authMode`, Bearer manual, autenticação
  WTA por configurações, fallback para token salvo, falha de autenticação sem chamada
  ao destino e ausência de token nos resultados.
- Atualizar `docs/MCP_TOOLS.md` e a Central de Ajuda com o novo parâmetro e exemplos sem
  credenciais.
- Executar testes direcionados e `npm run build`.
