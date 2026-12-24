import React from 'react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';

interface ConnectionOptionsSectionProps {
  editingConn: Partial<DatabaseConnectionConfig>;
  setEditingConn: React.Dispatch<React.SetStateAction<Partial<DatabaseConnectionConfig>>>;
}

interface OptionProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}

const Option: React.FC<OptionProps> = ({ checked, onChange, label, hint }) => (
  <label className="flex items-start space-x-2 cursor-pointer text-muted-foreground">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 rounded text-primary focus:ring-0 cursor-pointer" />
    <span>
      <span className="font-semibold text-foreground">{label}</span>
      {hint && <span className="block text-2xs">{hint}</span>}
    </span>
  </label>
);

/** Produção, somente leitura e SSL. No Oracle divide a linha com o modo Thick; nos outros ocupa as duas colunas. */
export const ConnectionOptionsSection: React.FC<ConnectionOptionsSectionProps> = ({ editingConn, setEditingConn }) => {
  const set = (patch: Partial<DatabaseConnectionConfig>) => setEditingConn((prev) => ({ ...prev, ...patch }));
  const isOracle = editingConn.type === 'oracle';
  return (
    <div className={isOracle ? 'space-y-2' : 'md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2'}>
      <Option
        checked={!!editingConn.isProduction}
        onChange={(isProduction) => set({ isProduction })}
        label="Ambiente de produção"
        hint="O editor SQL começa em modo manual (commit e rollback sob seu controle) e destaca a conexão."
      />
      <Option
        checked={!!editingConn.readOnly}
        onChange={(readOnly) => set({ readOnly })}
        label="Somente leitura (banco de cliente)"
        hint="O Hub recusa INSERT, UPDATE, DELETE, DDL, PL/SQL e restauração nesta conexão, pela tela, pela API e pelo MCP. Para garantia total, use também um usuário de banco só com SELECT."
      />
      {!isOracle && <Option checked={!!editingConn.ssl} onChange={(ssl) => set({ ssl })} label="Usar SSL/TLS na conexão" />}
    </div>
  );
};
