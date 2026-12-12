/**
 * Pré-checagem de um ambiente que já existe, antes de ligar o WTA (InfrStartEnvService): um WTA com DB_USER ou DB_PASSWORD
 * vazios sai com código 1 no validate_env do entrypoint, e um DB_HOST que não resolve ou um serviço que o listener não
 * conhece só aparece minutos depois, como "Falha ao criar Pool de Conexões". Aqui a parte pura: o roteiro que coleta e a
 * leitura da saída. Nunca lê nem mostra valor de senha: das variáveis do banco sai só "definida" ou "vazia"; o valor só
 * vem para DB_HOST e para o nome do serviço, que não são segredo.
 * Os nomes das variáveis vêm do entrypoint.sh do INFR-Docker lido em 2026-12-08 (suposição documentada, como no ADR 0004).
 */

export const REQUIRED_DB_VARS = ['DB_USER', 'DB_PASSWORD', 'DB_HOST'] as const;
/** Variáveis que podem nomear o serviço/SID no listener; a primeira definida vale */
export const SERVICE_VARS = ['DB_SERVICE', 'DB_SID', 'DB_NAME'] as const;

const SAFE_VALUE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SAFE_CONTAINER = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

export type StartCheckStatus = 'ok' | 'warn' | 'block';

export interface StartCheckItem {
  id: 'variaveis' | 'host' | 'servico';
  status: StartCheckStatus;
  title: string;
  detail: string;
}

/**
 * Roteiro (bash, na distro) que imprime `@@env` com `VAR definida|vazia` (e `VALUE VAR valor` para host e serviço), e
 * `@@resolve` e `@@listener` com o resultado das conferências dentro do container do Oracle. Mande em base64: tem `$`.
 */
export function startPreflightScript(wta: string, oracle: string): string {
  if (!SAFE_CONTAINER.test(wta) || !SAFE_CONTAINER.test(oracle)) return 'echo invalid-name';
  const awk =
    '/^DB_[A-Z_]+=/ { v = substr($0, length($1) + 2); print $1, (length(v) > 0 ? "definida" : "vazia"); ' +
    'if ($1 == "DB_HOST" || $1 == "DB_SERVICE" || $1 == "DB_SID" || $1 == "DB_NAME") print "VALUE", $1, v }';
  const inside =
    'export ORACLE_HOME="${ORACLE_HOME:-/u01/app/oracle/product/11.2.0/xe}"; export PATH="$ORACLE_HOME/bin:$PATH"; lsnrctl status 2>&1';
  return [
    `envs=$(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' ${wta} 2>/dev/null | awk -F= '${awk}')`,
    "echo '@@env'; echo \"$envs\"",
    'host=$(echo "$envs" | awk \'$1 == "VALUE" && $2 == "DB_HOST" { print $3 }\')',
    `svc=$(echo "$envs" | awk '$1 == "VALUE" && ($2 == "DB_SERVICE" || $2 == "DB_SID" || $2 == "DB_NAME") { print $3; exit }')`,
    "echo '@@resolve'",
    `if [ -z "$host" ]; then echo skip; elif ! docker exec ${oracle} sh -c 'command -v getent >/dev/null' 2>/dev/null; then echo skip; ` +
      `elif docker exec ${oracle} getent ahosts "$host" >/dev/null 2>&1; then echo ok; else echo fail; fi`,
    "echo '@@listener'",
    `if [ -z "$svc" ]; then echo skip; else out=$(docker exec -u oracle ${oracle} bash -c '${inside}' 2>/dev/null); ` +
      `if ! echo "$out" | grep -qi 'Service "'; then echo skip; elif echo "$out" | grep -qiE "Service \\"$svc(\\.[^\\"]*)?\\""; then echo ok; else echo missing; fi; fi`,
    "echo '@@fim'"
  ].join('\n');
}

interface ParsedPreflight {
  /** variável → definida (true) ou vazia (false) */
  vars: Map<string, boolean>;
  host?: string;
  service?: string;
  resolve: 'ok' | 'fail' | 'skip';
  listener: 'ok' | 'missing' | 'skip';
}

function parse(output: string): ParsedPreflight {
  const out: ParsedPreflight = { vars: new Map(), resolve: 'skip', listener: 'skip' };
  let section = '';
  for (const raw of output.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const head = /^@@(\w+)$/.exec(line);
    if (head) {
      section = head[1];
      continue;
    }
    if (!line) continue;
    if (section === 'env') {
      const value = /^VALUE (\S+) (\S+)$/.exec(line);
      if (value) {
        if (value[1] === 'DB_HOST') out.host = value[2];
        else if (!out.service && (SERVICE_VARS as readonly string[]).includes(value[1])) out.service = value[2];
        continue;
      }
      const v = /^(DB_[A-Z_]+) (definida|vazia)$/.exec(line);
      if (v) out.vars.set(v[1], v[2] === 'definida');
    } else if (section === 'resolve' && (line === 'ok' || line === 'fail')) out.resolve = line;
    else if (section === 'listener' && (line === 'ok' || line === 'missing')) out.listener = line;
  }
  return out;
}

/**
 * Lê a saída do roteiro. Sem nenhuma variável DB_ na saída (container que não existe, docker que não respondeu) não há
 * o que concluir e nada bloqueia. Só variável obrigatória ausente ou vazia bloqueia; host que não resolve e serviço que
 * o listener não conhece são avisos, porque a leitura depende do que a imagem do banco traz (getent, lsnrctl).
 */
export function evaluateStartPreflight(output: string): StartCheckItem[] {
  const p = parse(output);
  if (p.vars.size === 0) return [];
  const items: StartCheckItem[] = [];
  const empty = REQUIRED_DB_VARS.filter((name) => p.vars.get(name) !== true);
  if (empty.length)
    items.push({
      id: 'variaveis',
      status: 'block',
      title: 'Variáveis do banco vazias no WTA',
      detail: `${empty.join(', ')} ${empty.length > 1 ? 'estão vazias ou não definidas' : 'está vazia ou não definida'} no container do WTA: o entrypoint sai com código 1 em validate_env. Recrie o container com o wta.env correto da versão.`
    });
  else items.push({ id: 'variaveis', status: 'ok', title: 'Variáveis do banco definidas', detail: `${REQUIRED_DB_VARS.join(', ')} definidas (valores não são lidos).` });

  if (p.resolve === 'fail' && p.host && SAFE_VALUE.test(p.host))
    items.push({
      id: 'host',
      status: 'warn',
      title: 'DB_HOST não resolve na rede do banco',
      detail: `${p.host} não resolve de dentro do container do Oracle do ambiente. Se o WTA subir com "Falha ao criar Pool de Conexões", confira DB_HOST no wta.env e a rede do Docker.`
    });
  if (p.listener === 'missing' && p.service && SAFE_VALUE.test(p.service))
    items.push({
      id: 'servico',
      status: 'warn',
      title: 'Serviço do banco desconhecido do listener',
      detail: `O listener do Oracle não lista o serviço ${p.service}. O WTA pode não conectar (ORA-12514); confira o nome do serviço/SID no wta.env.`
    });
  return items;
}
