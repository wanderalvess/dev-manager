/**
 * Bundle do WTA que falhou na subida por não achar uma classe de outro módulo: as versões instaladas não combinam. Os
 * outros bundles estouram o tempo esperando o serviço dele, então esta é a causa, e reiniciar o WTA repete a falha.
 */
import type { InfrContainerCheck } from './infrEnvCheck';

/** O que a sonda procura no log (grep -E): a classe que faltou e o contexto que não foi criado. */
export const CLASS_FAILURE_GREP = 'ClassNotFoundException: .* not found by |Unable to create application context for ';

export interface InfrClassFailure {
  bundle: string;
  missingClass: string;
  title: string;
  detail: string;
  next: string;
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
        title: 'Módulos do WTA com versões que não combinam',
        detail: `O bundle ${m[2]} não subiu porque não achou a classe ${m[1]}, que vem de outro módulo.`,
        next: `Reiniciar o WTA não resolve. O mais comum é a versão antiga do módulo, que vem na base da imagem, ter ficado instalada junto com a nova: confira no console do Karaf com "bundle:list | grep ${m[2]}". Se aparecerem duas versões, a imagem precisa ser refeita sem a antiga.`
      };
  }
  return undefined;
}
