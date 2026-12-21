/** Nome de arquivo seguro: só letras, números, espaço, hífen e sublinhado (o nome do servidor é texto livre). */
export function recordingFileBase(name: unknown, now: Date): string {
  const label = String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 _-]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return label ? `${label}_${stamp}` : `sessao-rdp_${stamp}`;
}
