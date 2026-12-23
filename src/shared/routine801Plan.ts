import { satisfiesSpec } from './infrFeatureDependencies';
import { BLOCKED_STATUS, compareVersions } from './infrVersionManifest';
import { isReleased, type InstallCheck, type InstalledFeature } from './routine801Services';
import type { XmlFeature } from './infrFeatureXml';
import type { Routine801Feature } from './types';

export type { InstalledFeature, InstallCheck };

export interface Routine801PlanItem {
  feature: Routine801Feature;
  instalada?: string;
  /** Quem exigiu; ausente nos itens que a pessoa escolheu */
  requiredBy?: string;
}

export type DependencySituation = 'ok' | 'along' | 'bundled' | 'conflict' | 'unknown';

export interface Routine801DependencyCheck {
  item: string;
  nome: string;
  /** Faixa exigida; vazia = qualquer versão */
  faixa: string;
  situation: DependencySituation;
  versao?: string;
  /** Por que impede ou não deu para conferir */
  detail?: string;
}

export interface Routine801Plan {
  /** Na ordem de instalar: a dependência vem antes de quem a exige */
  items: Routine801PlanItem[];
  checks: Routine801DependencyCheck[];
  /** Impedem a instalação */
  conflicts: string[];
  /** O que o Hub não conseguiu conferir: pede confirmação própria */
  unverified: string[];
}

export interface Routine801PlanRequest {
  items: InstalledFeature[];
  serverUrl?: string;
}

export interface Routine801VerifyRequest extends Routine801PlanRequest {
  /** Bundles com problema antes de instalar, para não culpar a instalação pelo que já estava assim */
  brokenBefore?: string[];
}

export interface Routine801InstalledResult {
  /** null: não deu para ler, e `reason` diz por quê */
  installed: InstalledFeature[] | null;
  reason?: string;
}

export interface Routine801PlanResult extends Routine801Plan {
  brokenBundles: string[];
}

export interface Routine801VerifyResult {
  checks: InstallCheck[];
  /** Bundles que ficaram com problema depois da instalação */
  newBroken: string[];
  bundlesChecked: boolean;
}

/** O `features.xml` que define a feature: as features dele e se todos os repositórios que ele puxa foram lidos. */
export interface FeatureSource {
  feature: XmlFeature;
  siblings: XmlFeature[];
  complete: boolean;
}

export interface PlanInput {
  requested: Routine801Feature[];
  catalog: Routine801Feature[];
  installed: InstalledFeature[] | null;
  /** Fonte da feature nesta versão; undefined quando o XML não pôde ser lido */
  source: (nome: string, versao: string) => Promise<FeatureSource | undefined>;
  /** Features dos XML dos instalados, para achar quem a versão nova deixaria sem atender; null se não deu para ler */
  installedXml: XmlFeature[] | null;
}

const MAX_ITEMS = 60;
const isOwn = (nome: string) => /^winthor-/.test(nome);
const accepts = (versao: string, faixa: string) => !faixa || satisfiesSpec(versao, faixa) !== false;
const rangeText = (faixa: string) => (faixa ? `a versão ${faixa}` : 'qualquer versão');

/**
 * Monta o plano de instalação da 801: o que foi pedido, o que precisa ir junto e o que impede. A fonte das exigências é o
 * `features.xml`; exigência entre pacotes (MANIFEST dos jars) não aparece aqui, por isso a conferência depois de instalar.
 */
