import type { ChangelogVersion } from './changelogUtils';

export const WHATS_NEW_ALL_VERSIONS = 'all';

const normalizeVersion = (version: string): string => version.trim().toLowerCase().replace(/^v/, '');

/** Selo da versão: pela instalada e pela mais recente do histórico inteiro, nunca pela posição na lista filtrada. */
export function whatsNewVersionBadge(
  version: string,
  installedVersion: string | undefined,
  latestVersion: string | undefined
): 'Instalada' | 'Mais recente' | null {
  if (installedVersion && normalizeVersion(version) === normalizeVersion(installedVersion)) return 'Instalada';
  return version === latestVersion ? 'Mais recente' : null;
}

export function resolveWhatsNewDefaultVersion(
  versions: ChangelogVersion[],
  initialVersion?: string,
  currentAppVersion?: string
): string {
  if (initialVersion) return initialVersion;
  if (currentAppVersion) {
    const match = versions.find((v) => normalizeVersion(v.version) === normalizeVersion(currentAppVersion));
    if (match) return match.version;
  }
  return versions[0]?.version || WHATS_NEW_ALL_VERSIONS;
}

export function filterWhatsNewVersions(versions: ChangelogVersion[], search: string): ChangelogVersion[] {
  const q = search.trim().toLowerCase();
  if (!q) return versions;
  return versions.filter((v) => v.version.toLowerCase().includes(q) || (v.date && v.date.includes(q)));
}
