/** Cor do código de resposta, pela família. */
export const statusTone = (code: string): string => {
  if (code.startsWith('2')) return 'text-success';
  if (code.startsWith('4')) return 'text-warning';
  if (code.startsWith('5')) return 'text-danger';
  return 'text-muted-foreground';
};