export async function buildRoutine801Plan({ requested, catalog, installed, source, installedXml }: PlanInput): Promise<Routine801Plan> {
  const plan: Routine801Plan = { items: [], checks: [], conflicts: [], unverified: [] };
  const chosen = new Map(requested.map((f) => [f.nome, f]));
  const visited = new Set<string>();
  const versionsOf = (nome: string) => (installed ?? []).filter((f) => f.nome === nome).map((f) => f.versao).sort((a, b) => compareVersions(b, a));
  const add = (list: string[], text: string) => {
    if (!list.includes(text)) list.push(text);
  };

  if (!installed) add(plan.unverified, 'Não deu para ler o que está instalado no Karaf.');

  /** Versão do catálogo que atende, sem rebaixar a instalada nem trocar uma liberada por homologação. */
  const pick = (nome: string, faixa: string): { feature?: Routine801Feature; why?: string } => {
    const current = versionsOf(nome)[0];
    const offers = catalog
      .filter((f) => f.nome === nome && !BLOCKED_STATUS.has(String(f.status).toUpperCase()) && accepts(f.versao, faixa))
      .sort((a, b) => compareVersions(b.versao, a.versao));
    if (offers.length === 0) return { why: `o catálogo da 801 não tem ${rangeText(faixa)}` };
    const usable = current ? offers.filter((f) => compareVersions(f.versao, current) > 0) : offers;
    if (usable.length === 0) return { why: `só atende uma versão menor que a instalada (${current})` };
    const released = usable.find(isReleased);
    if (released) return { feature: released };
    const currentReleased = current && catalog.some((f) => f.nome === nome && f.versao === current && isReleased(f));
    if (currentReleased) return { why: `só atende uma versão em homologação, e a instalada (${current}) é liberada` };
    return { feature: usable[0] };
  };

  const visit = async (feature: Routine801Feature, requiredBy?: string): Promise<void> => {
    if (visited.has(feature.nome)) return;
    visited.add(feature.nome);
    if (visited.size > MAX_ITEMS) {
      add(plan.unverified, `O plano passou de ${MAX_ITEMS} serviços: o restante das dependências não foi conferido.`);
      return;
    }
    const label = `${feature.nome} ${feature.versao}`;
    const found = await source(feature.nome, feature.versao);
    if (!found) add(plan.unverified, `Dependências de ${label}: o features.xml não pôde ser lido.`);

    for (const dep of found?.feature.dependencies ?? []) {
      const faixa = dep.range ?? '';
      const check = (situation: DependencySituation, versao?: string, detail?: string) =>
        plan.checks.push({ item: feature.nome, nome: dep.name, faixa, situation, ...(versao ? { versao } : {}), ...(detail ? { detail } : {}) });

      const planned = chosen.get(dep.name);
      if (planned) {
        if (accepts(planned.versao, faixa)) {
          check('along', planned.versao);
          await visit(planned, undefined);
        } else {
          check('conflict', planned.versao, `o plano leva a ${planned.versao}`);
          add(plan.conflicts, `${label} exige ${dep.name} ${faixa}, mas o plano leva a ${planned.versao}.`);
        }
        continue;
      }
      const current = versionsOf(dep.name).find((v) => accepts(v, faixa));
      if (current) {
        check('ok', current);
        continue;
      }
      const sibling = found?.siblings.find((s) => s.name === dep.name && accepts(s.version, faixa));
      if (sibling) {
        check('bundled', sibling.version);
        continue;
      }
      if (!installed) {
        check('unknown', undefined, 'sem a lista de instalados');
        continue;
      }
      if (!isOwn(dep.name)) {
        // Biblioteca de terceiros: quem a traz é o próprio Karaf, fora do catálogo da 801
        check('unknown', undefined, 'biblioteca que o Karaf resolve');
        continue;
      }
      const option = pick(dep.name, faixa);
      if (option.feature) {
        chosen.set(dep.name, option.feature);
        check('along', option.feature.versao);
        await visit(option.feature, feature.nome);
      } else if (!found?.complete) {
        check('unknown', undefined, option.why);
        add(plan.unverified, `${label} exige ${dep.name} (${rangeText(faixa)}): nem todos os repositórios puderam ser lidos.`);
      } else {
        const now = versionsOf(dep.name)[0];
        check('conflict', now, option.why);
        add(plan.conflicts, `${label} exige ${dep.name} (${rangeText(faixa)}), ${now ? `e a instalada é ${now}` : 'que não está instalado'}: ${option.why}.`);
      }
    }
    const instalada = versionsOf(feature.nome)[0] ?? (feature.comando === 'UPDATE' ? feature.versaoAnterior : undefined);
    plan.items.push({ feature, ...(instalada ? { instalada } : {}), ...(requiredBy ? { requiredBy } : {}) });
  };

  for (const f of requested) await visit(f);

  // Uma dependência escolhida cedo pode não servir a uma exigência que só apareceu depois; e quem já está instalado?
  const isInstalled = new Set((installed ?? []).map((f) => `${f.nome}@${f.versao}`));
  const updating = plan.items.filter((i) => i.instalada);
  if (updating.length > 0 && installed && !installedXml) add(plan.unverified, 'Não deu para conferir quais serviços instalados dependem das versões novas.');
  const seen = new Set<string>();
  for (const x of installedXml ?? []) {
    if (chosen.has(x.name) || !isInstalled.has(`${x.name}@${x.version}`)) continue;
    for (const dep of x.dependencies) {
      const item = plan.items.find((i) => i.feature.nome === dep.name);
      const key = `${x.name}@${x.version}>${dep.name}`;
      if (!item || !dep.range || seen.has(key) || accepts(item.feature.versao, dep.range)) continue;
      seen.add(key);
      add(plan.conflicts, `${x.name} ${x.version}, já instalado, exige ${dep.name} ${dep.range} e deixaria de ser atendido pela ${item.feature.versao}.`);
    }
  }
  return plan;
}
