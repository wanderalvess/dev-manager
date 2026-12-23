import React from 'react';
import { isFirebird, linkKey } from '../../../../../shared/testCompleteCheck';
import type { TestCompleteProjectListing } from '../../../../../shared/testCompleteProjectTypes';
import type { HubConnection } from '../../../hooks/testcomplete/useTestCompleteCheck';
import { LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

interface Props {
  listings: TestCompleteProjectListing[] | null;
  links: Record<string, string>;
  hubConnections: HubConnection[];
  onLink: (key: string, connectionId: string) => void;
}

export const ConnectionLinks: React.FC<Props> = ({ listings, links, hubConnections, onLink }) => {
  const rows = (listings ?? []).flatMap((listing) => listing.connections.map((connection) => ({ listing, connection })));
  if (rows.length === 0) return null;
  return (
    <Section
      title="Bancos para Rodar e comparar"
      hint="Ligue cada banco citado pelos projetos a uma conexão Oracle ou PostgreSQL do Hub. O Hub só roda o SELECT da conferência, quando você clica. Prefira um usuário de banco só de leitura."
    >
      {hubConnections.length === 0 && (
        <p className="text-xs text-warning mb-2">Nenhuma conexão Oracle ou PostgreSQL cadastrada. Cadastre em Banco de Dados.</p>
      )}
      <div className="overflow-x-auto">
        <table className={TABLE_CLASS}>
          <thead>
            <tr>
              <th className={TH_CLASS}>Projeto</th>
              <th className={TH_CLASS}>Banco no projeto</th>
              <th className={TH_CLASS}>Conexão do Hub</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ listing, connection }) => {
              const key = linkKey(listing.id, connection.name);
              return (
                <tr key={key}>
                  <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                    <span className="font-medium text-foreground">{listing.routine}</span> · {listing.folder.split(/[\\/]/).filter(Boolean).pop()}
                  </td>
                  <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>
                    <span className="font-medium text-foreground">{connection.name}</span>
                    {connection.database && ` · ${connection.database}`}
                    {connection.user && ` · ${connection.user}`}
                  </td>
                  <td className={TD_CLASS}>
                    {isFirebird(connection.database) ? (
                      <span className="text-muted-foreground">Firebird: o Hub não conecta. O SQL fica para copiar.</span>
                    ) : (
                      <select
                        aria-label={`Conexão do Hub para ${connection.name} de ${listing.routine}`}
                        value={hubConnections.some((c) => c.id === links[key]) ? links[key] : ''}
                        onChange={(e) => onLink(key, e.target.value)}
                        className="h-8 w-full min-w-40 px-2 rounded-[8px] border border-border bg-background text-xs text-foreground"
                      >
                        <option value="">Sem ligação</option>
                        {hubConnections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.production ? ' (produção)' : c.readOnly ? ' (somente leitura)' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
};
