/**
 * Valor de `docker logs --since` aceito pelo Hub: duração relativa (`5m`, `1h`, `30s`) ou data ISO
 * (`2026-12-08T00:00:00Z`). Qualquer outra coisa vira undefined, para nunca repassar texto livre ao comando.
 */
const RELATIVE = /^\d{1,5}[smh]$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export function normalizeLogsSince(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim();
  if (RELATIVE.test(v)) return v;
  if (ISO.test(v) && !Number.isNaN(Date.parse(v))) return v;
  return undefined;
}

/** Início do dia local em ISO (para "hoje"). */
export function startOfTodayIso(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
