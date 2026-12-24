import { ArrowLeft, Camera, ChevronDown, FileText, FolderOpen, RefreshCw, Send, Sparkles } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { spikeSectionStatus, type SpikeSectionStatus } from '../../../../../shared/spikeChecks';
import { SPIKE_SECTIONS, SPIKE_VERDICTS, SPIKE_VERDICT_LABEL, type SpikeSectionId, type SpikeTextSectionId, type SpikeVerdict } from '../../../../../shared/spikeDocument';
import { proposeSpikeSummary } from '../../../../../shared/spikeView';
import type { SpikeController, SpikeSaveState } from '../../../hooks/evidence/useSpike';
import { SpikeFindings } from './SpikeFindings';
import { SpikePublishModal } from './SpikePublishModal';
import { DecisionsEditor, NextStepsEditor, QuestionsEditor, RisksEditor } from './SpikeLists';
import { BTN, BTN_PRIMARY, BTN_SM, CARD, INPUT, LABEL, TEXTAREA, newId } from './spikeUi';

const SAVE_LABEL: Record<SpikeSaveState, string> = { saved: 'Salvo', saving: 'Salvando…', pending: 'Alterações a salvar', error: 'Não foi possível salvar' };
const STATUS_DOT: Record<SpikeSectionStatus, string> = { done: 'bg-success', partial: 'bg-warning', empty: 'border border-border' };
const STATUS_TEXT: Record<SpikeSectionStatus, string> = { done: 'pronta', partial: 'incompleta', empty: 'falta preencher' };
const VERDICT_ON: Record<SpikeVerdict, string> = {
  // text-background: claro sobre o tom escuro do tema claro, escuro sobre o tom vivo do tema escuro.
  viable: 'bg-success text-background border-success',
  viable_with_caveats: 'bg-warning text-background border-warning',
  unproven: 'bg-warning text-background border-warning',
  not_viable: 'bg-danger text-background border-danger',
  blocked: 'bg-danger text-background border-danger'
};
const KIND_LABEL = { print: 'print', api: 'API', sql: 'SQL', text: 'texto' } as const;
const TEXT_IDS = new Set<SpikeSectionId>(['context', 'done', 'limitations', 'repeat', 'comparison', 'glossary']);

interface Props {
  spike: SpikeController;
  /** Abre a sessão de evidência ligada ao Spike, para capturar prints e provas. */
  onOpenSession: (sessionId: string) => void;
  onOpenFolder: (sessionId: string) => void;
}

