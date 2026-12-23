/**
 * Bundle do WTA que falhou na subida por não achar uma classe de outro módulo: as versões instaladas não combinam. É um
 * achado a mais, não a causa do login fora do ar: sem os módulos antigos o login também travou, e o mesmo WTA já subiu com
 * os dois (decisão 0004). Por isso não troca o título nem tira o botão de reiniciar.
 */
import type { InfrContainerCheck } from './infrEnvCheck';

/** O que a sonda procura no log (grep -E): a classe que faltou e o contexto que não foi criado. */
export const CLASS_FAILURE_GREP = 'ClassNotFoundException: .* not found by |Unable to create application context for ';

export interface InfrClassFailure {
  bundle: string;
  missingClass: string;
  detail: string;
}

/**
 * Primeira classe que faltou na subida atual. Só conta quando o contexto do mesmo bundle também falhou: classe opcional
 * ausente aparece no log de um Karaf saudável.
 */
export function classFailure(c: InfrContainerCheck): InfrClassFailure | undefined {
  const since = c.startedAt ? Date.parse(c.startedAt) : NaN;
  const lines = (c.classErrors ?? []).filter((l) => !Number.isFinite(since) || Date.parse(/^(\S+)\s/.exec(l)?.[1] ?? '') >= since);
  const failed = new Set(lines.map((l) => /Unable to create application context for \[([^\]]+)\]/.exec(l)?.[1]).filter(Boolean));
  for (const l of lines) {
    const m = /ClassNotFoundException: (\S+) not found by (\S+) \[\d+\]/.exec(l);
    if (m && failed.has(m[2]))
      return {
        bundle: m[2],
        missingClass: m[1],
        detail: `O bundle ${m[2]} não achou a classe ${m[1]}, que vem de outro módulo. Costuma ser a versão antiga dele, da base da imagem, instalada junto com a nova ("bundle:list | grep ${m[2]}" no console do Karaf mostra as duas). Sozinho, isso não explica o login fora do ar.`
      };
  }
  return undefined;
}
