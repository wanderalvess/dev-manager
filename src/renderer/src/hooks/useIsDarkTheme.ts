import { useEffect, useState } from 'react';

const isDark = (): boolean => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

/** Acompanha a classe `dark` do <html> (funciona fora do ThemeProvider, ex.: chat e modais). */
export function useIsDarkTheme(): boolean {
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return dark;
}
