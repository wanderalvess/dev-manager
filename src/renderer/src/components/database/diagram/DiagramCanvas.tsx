import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import type { TableDiagramState } from '../../../hooks/database/useTableDiagram';
import { BOX_WIDTH, HEADER_HEIGHT, ROW_HEIGHT, diagramBounds, edgePath, type DiagramBox, type DiagramEdge } from '../../../utils/tableDiagram';
import { sizeLabel } from '../../../utils/tableRelations';

interface DiagramCanvasProps {
  diagram: TableDiagramState;
  svgRef: React.RefObject<SVGSVGElement>;
}

interface View {
  x: number;
  y: number;
  scale: number;
}

const MIN_SCALE = 0.15;
const MAX_SCALE = 2;
/** Menos que isto é um clique tremido, não um arrasto. */
const DRAG_START = 4;
const clip = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const edgeTitle = (edge: DiagramEdge): string =>
  `${edge.pairs.map((p) => `${edge.child}.${p.child} = ${edge.parent}.${p.parent}`).join(' e ')}\n${edge.origin === 'declared' ? 'Chave estrangeira do banco' : 'Deduzida pelo nome da coluna: o banco não declara'}`;

interface TableBoxProps {
  table: string;
  box: DiagramBox;
  rows: number | null;
  linked: ReadonlySet<string>;
  state: 'focus' | 'near' | 'far';
  note: string | null;
}

const TableBox: React.FC<TableBoxProps> = ({ table, box, rows, linked, state, note }) => (
  <>
    <title>{table}</title>
    <rect width={BOX_WIDTH} height={box.height} rx={6} className={`fill-card ${state === 'focus' ? 'stroke-primary' : 'stroke-border'}`} strokeWidth={state === 'focus' ? 2 : 1} />
    <text x={10} y={17} className="fill-foreground font-mono text-xs font-semibold">
      {clip(table, 29)}
    </text>
    <text x={10} y={32} className="fill-muted-foreground text-2xs">
      {note ?? sizeLabel(rows)}
    </text>
    {(box.rows.length > 0 || box.hidden > 0) && <line x1={0} x2={BOX_WIDTH} y1={HEADER_HEIGHT} y2={HEADER_HEIGHT} className="stroke-border" />}
    {box.rows.map((column, i) => (
      <g key={column.name} transform={`translate(0 ${HEADER_HEIGHT + i * ROW_HEIGHT})`}>
        <title>{`${column.name} ${column.type}${column.isPrimaryKey ? ' (chave primária)' : ''}`}</title>
        <text x={10} y={14} className={`font-mono text-2xs ${linked.has(column.name) || column.isPrimaryKey ? 'fill-foreground' : 'fill-muted-foreground'} ${column.isPrimaryKey ? 'font-semibold' : ''}`}>
          {clip(column.name, 20)}
        </text>
        <text x={BOX_WIDTH - 10} y={14} textAnchor="end" className="fill-muted-foreground text-2xs">
          {`${clip(column.type, 13)}${column.isPrimaryKey ? ' PK' : ''}`}
        </text>
      </g>
    ))}
    {box.hidden > 0 && (
      <text x={10} y={HEADER_HEIGHT + box.rows.length * ROW_HEIGHT + 14} className="fill-muted-foreground text-2xs">
        {box.rows.length > 0 ? 'mais ' : ''}
        {box.hidden} {box.hidden === 1 ? 'coluna' : 'colunas'}
      </text>
    )}
  </>
);

