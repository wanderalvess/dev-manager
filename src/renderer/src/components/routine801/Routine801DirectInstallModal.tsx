import React, { useId } from 'react';
import type { Routine801Via } from '../../hooks/routine801/useRoutine801Install';
import type { Routine801DirectType } from '../../utils/routine801ModalUtils';
import { FIELD_CLASS, PRIMARY_CLASS, SECONDARY_CLASS, Segmented } from '../routines/areaUi';
import { Modal } from '../ui/Modal';

type DirectAction = 'install' | 'repo_add_only';

interface Routine801DirectInstallModalProps {
  nome: string;
  versao: string;
  tipo: Routine801DirectType;
  action: DirectAction;
  /** Por onde a instalação vai; registrar o repositório só existe pelo console do Karaf. */
  via: Routine801Via;
  serverUrl: string;
  /** WTA fixado por outra tela: o Karaf das Configurações pode ser de outro ambiente. */
  apiOnly: boolean;
  onChangeNome: (value: string) => void;
  onChangeVersao: (value: string) => void;
  onChangeTipo: (value: Routine801DirectType) => void;
  onChangeAction: (value: DirectAction) => void;
  onCancel: () => void;
  onExecute: () => void;
}

const COMMON_FEATURES = [
  'winthor-atualizacao-dados',
  'winthor-ferramenta-servidor',
  'winthor-autocadastro-cliente-fidelidade',
  'winthor-central-notificacao',
  'winthor-expedicao-painel-operacao',
  'winthor-fin-1531',
  'winthor-fin-805'
];

/** Serviço ou versão que a 801 não lista. Fica aberto atrás da confirmação: cancelar volta ao que foi digitado. */
export const Routine801DirectInstallModal: React.FC<Routine801DirectInstallModalProps> = ({
  nome,
  versao,
  tipo,
  action,
  via,
  serverUrl,
  apiOnly,
  onChangeNome,
  onChangeVersao,
  onChangeTipo,
  onChangeAction,
  onCancel,
  onExecute
}) => {
  const uid = useId();
  const installing = action === 'install';
  const usesKaraf = !installing || via === 'karaf_cli';
  const canRun = Boolean(nome.trim() && versao.trim());

  return (
    <Modal
      open
      onClose={onCancel}
      size="lg"
      closeOnBackdrop={false}
      closeOnEscape={false}
      title="Versão fora da lista"
      footer={
        <>
          <button type="button" onClick={onCancel} className={SECONDARY_CLASS}>Cancelar</button>
          <button type="submit" form={`${uid}-form`} disabled={!canRun} className={PRIMARY_CLASS}>{installing ? 'Instalar' : 'Registrar'}</button>
        </>
      }
    >
      <form
        id={`${uid}-form`}
        className="space-y-4 text-[13px]"
        onSubmit={(e) => {
          e.preventDefault();
          if (canRun) onExecute();
        }}
      >
        <div className="space-y-1.5">
          <label htmlFor={`${uid}-nome`} className="block font-semibold">Nome do serviço</label>
          <input
            id={`${uid}-nome`}
            type="text"
            value={nome}
            onChange={(e) => onChangeNome(e.target.value)}
            placeholder="winthor-atualizacao-dados"
            list={`${uid}-features`}
            data-autofocus
            className={`${FIELD_CLASS} w-full font-mono`}
          />
          <datalist id={`${uid}-features`}>
            {COMMON_FEATURES.map((f) => <option key={f} value={f} />)}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor={`${uid}-versao`} className="block font-semibold">Versão</label>
            <input id={`${uid}-versao`} type="text" value={versao} onChange={(e) => onChangeVersao(e.target.value)} placeholder="1.38.0.2" className={`${FIELD_CLASS} w-full font-mono`} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${uid}-tipo`} className="block font-semibold">Tipo</label>
            <select id={`${uid}-tipo`} value={tipo} onChange={(e) => onChangeTipo(e.target.value as Routine801DirectType)} className={`${FIELD_CLASS} w-full`}>
              <option value="SERVICO">Serviço</option>
              <option value="ROTINA">Rotina</option>
            </select>
          </div>
        </div>

        {!apiOnly && (
          <Segmented<DirectAction>
            label="O que fazer"
            value={action}
            options={[
              { id: 'install', label: 'Instalar' },
              { id: 'repo_add_only', label: 'Só registrar o repositório' }
            ]}
            onChange={onChangeAction}
          />
        )}

        <p>
          Destino: {usesKaraf ? <strong>Karaf das Configurações, pelo console</strong> : <><strong className="font-mono">{serverUrl}</strong>, pela API do WTA</>}
        </p>
        {usesKaraf && (
          <div className="rounded-[10px] bg-muted px-3 py-2 font-mono text-xs space-y-1 break-all select-text">
            <div>feature:repo-add mvn:br.com.pcsist.winthor.{tipo === 'ROTINA' ? 'rotina' : 'servico'}/{nome.trim()}-features/{versao.trim()}/xml/features</div>
            {installing && <div>feature:install -r -u {nome.trim()}/{versao.trim()}</div>}
          </div>
        )}
      </form>
    </Modal>
  );
};
