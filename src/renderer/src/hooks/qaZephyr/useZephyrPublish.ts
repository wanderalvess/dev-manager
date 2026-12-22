import { useEffect, useState } from 'react';
import { parseJiraIssueKey } from '../../../../shared/jiraIssueVersions';
import {
  cycleProblems,
  emptyStep,
  parseCaseKeys,
  projectKeyOf,
  publishProblems,
  type ZephyrCaseDraft,
  type ZephyrFieldValue,
  type ZephyrProjectInfo,
  type ZephyrPublishInput,
  type ZephyrServerOption,
  type ZephyrSuggestedCase
} from '../../../../shared/zephyrCases';
import { errorText } from '../../components/qaZephyr/styles';

const STORE = 'qaZephyr.publish';
type Fields = Record<string, ZephyrFieldValue>;
interface Saved { issue: string; workspace: string; serverId: string; folder: string; cases: ZephyrCaseDraft[] }

export const newCase = (from?: ZephyrSuggestedCase): ZephyrCaseDraft => ({ id: crypto.randomUUID(), ...(from ?? { name: '', objective: '', precondition: '', steps: [emptyStep()] }) });
const isBlank = (c: ZephyrCaseDraft) => !c.name.trim() && !c.objective.trim() && !c.precondition.trim() && c.steps.every((s) => !s.description.trim() && !s.testData.trim() && !s.expectedResult.trim());

function load(): Partial<Saved> {
  try {
    return (JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}) as Partial<Saved>;
  } catch {
    return {};
  }
}

/** Estado da aba "Publicar no Zephyr". O rascunho fica salvo neste computador até os casos serem publicados. */
export function useZephyrPublish(isActive: boolean) {
  const [saved] = useState(load);
  const [servers, setServers] = useState<ZephyrServerOption[] | null>(null);
  const [serverId, setServerId] = useState(saved.serverId ?? '');
  const [issue, setIssue] = useState(saved.issue ?? '');
  const [workspace, setWorkspace] = useState(saved.workspace ?? '');
  const [folder, setFolder] = useState(saved.folder ?? '');
  const [priority, setPriority] = useState('');
  const [cases, setCases] = useState<ZephyrCaseDraft[]>(() => (saved.cases?.length ? saved.cases : [newCase()]));
  const [project, setProject] = useState<ZephyrProjectInfo | null>(null);
  const [caseFields, setCaseFields] = useState<Fields>({});
  const [cycleFields, setCycleFields] = useState<Fields>({});
  const [cycleName, setCycleName] = useState('');
  const [cycleKeys, setCycleKeys] = useState('');
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'' | 'project' | 'suggest' | 'publish' | 'cycle'>('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const issueKey = parseJiraIssueKey(issue) ?? '';
  const projectKey = issueKey ? projectKeyOf(issueKey) : '';
  // Campos e pastas valem só para o projeto carregado: outra issue de outro projeto pede para carregar de novo
  const ready = !!project && project.projectKey === projectKey;
  const usable = servers?.filter((s) => s.supported) ?? [];

  useEffect(() => {
    if (!isActive) return;
    window.electronAPI
      .zephyrCasesServers()
      .then((list) => {
        setServers(list);
        const ok = list.filter((s) => s.supported);
        setServerId((prev) => (ok.some((s) => s.id === prev) ? prev : ok[0]?.id ?? ''));
      })
      .catch((err) => {
        setServers([]);
        setMessage({ ok: false, text: errorText(err) });
      });
  }, [isActive]);

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({ issue, workspace, serverId, folder, cases } satisfies Saved));
  }, [issue, workspace, serverId, folder, cases]);

  const run = async (kind: Exclude<typeof busy, ''>, fn: () => Promise<void>) => {
    setBusy(kind);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy('');
    }
  };

  const target = { serverId, projectKey, workspace };
  const loadProject = () =>
    run('project', async () => {
      const info = await window.electronAPI.zephyrCasesProject(target);
      setProject(info);
      setCaseFields(info.caseDefaults);
      setCycleFields(info.cycleDefaults);
      setPriority('');
      setCycleName((prev) => prev || `Ciclo ${issueKey}`);
      if (info.warnings.length) setMessage({ ok: false, text: `Projeto carregado, com ressalvas: ${info.warnings.join(' ')}` });
    });

  const suggest = () =>
    run('suggest', async () => {
      const list = await window.electronAPI.zephyrCasesSuggest(issueKey);
      setCases((prev) => [...prev.filter((c) => !isBlank(c)), ...list.map(newCase)]);
      setMessage({ ok: true, text: `${list.length} caso(s) sugerido(s). Revise cada um antes de publicar: a IA pode errar.` });
    });

  const publishInput: ZephyrPublishInput = { ...target, issueKey, folder, priority, customFields: caseFields, cases };
  const problems = ready ? publishProblems(publishInput, project.caseFields) : [];
  const publish = () =>
    run('publish', async () => {
      setFailures({});
      const res = await window.electronAPI.zephyrCasesPublish(publishInput);
      const done = new Set(res.created.map((c) => c.id));
      setCases((prev) => {
        const rest = prev.filter((c) => !done.has(c.id));
        return rest.length ? rest : [newCase()];
      });
      setFailures(Object.fromEntries(res.failed.map((f) => [f.id, f.error])));
      const keys = res.created.map((c) => c.key).filter(Boolean);
      setCycleKeys((prev) => [prev.trim(), ...keys].filter(Boolean).join('\n'));
      setMessage({
        ok: res.failed.length === 0,
        text: [`${res.created.length} caso(s) criado(s)${keys.length ? `: ${keys.join(', ')}` : ''}.`, res.failed.length ? `${res.failed.length} não confirmado(s): veja o motivo em cada caso antes de reenviar.` : '', ...res.warnings].filter(Boolean).join(' ')
      });
    });

  const parsedKeys = parseCaseKeys(cycleKeys);
  const cycleInput = { ...target, issueKey, name: cycleName, folder: '', caseKeys: [...parsedKeys.keys, ...parsedKeys.invalid], customFields: cycleFields };
  const cycleIssues = ready ? cycleProblems(cycleInput, project.cycleFields) : [];
  const createCycle = () =>
    run('cycle', async () => {
      const res = await window.electronAPI.zephyrCasesCreateCycle(cycleInput);
      setCycleKeys('');
      setMessage({ ok: true, text: [`Ciclo ${res.key} criado com ${cycleInput.caseKeys.length} caso(s).`, ...res.warnings].join(' ') });
    });

  return {
    servers, usable, serverId, issue, issueKey, projectKey, workspace, folder, priority, cases, project: ready ? project : null,
    caseFields, cycleFields, cycleName, cycleKeys, failures, busy, message, problems, cycleIssues,
    setServerId: (id: string) => { setServerId(id); setProject(null); },
    setWorkspace: (dir: string) => { setWorkspace(dir); setProject(null); },
    setIssue, setFolder, setPriority, setCycleName, setCycleKeys,
    setCaseField: (name: string, v: ZephyrFieldValue) => setCaseFields((p) => ({ ...p, [name]: v })),
    setCycleField: (name: string, v: ZephyrFieldValue) => setCycleFields((p) => ({ ...p, [name]: v })),
    updateCase: (next: ZephyrCaseDraft) => setCases((p) => p.map((c) => (c.id === next.id ? next : c))),
    removeCase: (id: string) => setCases((p) => (p.length > 1 ? p.filter((c) => c.id !== id) : [newCase()])),
    addCase: () => setCases((p) => [...p, newCase()]),
    loadProject, suggest, publish, createCycle
  };
}