/** Edição do documento de Spike: resumo no alto, seções à esquerda, editor ao centro e evidências da sessão à direita. */
export const SpikeWorkspace: React.FC<Props> = ({ spike, onOpenSession, onOpenFolder }) => {
  const view = spike.view;
  const [section, setSection] = useState<SpikeSectionId>('summary');
  const [menu, setMenu] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const sessionId = view?.doc.sessionId;
  useEffect(() => {
    setSection('summary');
    setPublishing(false);
  }, [sessionId]);
  if (!view) return null;
  const { doc, steps, problems, folderFiles } = view;
  // Anexo citado que saiu da pasta continua na lista, marcado, para a pessoa poder desmarcar.
  const attachmentNames = [...new Set([...folderFiles, ...doc.attachments])];
  const toggleAttachment = (name: string) => spike.change({ attachments: doc.attachments.includes(name) ? doc.attachments.filter((a) => a !== name) : [...doc.attachments, name] });
  const def = SPIKE_SECTIONS.find((s) => s.id === section) ?? SPIKE_SECTIONS[0];
  const included = steps.filter((s) => s.ref).length;
  const toggleStep = (id: string) => spike.change({ excludedStepIds: doc.excludedStepIds.includes(id) ? doc.excludedStepIds.filter((x) => x !== id) : [...doc.excludedStepIds, id] });
  const hours = (value: string): number | undefined => (value.trim() === '' || Number.isNaN(Number(value.replace(',', '.'))) ? undefined : Number(value.replace(',', '.')));

  return (
    <div className="flex flex-col gap-3 2xl:min-h-0 2xl:flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground">{['Spike', doc.issueKey].filter(Boolean).join(' · ')} · <span className={spike.saveState === 'error' ? 'text-danger' : ''}>{SAVE_LABEL[spike.saveState]}</span></div>
          <input className="w-full bg-transparent text-lg font-semibold text-foreground truncate rounded-[8px] px-1 -mx-1 focus:outline-hidden focus:ring-2 focus:ring-ring" aria-label="Título do Spike" value={doc.title} onChange={(e) => spike.change({ title: e.target.value })} />
        </div>
        <button type="button" className={BTN} onClick={() => void spike.close()}>
          <ArrowLeft className="w-3.5 h-3.5" /> Voltar à lista
        </button>
        <div className="relative" onMouseLeave={() => setMenu(false)}>
          <button type="button" className={BTN} disabled={spike.busy} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <FileText className="w-3.5 h-3.5" /> {spike.busy ? 'Gerando…' : 'Gerar documento'} <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {menu && (
            <div role="menu" className="absolute right-0 top-full pt-1 z-20 min-w-[220px]">
              <div className="rounded-[10px] border border-border bg-card shadow-lg py-1">
                {([['PDF', true], ['HTML', false]] as const).map(([label, pdf]) => (
                  <button key={label} type="button" role="menuitem" className="w-full px-3 py-2 text-left text-sm text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer" onClick={() => { setMenu(false); void spike.report(pdf); }}>
                    <FileText className="w-3.5 h-3.5" /> Gerar e abrir em {label}
                  </button>
                ))}
                <button type="button" role="menuitem" className="w-full px-3 py-2 text-left text-sm text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer border-t border-border" onClick={() => { setMenu(false); onOpenFolder(doc.sessionId); }}>
                  <FolderOpen className="w-3.5 h-3.5" /> Abrir pasta
                </button>
              </div>
            </div>
          )}
        </div>
        <button type="button" className={BTN_PRIMARY} disabled={spike.busy} onClick={() => setPublishing(true)}>
          <Send className="w-3.5 h-3.5" /> Publicar no Jira
        </button>
      </div>
      {publishing && <SpikePublishModal spike={spike} onClose={() => setPublishing(false)} />}

      <div className={`${CARD} p-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.9fr)] border-l-4 border-l-primary`}>
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-foreground">Resumo da conclusão</h2>
          <span className={LABEL}>Veredito</span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Veredito">
            {SPIKE_VERDICTS.map((v) => (
              <button key={v} type="button" role="radio" aria-checked={doc.verdict === v} onClick={() => spike.change({ verdict: doc.verdict === v ? undefined : v })}
                className={`px-2.5 py-1 rounded-[8px] border text-xs font-semibold cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring ${doc.verdict === v ? VERDICT_ON[v] : 'bg-card text-muted-foreground border-border hover:bg-muted'}`}>
                {SPIKE_VERDICT_LABEL[v]}
              </button>
            ))}
          </div>
        </div>
        <label className="block space-y-1">
          <span className={LABEL}>A conclusão em uma frase</span>
          <textarea className={`${TEXTAREA} font-medium`} rows={3} placeholder="A origem já tem os dados, mas o destino não tem onde gravar." value={doc.headline ?? ''} onChange={(e) => spike.change({ headline: e.target.value })} />
        </label>
        <div className="rounded-[10px] bg-accent/60 p-3 text-[13px] space-y-1">
          <span className={LABEL}>{problems.length ? `Falta para publicar (${problems.length})` : 'Pronto para publicar'}</span>
          {problems.length === 0 && <p className="text-foreground">Resumo e seções obrigatórias preenchidos.</p>}
          <ul className="space-y-0.5 max-h-24 overflow-auto">
            {problems.map((p, i) => (
              <li key={`${p.section}-${i}`}>
                <button type="button" className="text-left text-accent-foreground hover:underline cursor-pointer" onClick={() => setSection(p.section)}>{p.message}</button>
              </li>
            ))}
          </ul>
          {problems.length > 0 && <p className="text-xs text-muted-foreground">O documento pode ser gerado assim mesmo: sai marcado como rascunho.</p>}
        </div>
      </div>

      <div className="grid gap-3 content-start lg:grid-cols-[220px_minmax(0,1fr)] 2xl:grid-cols-[240px_minmax(0,1fr)_340px] 2xl:flex-1 2xl:min-h-0">
        <nav className={`${CARD} p-2 self-start 2xl:self-stretch 2xl:overflow-auto`} aria-label="Seções do documento">
          {SPIKE_SECTIONS.map((s) => {
            const status = spikeSectionStatus(doc, s.id, steps.length);
            return (
              <button key={s.id} type="button" aria-current={section === s.id} onClick={() => setSection(s.id)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[10px] text-left text-sm cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring ${section === s.id ? 'bg-accent text-accent-foreground font-semibold' : 'text-foreground hover:bg-muted'}`}>
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${STATUS_DOT[status]}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{s.number ? `${s.number}. ` : ''}{s.title}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{STATUS_TEXT[status]}{s.required ? '' : ' · opcional'}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <section className={`${CARD} p-4 space-y-3 2xl:overflow-auto`} aria-label={def.title}>
          <div>
            <h3 className="text-base font-semibold text-foreground">{def.number ? `${def.number}. ` : ''}{def.title}</h3>
            <p className="text-[13px] text-muted-foreground">{def.hint}</p>
          </div>
          {section === 'summary' && (
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-[1fr_130px_130px]">
                <label className="block space-y-1"><span className={LABEL}>Autor</span><input className={INPUT} value={doc.author ?? ''} onChange={(e) => spike.change({ author: e.target.value })} /></label>
                <label className="block space-y-1"><span className={LABEL}>Horas previstas</span><input className={INPUT} inputMode="decimal" defaultValue={doc.hoursPlanned ?? ''} key={`p-${doc.sessionId}`} onBlur={(e) => spike.change({ hoursPlanned: hours(e.target.value) })} /></label>
                <label className="block space-y-1"><span className={LABEL}>Horas gastas</span><input className={INPUT} inputMode="decimal" defaultValue={doc.hoursSpent ?? ''} key={`s-${doc.sessionId}`} onBlur={(e) => spike.change({ hoursSpent: hours(e.target.value) })} /></label>
              </div>
              <QuestionsEditor doc={doc} change={spike.change} />
              <DecisionsEditor doc={doc} change={spike.change} />
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <button type="button" className={BTN_SM} disabled={doc.findings.length === 0} onClick={() => spike.change(proposeSpikeSummary(doc, newId))}>
                  <Sparkles className="w-3.5 h-3.5" /> Propor resumo pelas conclusões
                </button>
                <span className="text-xs text-muted-foreground">Preenche só o que está vazio: situação e resposta das dúvidas, decisões e veredito, a partir dos achados. A frase de conclusão é sua.</span>
              </div>
            </div>
          )}
          {TEXT_IDS.has(section) && (
            <>
              <textarea className={`${TEXTAREA} min-h-[320px] font-mono text-[13px] leading-relaxed`} aria-label={def.title} value={doc.sections[section as SpikeTextSectionId] ?? ''}
                onChange={(e) => spike.change({ sections: { ...doc.sections, [section]: e.target.value } })} />
              <p className="text-xs text-muted-foreground">Aceita lista com "- ", subtítulo com "### ", tabela com "|" e bloco de código entre linhas de ```.</p>
            </>
          )}
          {section === 'evidence' && <p className="text-[13px] text-muted-foreground">As evidências vêm da sessão ligada a este Spike. Marque ao lado as que entram no documento; elas saem numeradas (3.1, 3.2…) e podem ser ligadas aos achados da seção 4.</p>}
          {section === 'findings' && <SpikeFindings doc={doc} steps={steps} change={spike.change} />}
          {section === 'risks' && <RisksEditor doc={doc} change={spike.change} />}
          {section === 'nextSteps' && <NextStepsEditor doc={doc} change={spike.change} />}
        </section>

        <aside className={`${CARD} p-3 space-y-2 lg:col-span-2 2xl:col-span-1 2xl:overflow-auto`} aria-label="Evidências da sessão">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground flex-1">Evidências da sessão</h3>
            <button type="button" className={BTN_SM} title="Atualiza a lista depois de capturar novas provas" aria-label="Atualizar evidências" onClick={() => void spike.reload()}>
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button type="button" className={BTN_SM} onClick={() => onOpenSession(doc.sessionId)}>
              <Camera className="w-3.5 h-3.5" /> Abrir sessão
            </button>
          </div>
          <p className="text-xs text-muted-foreground">{steps.length === 0 ? 'Capture prints, chamadas de API e consultas em "Abrir sessão". Elas aparecem aqui.' : `${included} de ${steps.length} no documento.`}</p>
          {steps.map((s) => (
            <label key={s.id} className="flex items-center gap-2.5 border border-border rounded-[10px] bg-background/60 px-2.5 py-2 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 accent-primary" checked={!!s.ref} onChange={() => toggleStep(s.id)} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground truncate">{s.ref ? `${s.ref} ` : ''}{s.title || 'Passo sem título'}</span>
                <span className="block text-xs text-muted-foreground">{s.kinds.length ? s.kinds.map((k) => KIND_LABEL[k]).join(' · ') : 'anotação'}{s.ref ? '' : ' · fora do documento'}</span>
              </span>
            </label>
          ))}
          <div className="border-t border-border pt-2 space-y-1.5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground flex-1">Anexos</h3>
              <button type="button" className={BTN_SM} onClick={() => onOpenFolder(doc.sessionId)}>
                <FolderOpen className="w-3.5 h-3.5" /> Abrir pasta
              </button>
            </div>
            <p className="text-xs text-muted-foreground">Auditorias e payloads que o documento cita. Coloque os arquivos na pasta da sessão, atualize a lista e marque os que vão para o Jira junto com o PDF.</p>
            {attachmentNames.map((name) => (
              <label key={name} className="flex items-center gap-2.5 px-1 py-1 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-primary" checked={doc.attachments.includes(name)} onChange={() => toggleAttachment(name)} />
                <span className="min-w-0 flex-1 text-[13px] font-mono text-foreground truncate" title={name}>{name}</span>
                {!folderFiles.includes(name) && <span className="text-xs text-warning">não está na pasta</span>}
              </label>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
