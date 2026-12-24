import React, { useMemo, useState } from 'react';
import type { DbCompareResult } from '../../../../../shared/databaseCompareTypes';
import { compareText } from '../../../utils/compareView';
import { ValueCell } from './CompareEntriesTable';

interface ComparePairTableProps {
  result: DbCompareResult;
  ignored: ReadonlySet<string>;
  search: string;
  convertIsoDates: boolean;
}

/** Um registro só: uma linha por coluna, com as que mudaram primeiro. */
export const ComparePairTable: React.FC<ComparePairTableProps> = ({ result, ignored, search, convertIsoDates }) => {
  const [showEqual, setShowEqual] = useState(false);
  const { source, target } = result.pair ?? { source: null, target: null };
  const changed = useMemo(() => new Set(result.different[0]?.changes.map((c) => c.column).filter((c) => !ignored.has(c))), [result, ignored]);

  if (!source && !target) return <p className="p-6 text-center text-xs text-muted-foreground">Nenhum dos dois lados tem esse registro. Confira os valores da chave.</p>;

  const isOneSided = !source || !target;
  const filledIn = (name: string) => (source?.[name] ?? null) !== null || (target?.[name] ?? null) !== null;
  const names = result.columns.map((c) => c.name);
  const main = isOneSided ? names.filter(filledIn) : names.filter((n) => changed.has(n));
  const rest = names.filter((n) => !main.includes(n));
  const term = search.trim().toUpperCase();
  const matches = (name: string) =>
    !term || name.toUpperCase().includes(term) || [source?.[name], target?.[name]].some((v) => compareText(v, convertIsoDates).toUpperCase().includes(term));
  const visible = [...main, ...(showEqual ? rest : [])].filter(matches);

  return (
    <>
      {isOneSided && (
        <p role="status" className="px-2.5 py-2 text-xs font-medium text-foreground">
          {source ? 'Este registro não existe no destino.' : 'Este registro só existe no destino.'}
        </p>
      )}
      <table className="w-full table-fixed border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
          <tr>
            <th className="w-[26%] px-2.5 py-1.5 font-medium">Coluna</th>
            <th className="px-2.5 py-1.5 font-medium">Origem</th>
            <th className="px-2.5 py-1.5 font-medium">Destino</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((name) => (
            <tr key={name} className="border-t border-border">
              <td className="px-2.5 py-1.5 align-top font-mono text-xs break-all text-foreground select-text">{name}</td>
              {changed.has(name) ? (
                <>
                  <ValueCell value={source?.[name] ?? null} side="source" convertIsoDates={convertIsoDates} />
                  <ValueCell value={target?.[name] ?? null} side="target" convertIsoDates={convertIsoDates} />
                </>
              ) : (
                [source, target].map((row, i) => (
                  <td key={i} className="px-2.5 py-1.5 align-top font-mono text-xs break-all text-muted-foreground select-text">
                    {row ? compareText(row[name], convertIsoDates) : ''}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {visible.length === 0 && (
        <p className="p-6 text-center text-xs text-muted-foreground">{term ? 'Nenhuma coluna ou valor com esse texto.' : 'Os dois registros são iguais.'}</p>
      )}
      {!isOneSided && rest.length > 0 && (
        <button type="button" onClick={() => setShowEqual((v) => !v)} aria-expanded={showEqual} className="w-full py-2 text-xs font-medium text-primary hover:bg-primary/10 cursor-pointer">
          {showEqual ? 'Esconder as iguais' : `Mostrar as ${rest.length.toLocaleString('pt-BR')} iguais ou ignoradas`}
        </button>
      )}
    </>
  );
};