/** Desenho das tabelas: arrastar o fundo move, a roda aproxima, clicar numa tabela a escolhe e arrastá-la muda o lugar. */
export const DiagramCanvas: React.FC<DiagramCanvasProps> = ({ diagram, svgRef }) => {
  const { placed, boxes, edges, focus, index, select, move } = diagram;
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 });
  const drag = useRef<{ table: string | null; x: number; y: number; moving: boolean } | null>(null);
  const boxesRef = useRef(boxes);
  boxesRef.current = boxes;

  const fit = useCallback(() => {
    const area = svgRef.current?.getBoundingClientRect();
    if (!area || area.width === 0) return;
    const b = diagramBounds(boxesRef.current.values());
    const scale = Math.max(MIN_SCALE, Math.min(1.1, area.width / b.width, area.height / b.height));
    setView({ scale, x: area.width / 2 - (b.x + b.width / 2) * scale, y: area.height / 2 - (b.y + b.height / 2) * scale });
  }, [svgRef]);

  // Entrou ou saiu tabela, ou as colunas dela chegaram: mostra tudo. Arrastar não muda esta conta
  const shape = placed.map((p) => `${p.table}:${boxes.get(p.table)?.height ?? 0}`).join('|');
  useLayoutEffect(fit, [fit, shape]);

  const zoom = useCallback((factor: number, at?: { x: number; y: number }) => {
    const area = svgRef.current?.getBoundingClientRect();
    if (!area) return;
    const point = at ?? { x: area.width / 2, y: area.height / 2 };
    setView((v) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor));
      const ratio = scale / v.scale;
      return { scale, x: point.x - (point.x - v.x) * ratio, y: point.y - (point.y - v.y) * ratio };
    });
  }, [svgRef]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    // O onWheel do React é passivo: sem preventDefault, a janela rolaria junto
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const area = svg.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0012), { x: e.clientX - area.left, y: e.clientY - area.top });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [svgRef, zoom]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const table = (e.target as Element).closest('[data-table]')?.getAttribute('data-table') ?? null;
    drag.current = { table, x: e.clientX, y: e.clientY, moving: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moving && Math.hypot(dx, dy) < DRAG_START) return;
    drag.current = { ...d, x: e.clientX, y: e.clientY, moving: true };
    if (d.table) move(d.table, dx / view.scale, dy / view.scale);
    else setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.table && !d.moving) select(d.table);
  };

  const touching = useMemo(() => new Set(edges.filter((e) => e.child === focus || e.parent === focus).flatMap((e) => [e.child, e.parent])), [edges, focus]);
  const linkedOf = (table: string) =>
    new Set(edges.flatMap((e) => [...(e.child === table ? e.pairs.map((p) => p.child) : []), ...(e.parent === table ? e.pairs.map((p) => p.parent) : [])]));
  const zoomButton = 'p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer';

  return (
    <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-md border border-border bg-background">
      <svg
        ref={svgRef}
        role="group"
        aria-label="Diagrama das tabelas"
        className="h-full w-full touch-none cursor-grab active:cursor-grabbing select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <g data-diagram transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
          {edges.map((edge) => {
            const child = boxes.get(edge.child);
            const parent = boxes.get(edge.parent);
            if (!child || !parent) return null;
            const path = edgePath(edge, child, parent);
            const strong = edge.child === focus || edge.parent === focus;
            const color = strong ? 'stroke-primary' : 'stroke-muted-foreground';
            return (
              <g key={edge.id} data-edge={edge.id} fill="none" opacity={strong ? 1 : 0.55}>
                <title>{edgeTitle(edge)}</title>
                <path d={path.line} fill="none" className={color} strokeWidth={1.5} strokeDasharray={edge.origin === 'guessed' ? '5 4' : undefined} />
                <path d={path.marks} fill="none" className={color} strokeWidth={1.5} />
                <path d={path.line} fill="none" stroke="transparent" strokeWidth={12} />
              </g>
            );
          })}
          {placed.map(({ table }) => {
            const box = boxes.get(table);
            if (!box) return null;
            const state = table === focus ? 'focus' : touching.has(table) ? 'near' : 'far';
            return (
              <g
                key={table}
                data-table={table}
                role="button"
                tabIndex={0}
                aria-label={`Tabela ${table}`}
                aria-pressed={state === 'focus'}
                transform={`translate(${box.x} ${box.y})`}
                className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  select(table);
                }}
              >
                <TableBox
                  table={table}
                  box={box}
                  rows={index?.rowEstimates[table] ?? null}
                  linked={linkedOf(table)}
                  state={state}
                  note={diagram.readErrorOf(table) ? 'não deu para ler as colunas' : diagram.isReading(table) ? 'lendo colunas...' : null}
                />
              </g>
            );
          })}
        </g>
      </svg>

      <div className="absolute bottom-2 left-2 flex overflow-hidden rounded-md border border-border bg-card">
        <button type="button" onClick={() => zoom(1.25)} title="Aproximar" aria-label="Aproximar" className={zoomButton}>
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => zoom(0.8)} title="Afastar" aria-label="Afastar" className={zoomButton}>
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={fit} title="Mostrar todas as tabelas" aria-label="Mostrar todas as tabelas" className={zoomButton}>
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-2 right-3 flex items-center gap-3 text-2xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-6 border-t-2 border-muted-foreground" /> chave do banco
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-6 border-t-2 border-dashed border-muted-foreground" /> pelo nome da coluna
        </span>
      </p>
    </div>
  );
};
