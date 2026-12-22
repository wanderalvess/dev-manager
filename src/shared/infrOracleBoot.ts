/**
 * Erro do Oracle na subida do WTA que explica os bundles travados: o pool não abre, os contextos Spring esperam serviços que
 * dependem dele e, passado o tempo limite, ficam quebrados mesmo que o banco volte. O que fazer muda com o tipo: banco ainda
 * abrindo se resolve reiniciando o WTA; usuário ou host errado, não.
 */
import type { InfrContainerCheck } from './infrEnvCheck';

export type OracleBootKind = 'opening' | 'login' | 'host';

export interface OracleBootFailure {
  kind: OracleBootKind;
  /** A linha do log, sem a hora do docker */
  line: string;
  title: string;
  /** O que fazer, em frases completas */
  next: string;
}

/**
 * O que a sonda procura no log (grep -E). "Falha ao criar Pool" e "Connection refused" sozinhos ficam de fora: o primeiro
 * também sai com senha errada, o segundo também vem de outros serviços.
 */
export const ORACLE_BOOT_GREP = 'Network Adapter could not establish|Unknown host specified|ORA-(12505|12514|12526|12528|12537|12541|01033|01034|01109|01017|28000|28001)';

const KINDS: { kind: OracleBootKind; pattern: RegExp; title: string; next: string }[] = [
  {
    kind: 'login',
    pattern: /ORA-(?:01017|28000|28001)/,
    title: 'O Oracle recusou o usuário do WTA',
    next: 'Reiniciar o WTA não resolve: confira o usuário e a senha do banco no wta.env (senha errada, expirada ou conta bloqueada), corrija e só então suba o WTA de novo.'
  },
  {
    kind: 'host',
    pattern: /Unknown host specified/i,
    title: 'O WTA não encontra o host do Oracle',
    next: 'Reiniciar o WTA não resolve: confira o DB_HOST do wta.env e se o container do Oracle está na mesma rede do Docker.'
  },
  {
    kind: 'opening',
    pattern: /Network Adapter could not establish|ORA-(?:12505|12514|12526|12528|12537|12541|01033|01034|01109)/i,
    title: 'O WTA subiu antes do Oracle aceitar conexões',
    next: 'Confira que o Oracle está no ar e saudável e então reinicie o WTA. Se repetir com o banco aberto, a porta ou o serviço do banco no wta.env está errado.'
  }
];

const timeOf = (line: string) => Date.parse(/^(\S+)\s/.exec(line)?.[1] ?? '');

/** Primeiro erro do Oracle na subida atual do WTA, antes de os bundles estourarem o tempo (depois disso não é a causa). */
export function oracleBootFailure(c: InfrContainerCheck): OracleBootFailure | undefined {
  const since = c.startedAt ? Date.parse(c.startedAt) : NaN;
  const timeouts = (c.stuck ?? []).filter((l) => /has timed out waiting/.test(l)).map(timeOf).filter(Number.isFinite);
  const until = timeouts.length ? Math.max(...timeouts) : NaN;
  for (const raw of c.dbErrors ?? []) {
    const at = timeOf(raw);
    if (Number.isFinite(since) && !(at >= since)) continue;
    if (Number.isFinite(until) && at > until) continue;
    const found = KINDS.find((k) => k.pattern.test(raw));
    if (found) return { kind: found.kind, title: found.title, next: found.next, line: raw.replace(/^\S+\s+/, '').trim() };
  }
  return undefined;
}
