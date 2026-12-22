import { normalizeLinkUrl, type EvidenceLink, type EvidenceSession } from '../../../shared/evidenceTypes';

/** Links da evidência já revalidados (o session.json pode ter sido editado à mão): só http(s) vira link clicável. */
export const validEvidenceLinks = (session: EvidenceSession): EvidenceLink[] =>
  (session.links ?? []).flatMap((l) => {
    const url = normalizeLinkUrl(l.url);
    return url ? [{ ...l, url }] : [];
  });
