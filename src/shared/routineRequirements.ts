import type { RoutineRequirement } from './types';
import { isValidMigrationName } from './routineDependencies';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeXml(text: string): string {
  return text
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
      const code = dec ? parseInt(dec, 10) : hex ? parseInt(hex, 16) : 0;
      if (code) return code <= 0x10ffff ? String.fromCodePoint(code) : all;
      return ENTITIES[String(name).toLowerCase()] ?? all;
    })
    .trim();
}

/**
 * Lê o `.DEP` de uma rotina: um XML plano, com um `<Dependencias>` por objeto exigido. É a origem do aviso "É necessário
 * atualizar as rotinas abaixo" do PCINF000. Devolve `null` se o texto não for um `.DEP`.
 */
export function parseRoutineDep(xml: string): RoutineRequirement[] | null {
  if (!/<rotina[\s>]/i.test(xml) || !/<\/rotina>\s*$/i.test(xml)) return null;
  const items: RoutineRequirement[] = [];
  for (const [, block] of xml.matchAll(/<Dependencias>([\s\S]*?)<\/Dependencias>/gi)) {
    const field = (tag: string) => decodeXml(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'i').exec(block)?.[1] ?? '');
    const alvo = field('rotinaDep');
    const versao = field('versao');
    if (alvo && versao) items.push({ alvo, opcao: field('opcao'), versao, descricao: field('descricao') });
  }
  return items;
}

/**
 * Objeto do WTA (rotina 814): `rotinaDep` é o nome do objeto. Os demais (`PCINFTAB.PC`, `PCSIS300.PC`...) são opções de
 * rotinas antigas, que o WTA não conhece.
 */
export function isWtaRequirement(r: RoutineRequirement): boolean {
  return !/\.(pc|exe)$/i.test(r.alvo) && isValidMigrationName(r.alvo);
}
