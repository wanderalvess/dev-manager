import { MAX_READ_ROWS, type Cell, type Sheet, type SheetRow } from './sheet';
import { openZip, type ZipReader } from './unzip';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** `_x000D_` é como o Excel guarda caractere de controle dentro do texto. */
const decodeXml = (text: string): string =>
  text
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITIES[name] ?? all))
    .replace(/_x([0-9A-F]{4})_/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

const attribute = (tag: string, name: string): string | undefined => {
  const value = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1];
  return value === undefined ? undefined : decodeXml(value);
};

/** Cada ocorrência de um elemento: os atributos e o miolo. O prefixo (`x:c`) depende de quem gerou o arquivo. */
function* elements(xml: string, name: string): Generator<{ attrs: string; body: string }> {
  const pattern = new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g');
  for (let m = pattern.exec(xml); m; m = pattern.exec(xml)) yield { attrs: m[1] ?? '', body: m[2] ?? '' };
}

/** Texto de uma célula ou item: junta os trechos formatados e ignora a leitura fonética do japonês. */
function richText(xml: string): string {
  let out = '';
  for (const t of elements(xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't')) out += decodeXml(t.body);
  return out;
}

/**
 * Formatos de data que o arquivo cita só pelo número. De 27 a 36 e de 50 a 58 são regionais: o WPS usa o 58 para
 * dd/mm/aaaa.
 */
const isBuiltinDate = (id: number): boolean => (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58);

/** Estilos que mostram data ou hora: no arquivo, uma data é só um número com esse formato. */
function dateStyles(xml: string | null): Set<number> {
  const found = new Set<number>();
  if (!xml) return found;
  const custom = new Map<number, string>();
  for (const f of elements(xml, 'numFmt')) custom.set(Number(attribute(f.attrs, 'numFmtId')), attribute(f.attrs, 'formatCode') ?? '');
  const cellXfs = elements(xml, 'cellXfs').next().value?.body ?? '';
  let index = 0;
  for (const xf of elements(cellXfs, 'xf')) {
    const id = Number(attribute(xf.attrs, 'numFmtId') ?? 0);
    // Tira texto entre aspas, cor e moeda ([Red], [$R$-416]) antes de procurar dia, mês, ano ou hora
    const code = (custom.get(id) ?? '').replace(/"[^"]*"|\\.|\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '');
    if ((isBuiltinDate(id) && !custom.has(id)) || /[dmyhs]/i.test(code)) found.add(index);
    index++;
  }
  return found;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Número de série do Excel → `AAAA-MM-DD`, com a hora quando existe. Valor menor que 1 é só hora. */
export function excelDateText(serial: number, date1904: boolean): string {
  // Meio segundo de folga: 10:30 é guardado como 0,4375, mas outras horas não são exatas
  const seconds = Math.round(serial * 86400);
  const clock = seconds % 86400;
  const time = `${pad(Math.floor(clock / 3600))}:${pad(Math.floor((clock % 3600) / 60))}:${pad(clock % 60)}`;
  if (serial >= 0 && seconds < 86400 && !date1904) return time;
  // O Excel conta um 29/02/1900 que não existiu, então antes de março de 1900 a base é um dia depois
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
  const day = new Date(base + Math.floor(seconds / 86400) * 86400_000);
  const date = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
  return clock === 0 ? date : `${date} ${time}`;
}

function columnIndex(ref: string): number {
  let index = 0;
  for (const ch of ref.replace(/\d+$/, '')) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

interface Workbook {
  shared: string[];
  dates: Set<number>;
  date1904: boolean;
}

function cellValue(attrs: string, body: string, book: Workbook): Cell {
  const type = attribute(attrs, 't') ?? 'n';
  if (type === 'inlineStr') return richText(body);
  const first = elements(body, 'v').next().value;
  if (!first) return null;
  const raw = decodeXml(first.body);
  if (type === 's') return book.shared[Number(raw)] ?? null;
  if (type === 'n' || type === 'b') {
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(n)) return null;
    if (type === 'n' && book.dates.has(Number(attribute(attrs, 's') ?? -1))) return excelDateText(n, book.date1904);
    // O Excel mostra 15 dígitos e guarda 17: 0,1 + 0,2 está no arquivo como 0,30000000000000004
    return Number(n.toPrecision(15));
  }
  return type === 'd' ? raw.replace('T', ' ').replace(/Z$/, '') : raw;
}

function sheetRows(xml: string, book: Workbook): SheetRow[] {
  const rows: SheetRow[] = [];
  let line = 0;
  for (const row of elements(xml, 'row')) {
    if (rows.length >= MAX_READ_ROWS) break;
    line = Number(attribute(row.attrs, 'r') ?? line + 1);
    const cells: Cell[] = [];
    let column = -1;
    for (const c of elements(row.body, 'c')) {
      const ref = attribute(c.attrs, 'r');
      column = ref ? columnIndex(ref) : column + 1;
      while (cells.length < column) cells.push(null);
      cells[column] = cellValue(c.attrs, c.body, book);
    }
    if (cells.some((v) => v !== null && v !== '')) rows.push({ line, cells });
  }
  return rows;
}

async function relationships(zip: ZipReader): Promise<Map<string, string>> {
  const xml = (await zip.text('xl/_rels/workbook.xml.rels')) ?? '';
  const targets = new Map<string, string>();
  for (const rel of elements(xml, 'Relationship')) {
    const target = attribute(rel.attrs, 'Target') ?? '';
    targets.set(attribute(rel.attrs, 'Id') ?? '', target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  }
  return targets;
}

export interface XlsxFile {
  sheetNames: string[];
  /** Cada aba só é lida quando escolhida. */
  readSheet: (index: number) => Promise<Sheet>;
}

export async function openXlsx(bytes: Uint8Array): Promise<XlsxFile> {
  const zip = openZip(bytes);
  const workbook = await zip.text('xl/workbook.xml');
  if (!workbook) throw new Error('O arquivo não é uma planilha .xlsx.');
  const targets = await relationships(zip);
  const sheets = [...elements(workbook, 'sheet')]
    .filter((s) => !/hidden/i.test(attribute(s.attrs, 'state') ?? ''))
    .map((s) => ({ name: attribute(s.attrs, 'name') ?? 'Planilha', path: targets.get(attribute(s.attrs, '\\w+:id') ?? '') ?? '' }))
    // Aba de gráfico não tem células
    .filter((s) => s.path.includes('worksheets/') && zip.has(s.path));
  if (sheets.length === 0) throw new Error('A planilha não tem nenhuma aba com dados.');

  const sharedXml = (await zip.text('xl/sharedStrings.xml')) ?? '';
  const book: Workbook = {
    shared: Array.from(elements(sharedXml, 'si'), (si) => richText(si.body)),
    dates: dateStyles(await zip.text('xl/styles.xml')),
    date1904: /<(?:\w+:)?workbookPr[^>]*\sdate1904="(?:1|true)"/.test(workbook)
  };
  const read = new Map<number, Sheet>();
  return {
    sheetNames: sheets.map((s) => s.name),
    readSheet: async (index) => {
      const sheet = read.get(index) ?? { name: sheets[index].name, rows: sheetRows((await zip.text(sheets[index].path)) ?? '', book) };
      read.set(index, sheet);
      return sheet;
    }
  };
}
