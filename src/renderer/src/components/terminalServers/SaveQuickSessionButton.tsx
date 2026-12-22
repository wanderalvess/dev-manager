import React from 'react';
import { Save } from 'lucide-react';

/** Na barra de abas, quando a sessão ativa é uma conexão rápida: guarda o servidor (e o login digitado) na lista. */
export const SaveQuickSessionButton: React.FC<{ onSave: () => void }> = ({ onSave }) => (
  <button type="button" onClick={onSave} title="Salva este servidor na lista de conexões, com o login digitado" className="flex items-center gap-1.5 h-8 px-2.5 mr-1 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-muted cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
    <Save className="w-3.5 h-3.5" aria-hidden /> Salvar conexão
  </button>
);
