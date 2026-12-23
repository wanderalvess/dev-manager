import { useState } from 'react';

const KEY = 'devManager.rdp.listCollapsed';

/** Lista de conexões recolhida ou aberta; a escolha fica salva nesta máquina. */
export function useRdpListCollapsed(): [boolean, (value: boolean) => void] {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  const change = (value: boolean) => {
    setCollapsed(value);
    try {
      localStorage.setItem(KEY, value ? '1' : '0');
    } catch {
      // Sem localStorage a escolha vale só até fechar o app
    }
  };
  return [collapsed, change];
}
