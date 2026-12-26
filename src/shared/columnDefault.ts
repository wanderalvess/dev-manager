/**
 * Valor padrão de uma coluna, para comparar dois bancos. O Oracle guarda o texto como foi digitado, com espaços e quebra de
 * linha no fim, e a sequence de uma coluna IDENTITY tem um número diferente em cada banco.
 */
export function normalizeColumnDefault(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value)
    .trim()
    .replace(/(?:"[^"]+"\.)?"?ISEQ\$\$_\d+"?/gi, 'ISEQ$$$$');
  return text === '' || /^null$/i.test(text) ? undefined : text;
}
