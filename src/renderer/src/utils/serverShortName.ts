/**
 * Sigla de até 4 caracteres para um servidor na lista recolhida. O número do fim do nome é o que costuma separar
 * ambientes parecidos ("Homologação 38" e "Homologação 39"), por isso ele entra na sigla.
 */
export function serverShortName(name: string): string {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return '?';
  const number = words.length > 1 || /^\p{L}/u.test(words[0]) ? /\d+$/.exec(words[words.length - 1])?.[0] : undefined;
  if (number) return `${words[0][0]}${number.slice(-3)}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
