export interface XmlTag {
  name: string;
  kind: 'open' | 'close' | 'empty';
  attributes: ReadonlyMap<string, string>;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const decodeEntities = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,4}));/gi, (whole, hex?: string, decimal?: string, name?: string) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

function readAttributes(text: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, name, double, single] of text.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    found.set(name, decodeEntities(double ?? single ?? ''));
  }
  return found;
}

/** Fim da marca que começa em `start`. Um `>` dentro de aspas não conta. */
function tagEnd(xml: string, start: number): number {
  let quote = '';
  for (let i = start; i < xml.length; i++) {
    const c = xml[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '>') return i;
  }
  return xml.length;
}

/** Percorre as marcas de um XML do TestComplete. Só nomes e atributos: os arquivos do projeto não guardam dados em texto. */
export function* scanXmlTags(xml: string): Generator<XmlTag> {
  for (let at = xml.indexOf('<'); at >= 0; at = xml.indexOf('<', at)) {
    const special = [['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>'], ['<!', '>']].find(([open]) => xml.startsWith(open, at));
    if (special) {
      const close = xml.indexOf(special[1], at + special[0].length);
      if (close < 0) return;
      at = close + special[1].length;
      continue;
    }
    const end = tagEnd(xml, at + 1);
    const text = xml.slice(at + 1, end);
    at = end + 1;
    const closes = text.startsWith('/');
    const name = /^\/?([\w:.-]+)/.exec(text)?.[1];
    if (!name) continue;
    yield {
      name,
      kind: closes ? 'close' : text.endsWith('/') ? 'empty' : 'open',
      attributes: closes ? new Map() : readAttributes(text.slice(name.length))
    };
  }
}
