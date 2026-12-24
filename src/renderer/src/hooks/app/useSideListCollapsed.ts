import { useState } from 'react';

/** Lista lateral recolhida ou aberta; a escolha de cada lista (`rdp`, `http`, `git`) fica salva nesta máquina. */
export function useSideListCollapsed(list: string): [boolean, (value: boolean) => void] {
  const key = `devManager.${list}.listCollapsed`;
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const change = (value: boolean) => {
    setCollapsed(value);
    try {
      localStorage.setItem(key, value ? '1' : '0');
    } catch {
      // Sem localStorage a escolha vale só até fechar o app
    }
  };
  return [collapsed, change];
}
