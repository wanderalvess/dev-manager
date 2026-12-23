import React from 'react';
import { X } from 'lucide-react';
import { LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

export const FieldNames: React.FC<{ names: Record<string, string>; onRemove: (target: string) => void }> = ({ names, onRemove }) => (
  <Section title="Nomes corrigidos" hint="Para corrigir um nome, clique nele no passo a passo. Vale só nesta máquina.">
    {Object.keys(names).length === 0 ? (
      <p className="text-xs text-muted-foreground">Nenhum nome corrigido.</p>
    ) : (
      <table className={TABLE_CLASS}>
        <thead>
          <tr>
            <th className={TH_CLASS}>Nome técnico</th>
            <th className={TH_CLASS}>Nome simples</th>
            <th className={TH_CLASS}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(names).map(([target, name]) => (
            <tr key={target}>
              <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} font-mono`}>{target}</td>
              <td className={`${TD_CLASS} ${LONG_TEXT_CLASS} text-foreground`}>{name}</td>
              <td className={`${TD_CLASS} text-right`}>
                <button type="button" onClick={() => onRemove(target)} className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer" aria-label={`Voltar ao nome sugerido de ${target}`} title="Voltar ao nome sugerido">
                  <X className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </Section>
);
