import React, { useRef, useState } from 'react';
import { ClipboardCopy, FileCode2, ImageDown, Undo2 } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { useTableDiagram } from '../../../hooks/database/useTableDiagram';
import { copyText } from '../../../hooks/useCopyToClipboard';
import { downloadBlob } from '../../../utils/databaseExportUtils';
import { svgToPng } from '../../../utils/svgToPng';
import { diagramBounds } from '../../../utils/tableDiagram';
import { diagramJoinSql, diagramMermaid } from '../../../utils/tableDiagramText';
import { showToast } from '../../ToastHost';
import { LoadState } from '../../ui/LoadState';
import { Modal } from '../../ui/Modal';
import { DiagramCanvas } from './DiagramCanvas';
import { DiagramNeighbors } from './DiagramNeighbors';

interface DiagramModalProps {
  table: string;
  connection: DatabaseConnectionConfig;
  /** Abre o SQL numa aba, sem executar; falso quando não coube outra aba. */
  onOpenSql: (sql: string) => boolean;
  onViewData: (table: string) => void;
  onDescribe: (table: string) => void;
  onClose: () => void;
}

/** Diagrama das tabelas ligadas a uma: para quem ela aponta e quem aponta para ela. Só lê o catálogo do banco. */
export const DiagramModal: React.FC<DiagramModalProps> = ({ table, connection, onOpenSql, onViewData, onDescribe, onClose }) => {
  const diagram = useTableDiagram(connection, table);
  const svgRef = useRef<SVGSVGElement>(null);
  const [isSaving, setSaving] = useState(false);
  const { placed, boxes, edges, root, status } = diagram;
  const tables = placed.map((p) => p.table);
  const ready = status === 'ready' && !!root;

  const saveImage = async () => {
    if (!svgRef.current) return;
    setSaving(true);
    try {
      const background = getComputedStyle(svgRef.current.parentElement!).backgroundColor;
      const png = await svgToPng(svgRef.current, diagramBounds(boxes.values()), background);
      downloadBlob(png, `diagrama_${root!.replace(/[^\w.-]/g, '_')}.png`, 'image/png');
    } catch (err) {
      showToast(`Não deu para salvar a imagem: ${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const copyMermaid = async () => {
    const rows = Object.fromEntries([...boxes].map(([name, box]) => [name, box.rows]));
    if (await copyText(diagramMermaid(tables, rows, edges))) showToast('Diagrama em Mermaid na área de transferência.', 'success');
    else showToast('Não foi possível copiar.', 'error');
  };

  const openJoin = () => {
    if (root && onOpenSql(diagramJoinSql(root, tables, edges, connection.type))) onClose();
  };

  const button = 'flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-foreground hover:bg-muted disabled:opacity-50 cursor-pointer disabled:cursor-default';

  return (
    <Modal open onClose={onClose} size="full" closeOnBackdrop={false} title={`Diagrama de ${root ?? table}`} description={connection.name}>
      <div className="flex h-[78vh] flex-col gap-3 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openJoin} disabled={!ready || tables.length < 2} title="Abre no editor, sem executar" className={button}>
            <FileCode2 className="w-3.5 h-3.5" /> Gerar SELECT com JOIN
          </button>
          <button type="button" onClick={() => void saveImage()} disabled={!ready || isSaving} className={button}>
            <ImageDown className="w-3.5 h-3.5" /> Salvar imagem
          </button>
          <button type="button" onClick={() => void copyMermaid()} disabled={!ready} title="Texto para colar em Markdown" className={button}>
            <ClipboardCopy className="w-3.5 h-3.5" /> Copiar em Mermaid
          </button>
          {diagram.isMoved && (
            <button type="button" onClick={diagram.resetPositions} className={button}>
              <Undo2 className="w-3.5 h-3.5" /> Desfazer arrastos
            </button>
          )}
          <label className="ml-auto flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
            <input type="checkbox" checked={diagram.showAll} onChange={(e) => diagram.setShowAll(e.target.checked)} className="accent-primary" />
            Todas as colunas
          </label>
          <span className="text-xs text-muted-foreground">
            {tables.length} {tables.length === 1 ? 'tabela' : 'tabelas'}
          </span>
        </div>
        <LoadState
          loading={status === 'loading'}
          loadingLabel="Lendo as chaves do banco..."
          error={diagram.error}
          errorTitle="Não deu para ler as chaves do banco"
          onRetry={() => void diagram.retry()}
          isEmpty={status !== 'ready'}
          className="flex-1"
        >
          <div className="flex min-h-0 flex-1 gap-4">
            <DiagramCanvas diagram={diagram} svgRef={svgRef} />
            <DiagramNeighbors diagram={diagram} onViewData={onViewData} onDescribe={onDescribe} />
          </div>
        </LoadState>
      </div>
    </Modal>
  );
};
