// Valor que a automação só calcula na hora. Vai dentro do próprio texto, entre dois caracteres que nenhum script usa,
// para não ser confundido com um `<html>` ou um `A < B` que o script traga de verdade.

const OPEN = '\uE000';
const CLOSE = '\uE001';
const MARK = /\uE000([^\uE000\uE001]*)\uE001/g;

export const markUnknown = (name: string): string => `${OPEN}${name.replace(/[\uE000\uE001]/g, '')}${CLOSE}`;

export const hasUnknown = (text: string): boolean => text.includes(OPEN);

/** Troca os marcadores por `<nome>`, para mostrar ou exportar. */
export const showUnknowns = (text: string): string => text.replace(MARK, '<$1>');

/** Nomes dos valores que faltam, em minúsculas (o script não diferencia), sem repetir e na ordem em que aparecem. */
export const unknownNames = (text: string): string[] => [...new Set(Array.from(text.matchAll(MARK), (m) => m[1].toLowerCase()))];

/** Preenche os valores informados, pelo nome em minúsculas; o que a pessoa não informou continua marcado. */
export const fillUnknowns = (text: string, values: ReadonlyMap<string, string>): string =>
  text.replace(MARK, (mark, name: string) => values.get(name.toLowerCase()) || mark);
