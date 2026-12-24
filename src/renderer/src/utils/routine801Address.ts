import { ROUTINE801_DEFAULT_URL } from './routine801ModalUtils';

export interface Routine801Address {
  /** WTA que a aba consulta e onde instala. */
  url: string;
  /** WTA das Configurações, usado quando a aba não tem endereço próprio. */
  defaultUrl: string;
  /** A aba tem um endereço próprio, diferente do das Configurações. */
  isException: boolean;
}

export const normalizeWtaAddress = (url: string | undefined): string => {
  const trimmed = (url || '').trim().replace(/\/+$/, '');
  return !trimmed || /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
};

export const resolveRoutine801Address = (settings: { routine801Url?: string; wtaUrl?: string }): Routine801Address => {
  const defaultUrl = normalizeWtaAddress(settings.wtaUrl) || ROUTINE801_DEFAULT_URL;
  const own = normalizeWtaAddress(settings.routine801Url);
  return { url: own || defaultUrl, defaultUrl, isException: !!own && own !== defaultUrl };
};

/** Vazio quando é o mesmo das Configurações: assim a aba acompanha se ele mudar lá. */
export const routine801UrlToSave = (typed: string, defaultUrl: string): string => {
  const url = normalizeWtaAddress(typed);
  return url === defaultUrl ? '' : url;
};
