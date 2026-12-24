/** Texto a inserir no cursor, com os espaços que o separam do que já está escrito dos dois lados. */
export function textForCursor(before: string, after: string, text: string): string {
  const lead = /[\w"`$#,)]$/.test(before) ? ' ' : '';
  const trail = /^[\w"`$#:(]/.test(after) ? ' ' : '';
  return `${lead}${text}${trail}`;
}
