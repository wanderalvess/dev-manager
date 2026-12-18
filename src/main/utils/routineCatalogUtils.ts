import path from 'path';
import type { RoutineItem } from '../../shared/types';

/**
 * Extensões padrão do Catálogo de Rotinas. O `.PC` é o pacote da rotina (zip com o `.EXE`, `.DEP`, `.ASS`...)
 * que a CCW e o Azure entregam: o menu do WinThor o descompacta numa pasta de spool ao abrir, então o `.EXE`
 * só existe depois da primeira abertura. Sem listar o `.PC`, a rotina recém-instalada não aparece.
 */
export const DEFAULT_ROUTINE_EXTENSIONS = ['.EXE', '.PC'];

/** `PCSIS132.EXE` e `PCSIS132.PC` são a mesma rotina: chave sem a extensão, em maiúsculas. */
export function routineFileKey(fileName: string): string {
  return (fileName || '').trim().replace(/\.(exe|pc)$/i, '').toUpperCase();
}

/** `.PC` só abre pelo menu do WinThor (WinThor Start); não é executável. */
export function isRoutinePackage(fileName: string): boolean {
  return path.extname(fileName || '').toUpperCase() === '.PC';
}

/**
 * Junta `.PC` e `.EXE` da mesma rotina na mesma pasta num cartão só, o do `.PC` (o que o menu do WinThor abre).
 * É favorita se qualquer um dos dois nomes estiver nos favoritos (favoritos antigos foram gravados com `.EXE`).
 */
export function mergeRoutinePackages(routines: RoutineItem[], favorites: Set<string>): RoutineItem[] {
  const keyOf = (r: RoutineItem) => `${path.dirname(r.fullPath).toUpperCase()}|${routineFileKey(r.name)}`;
  const packages = new Set(routines.filter((r) => isRoutinePackage(r.name)).map(keyOf));
  const favoriteKeys = new Set(Array.from(favorites).map(routineFileKey));
  return routines
    .filter((r) => isRoutinePackage(r.name) || !packages.has(keyOf(r)))
    .map((r) => (isRoutinePackage(r.name) ? { ...r, isFavorite: r.isFavorite || favoriteKeys.has(routineFileKey(r.name)) } : r));
}

/** Liga ou desliga a favorita tratando `.EXE` e `.PC` da mesma rotina como um nome só. */
export function toggleFavoriteId(favorites: string[], routineId: string): string[] {
  const key = routineFileKey(routineId);
  const isFavorite = favorites.some((f) => routineFileKey(f) === key);
  return isFavorite ? favorites.filter((f) => routineFileKey(f) !== key) : [...favorites, routineId];
}
