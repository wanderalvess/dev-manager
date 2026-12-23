import crypto from 'crypto';

const INLINE_SCRIPT = /<script(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;
const SCRIPT_SRC_DIRECTIVE = /script-src\s([^;"]*)/i;

/** O navegador troca CRLF por LF antes de ler o script; o hash precisa ser do mesmo texto. */
function cspHash(scriptText: string): string {
  const normalized = scriptText.replace(/\r\n?/g, '\n');
  return `'sha256-${crypto.createHash('sha256').update(normalized, 'utf8').digest('base64')}'`;
}

/**
 * Troca o `'unsafe-inline'` do `script-src` pelo hash de cada script embutido no HTML. Com `'unsafe-inline'`,
 * HTML injetado (`<img onerror=...>`, `<script>`) roda com acesso à ponte do Electron; com hash, só os scripts
 * que saíram do build rodam. O `style-src` fica como está: Tailwind, Monaco e Mermaid aplicam estilo inline.
 */
export function replaceUnsafeInlineWithHashes(html: string): string {
  const directive = SCRIPT_SRC_DIRECTIVE.exec(html);
  if (!directive || !directive[1].includes("'unsafe-inline'")) return html;

  const hashes = new Set<string>();
  for (const match of html.matchAll(INLINE_SCRIPT)) {
    if (match[1].trim()) hashes.add(cspHash(match[1]));
  }
  const sources = directive[1]
    .split(/\s+/)
    .filter((source) => source && source !== "'unsafe-inline'")
    .concat([...hashes]);
  return html.replace(SCRIPT_SRC_DIRECTIVE, `script-src ${sources.join(' ')}`);
}
