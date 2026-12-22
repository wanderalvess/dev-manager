/** Trecho da descrição pronto para a tela. */
export interface JiraTextSegment {
  text: string;
  style?: 'bold' | 'code';
}

/** Marcação do Jira que não muda o sentido do texto vira texto simples; negrito e código ficam com `*` e crase. */
function normalize(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    // O editor visual grava negrito como *{*}texto{*}*
    .replace(/\{([*_+-])\}/g, '$1')
    .replace(/\{(?:color|panel|quote|noformat|code|section|column|anchor)(?::[^}\n]*)?\}/gi, '')
    .replace(/\{\{([^}\n]+)\}\}/g, '`$1`')
    .replace(/!([^!\s|]+\.(?:png|jpe?g|gif|bmp|webp|svg))(?:\|[^!\n]*)?!/gi, '[imagem $1]')
    .replace(/\[~(?:accountid:)?([^\]\n]+)\]/g, '@$1')
    .replace(/\[([^\]|\n]+)\|((?:https?:|mailto:)[^\]|\n]+)(?:\|[^\]\n]*)?\]/g, (_, label: string, url: string) => (label === url ? url : `${label} (${url})`))
    .replace(/\[(https?:[^\]|\n]+)\]/g, '$1')
    .replace(/^[ \t]*h[1-6]\.[ \t]*(.+)$/gm, (_, title: string) => `*${title.replace(/\*/g, '').trim()}*`)
    .replace(/^[ \t]*-{4,}[ \t]*$/gm, '')
    .replace(/^[ \t]*[*#]+[ \t]+/gm, '• ')
    .replace(/\\([-*_{}[\]!|+#])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const INLINE = /`([^`\n]+)`|(?<![\p{L}\p{N}*])(\*{1,2})(?=\S)([^*\n]*[^*\s])\2(?![\p{L}\p{N}*])/gu;

/** Converte a marcação wiki do Jira em trechos legíveis (texto, negrito e código). Nunca gera HTML. */
export function parseJiraMarkup(raw: string): JiraTextSegment[] {
  const text = normalize(raw);
  const out: JiraTextSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1]) out.push({ text: m[1], style: 'code' });
    // Código dentro do negrito: fica o negrito, sem as crases
    else out.push({ text: m[3].replace(/`/g, ''), style: 'bold' });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Corta pelo tamanho do texto visível, para não partir a marcação ao meio. */
export function clipSegments(segments: JiraTextSegment[], limit: number): { segments: JiraTextSegment[]; clipped: boolean } {
  const out: JiraTextSegment[] = [];
  let left = limit;
  for (const s of segments) {
    if (s.text.length <= left) {
      out.push(s);
      left -= s.text.length;
      continue;
    }
    if (left > 0) out.push({ ...s, text: s.text.slice(0, left).trimEnd() });
    out.push({ text: '…' });
    return { segments: out, clipped: true };
  }
  return { segments: out, clipped: false };
}
