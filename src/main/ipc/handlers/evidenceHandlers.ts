import { DevContextCollector } from '../../services/evidence/devContextCollector';
import { app, BrowserWindow, desktopCapturer, globalShortcut, ipcMain, net, screen, session, shell } from 'electron';
import crypto from 'crypto';
import path from 'path';
import type { EvidenceReportOptions } from '../../../shared/evidenceReportOptions';
import {
  EVIDENCE_AUTO_ERROR_EVENT,
  EVIDENCE_AUTO_EVENT,
  EVIDENCE_HOTKEY,
  EVIDENCE_HOTKEY_EVENT,
  EVIDENCE_HOTKEY_STEP_EVENT,
  EVIDENCE_REPLAY_ABORT_HOTKEY,
  EVIDENCE_REPLAY_EVENT,
  isValidSessionId,
  type EvidenceBlockInput,
  type EvidenceCaptureSource,
  type EvidenceHotkeyResult,
  type EvidenceHotkeyStepResult,
  type EvidenceReplayProgress,
  type EvidenceReplayResult,
  type EvidenceReportLayout,
  type EvidenceSessionInput,
  type EvidenceStep
} from '../../../shared/evidenceTypes';
import type { EvidenceCaseStep } from '../../../shared/evidenceCaseSteps';
import { EvidenceService } from '../../services/EvidenceService';
import { sanitizeReplayOptions } from '../../../shared/evidenceReplayOptions';
import { InputReplayer, computeClickMarker, isClickOnOwnApp, startClickWatcher, type RawClick, type RawClickMonitor } from '../../services/evidence/inputAutomation';
import { safeSend } from '../../utils/ipcSend';
import type { IpcContext } from '../ipcContext';
import { registerSpikeHandlers } from './spikeHandlers';
import { registerIssueRunHandlers } from './issueRunHandlers';
import { registerZephyrSuggestHandler } from './zephyrCasesHandlers';

async function renderPdf(htmlPath: string): Promise<Buffer> {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    await win.loadFile(htmlPath);
    return await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4', preferCSSPageSize: true });
  } finally {
    win.destroy();
  }
}

async function captureScreenPng(sourceId?: string): Promise<Buffer> {
  // O Electron reduz a miniatura para caber neste tamanho: use o maior monitor para não degradar um secundário maior que o principal.
  const thumbnailSize = screen.getAllDisplays().reduce(
    (max, d) => ({ width: Math.max(max.width, Math.round(d.size.width * d.scaleFactor)), height: Math.max(max.height, Math.round(d.size.height * d.scaleFactor)) }),
    { width: 1, height: 1 }
  );
  const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize });
  // Origem escolhida que sumiu: melhor avisar do que fotografar outra tela sem o QA perceber.
  if (sourceId && !sources.some((s) => s.id === sourceId)) throw new Error('A tela ou janela escolhida em "Capturar de" não está mais aberta. Escolha outra e tente de novo.');
  const source = sources.find((s) => (sourceId ? s.id === sourceId : s.id.startsWith('screen:')));
  if (!source || source.thumbnail.isEmpty()) throw new Error('Não consegui capturar a tela.');
  return source.thumbnail.toPNG();
}

const toBuffer = (data: unknown): Buffer => {
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  throw new Error('Dados inválidos.');
};

const decodePngDataUrl = (dataUrl: unknown): Buffer | null => {
  if (typeof dataUrl !== 'string') return null;
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  return m ? Buffer.from(m[1], 'base64') : null;
};

/**
 * Nome legível de cada monitor, por display_id. O Electron só chama de "Tela 1/2" (ordem arbitrária, nada diz qual é qual);
 * aqui o número segue a posição física (esquerda → direita) e o rótulo traz o principal, o lado e a resolução.
 */
function monitorLabels(): Map<string, string> {
  const displays = [...screen.getAllDisplays()].sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
  const primary = screen.getPrimaryDisplay();
  const labels = new Map<string, string>();
  displays.forEach((d, i) => {
    const where =
      d.id === primary.id
        ? 'principal'
        : d.bounds.x + d.bounds.width <= primary.bounds.x
          ? 'à esquerda do principal'
          : d.bounds.x >= primary.bounds.x + primary.bounds.width
            ? 'à direita do principal'
            : d.bounds.y < primary.bounds.y
              ? 'acima do principal'
              : 'abaixo do principal';
    const res = `${Math.round(d.size.width * d.scaleFactor)}×${Math.round(d.size.height * d.scaleFactor)}`;
    labels.set(String(d.id), displays.length > 1 ? `Monitor ${i + 1} · ${where} · ${res}` : `Monitor único · ${res}`);
  });
  return labels;
}

/** Evidências de desenvolvimento/teste (prints, gravação, relatório, Jira). Canais: evidence:* */
export function registerEvidenceHandlers(ctx: IpcContext): void {
  const { mainWindow, configService, gitAzureService, karafService, oracleTracerCaptureService } = ctx;
  // Ambiente do dev e provas técnicas do passo (log do Karaf, SQL do Oracle), com os serviços que o app já tem.
  const devContext = new DevContextCollector({
    getProjectInfo: (p) => gitAzureService.getProjectInfo(p, true),
    getCommitHistory: (p, n) => gitAzureService.getCommitHistory(p, n),
    getDatabases: () => configService.getSettings().databaseConnections ?? [],
    isKarafRunning: () => karafService.isKarafRunning(),
    getKarafLog: (n) => karafService.getKarafLog(n),
    listOracleCaptures: () => oracleTracerCaptureService.listCaptures()
  });
  const service = new EvidenceService({
    rootDir: path.join(path.dirname(configService.getConfigFilePath()), 'evidencias'),
    getSettings: () => configService.getSettings(),
    fetchImpl: ((input: string, init?: RequestInit) => net.fetch(input, init)) as typeof fetch,
    renderPdf
  });

  // O fluxo "Testar pela issue" cria e publica evidências: usa a mesma instância do serviço.
  registerIssueRunHandlers(ctx, service);
  registerZephyrSuggestHandler(ctx, service);
  registerSpikeHandlers(service);

  let activeSessionId: string | null = null;
  let activeSourceId: string | undefined;
  let hotkeyStepTarget: { sessionId: string; stepId: string } | null = null;
  let recordingSourceId: string | null = null;

  // O app nega todas as permissões por padrão; a gravação usa getDisplayMedia, atendido aqui só para a janela principal.
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const foreignFrame =
      !!request.frame &&
      !mainWindow.isDestroyed() &&
      request.frame.processId !== mainWindow.webContents.mainFrame.processId;
    if (foreignFrame) {
      console.warn('[evidence] captura de tela recusada: frame externo');
      return callback({});
    }
    const wantsWindow = !!recordingSourceId && !recordingSourceId.startsWith('screen:');
    desktopCapturer
      .getSources({ types: wantsWindow ? ['screen', 'window'] : ['screen'], thumbnailSize: { width: 0, height: 0 } })
      .then((sources) => {
        // Fonte escolhida que sumiu (janela fechada) recusa a captura: gravar outra tela no lugar exporia o que não foi pedido
        const source = recordingSourceId ? sources.find((s) => s.id === recordingSourceId) : sources[0];
        if (!source) console.warn('[evidence] nenhuma fonte de tela encontrada');
        callback(source ? { video: source } : {});
      })
      .catch((err) => {
        console.warn('[evidence] desktopCapturer falhou', err);
        callback({});
      });
  });
  // Devolve se a fonte ainda existe, para a tela avisar antes de tentar gravar.
  ipcMain.handle('evidence:set-recording-source', async (_, sourceId: string | null): Promise<boolean> => {
    recordingSourceId = typeof sourceId === 'string' && sourceId ? sourceId : null;
    if (!recordingSourceId) return true;
    const wanted = recordingSourceId;
    const sources = await desktopCapturer.getSources({ types: wanted.startsWith('screen:') ? ['screen'] : ['window'], thumbnailSize: { width: 0, height: 0 } });
    return sources.some((s) => s.id === wanted);
  });

  const requireId = (id: unknown): string => {
    if (!isValidSessionId(id)) throw new Error('Sessão inválida.');
    return id;
  };

  ipcMain.handle('evidence:root-dir', () => service.getRootDir());
  ipcMain.handle('evidence:list', () => service.list());
  ipcMain.handle('evidence:create', (_, input: EvidenceSessionInput) => service.createSession(input));
  ipcMain.handle('evidence:get', (_, id: string) => service.get(requireId(id)));
  ipcMain.handle('evidence:delete', (_, id: string) => {
    service.deleteSession(requireId(id));
    if (activeSessionId === id) activeSessionId = null;
    return true;
  });
  ipcMain.handle('evidence:set-active', (_, id: string | null, sourceId?: unknown) => {
    activeSessionId = id ? requireId(id) : null;
    activeSourceId = typeof sourceId === 'string' && sourceId ? sourceId : undefined;
    return true;
  });
  ipcMain.handle('evidence:set-hotkey-step', (_, id: unknown, stepId: unknown) => {
    hotkeyStepTarget = id && typeof stepId === 'string' && stepId ? { sessionId: requireId(id), stepId } : null;
    return true;
  });

  ipcMain.handle('evidence:list-sources', async (): Promise<EvidenceCaptureSource[]> => {
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 } });
    const labels = monitorLabels();
    return sources.map((s) => {
      const isScreen = s.id.startsWith('screen:');
      return { id: s.id, name: s.name, thumbnail: s.thumbnail.toDataURL(), isScreen, label: isScreen ? (labels.get(s.display_id) ?? s.name) : s.name };
    });
  });

  ipcMain.handle('evidence:capture', async (_, id: string, sourceId?: string, title?: string, stepId?: unknown) => {
    requireId(id);
    const png = await captureScreenPng(sourceId);
    return typeof stepId === 'string' && stepId ? service.setStepImage(id, stepId, png) : service.addStep(id, png, title);
  });
  ipcMain.handle('evidence:add-image', (_, id: string, dataUrl: string, title?: string) => {
    requireId(id);
    const png = decodePngDataUrl(dataUrl);
    // Sem imagem válida não vira passo: criaria uma nota vazia sem o QA perceber.
    if (!png) throw new Error('Imagem inválida: só PNG é aceito.');
    return service.addStep(id, png, title);
  });
  ipcMain.handle('evidence:set-step-image', (_, id: string, stepId: unknown, dataUrl: string) => {
    requireId(id);
    const png = decodePngDataUrl(dataUrl);
    if (!png) throw new Error('Imagem inválida: só PNG é aceito.');
    return service.setStepImage(id, typeof stepId === 'string' ? stepId : '', png);
  });
  ipcMain.handle('evidence:add-note', (_, id: string, title?: string) => service.addStep(requireId(id), null, title));
  ipcMain.handle('evidence:add-case-steps', (_, id: string, steps: unknown) => service.addCaseSteps(requireId(id), Array.isArray(steps) ? (steps as EvidenceCaseStep[]) : []));
  ipcMain.handle('evidence:publish-zephyr', (_, id: unknown, input: unknown) => {
    const v = (input ?? {}) as { cycleKey?: unknown; caseKey?: unknown; confirmed?: unknown; attachPrints?: unknown };
    return service.publishZephyrExecution(requireId(id), {
      cycleKey: typeof v.cycleKey === 'string' ? v.cycleKey : '',
      caseKey: typeof v.caseKey === 'string' ? v.caseKey : '',
      confirmed: v.confirmed === true,
      attachPrints: v.attachPrints !== false
    });
  });
  ipcMain.handle('evidence:resend-zephyr-prints', (_, id: unknown, confirmed: unknown) => service.resendZephyrPrints(requireId(id), confirmed === true));
  ipcMain.handle('evidence:fetch-zephyr-cycle', (_, key: unknown) => service.fetchZephyrCycle(typeof key === 'string' ? key : ''));
  ipcMain.handle('evidence:fetch-zephyr-issue-cases', (_, key: unknown) => service.fetchZephyrIssueCases(typeof key === 'string' ? key : ''));
  ipcMain.handle('evidence:import-zephyr-issue-cases', (_, caseKeys: unknown, base: unknown) => {
    const b = (base ?? {}) as { tester?: unknown; environment?: unknown };
    return service.importZephyrIssueCases(Array.isArray(caseKeys) ? caseKeys.filter((k): k is string => typeof k === 'string') : [], {
      tester: typeof b.tester === 'string' ? b.tester : undefined,
      environment: typeof b.environment === 'string' ? b.environment : undefined
    });
  });
  ipcMain.handle('evidence:import-zephyr-cycle', (_, key: unknown, caseKeys: unknown, base: unknown) => {
    const b = (base ?? {}) as { tester?: unknown; environment?: unknown };
    return service.importZephyrCycle(
      typeof key === 'string' ? key : '',
      Array.isArray(caseKeys) ? caseKeys.filter((k): k is string => typeof k === 'string') : [],
      { tester: typeof b.tester === 'string' ? b.tester : undefined, environment: typeof b.environment === 'string' ? b.environment : undefined }
    );
  });
  ipcMain.handle('evidence:fetch-zephyr-case', (_, key: unknown) => service.fetchZephyrCaseSteps(typeof key === 'string' ? key : ''));
  ipcMain.handle('evidence:update-session', (_, id: string, patch: Partial<EvidenceSessionInput>) => service.updateSession(requireId(id), patch ?? {}));
  ipcMain.handle(
    'evidence:update-step',
    (_, id: string, stepId: string, patch: Partial<Pick<EvidenceStep, 'title' | 'testData' | 'expected' | 'actual' | 'result'>>) =>
      service.updateStep(requireId(id), String(stepId), patch ?? {})
  );
  ipcMain.handle('evidence:delete-step', (_, id: string, stepId: string) => service.deleteStep(requireId(id), String(stepId)));
  ipcMain.handle('evidence:move-step', (_, id: string, stepId: string, direction: string) => {
    if (direction !== 'up' && direction !== 'down' && direction !== 'top' && direction !== 'bottom') throw new Error('Direção inválida.');
    return service.moveStep(requireId(id), String(stepId), direction);
  });
  ipcMain.handle('evidence:duplicate-step', (_, id: string, stepId: string) => service.duplicateStep(requireId(id), String(stepId)));
  ipcMain.handle('evidence:remove-screenshot', (_, id: string, stepId: string) => service.removeScreenshot(requireId(id), String(stepId)));
  ipcMain.handle('evidence:remove-video', (_, id: string, stepId: string) => service.removeVideo(requireId(id), String(stepId)));
  ipcMain.handle('evidence:save-video', (_, id: string, data: unknown) => service.saveVideo(requireId(id), toBuffer(data)));

  ipcMain.handle('evidence:add-block', (_, id: string, stepId: string, input: EvidenceBlockInput) =>
    service.addBlock(requireId(id), String(stepId), input ?? ({} as EvidenceBlockInput))
  );
  ipcMain.handle('evidence:update-block', (_, id: string, stepId: string, blockId: string, patch: Partial<EvidenceBlockInput>) =>
    service.updateBlock(requireId(id), String(stepId), String(blockId), patch ?? {})
  );
  ipcMain.handle('evidence:delete-block', (_, id: string, stepId: string, blockId: string) =>
    service.deleteBlock(requireId(id), String(stepId), String(blockId))
  );

  ipcMain.handle('evidence:report', (_, id: string, withPdf: boolean, layout?: EvidenceReportLayout, options?: EvidenceReportOptions) =>
    service.generateReport(requireId(id), !!withPdf, layout === 'slides' ? 'slides' : 'document', options)
  );
  ipcMain.handle('evidence:open-folder', async (_, id?: string) => {
    const target = id ? service.getSessionDir(requireId(id)) : service.getRootDir();
    return (await shell.openPath(target)) === '';
  });
  ipcMain.handle('evidence:open-file', async (_, id: string, name: 'html' | 'pdf', layout?: EvidenceReportLayout) => {
    const base = service.reportBaseName(requireId(id), layout === 'slides' ? 'slides' : 'document');
    const file = path.join(service.getSessionDir(requireId(id)), `${base}.${name === 'pdf' ? 'pdf' : 'html'}`);
    return (await shell.openPath(file)) === '';
  });
  ipcMain.handle('evidence:save-image', (_, id: string, name: string, dataUrl: string) => {
    const png = decodePngDataUrl(dataUrl);
    if (!png) throw new Error('Imagem inválida.');
    return service.replaceImage(requireId(id), String(name ?? ''), png);
  });
  ipcMain.handle('evidence:get-image', (_, id: string, name: string) => service.getImageDataUrl(requireId(id), String(name ?? '')));
  ipcMain.handle('evidence:get-video', (_, id: string, name: string) => service.getVideoDataUrl(requireId(id), String(name ?? '')));
  ipcMain.handle('evidence:dev-environment', (_, projectPath: unknown) => devContext.environment(typeof projectPath === 'string' ? projectPath : undefined));
  // Anexa ao passo uma prova técnica coletada agora; devolve a sessão atualizada ou o motivo de não ter o que anexar.
  ipcMain.handle('evidence:attach-dev-proof', async (_, id: unknown, stepId: unknown, kind: unknown) => {
    const sessionId = requireId(id);
    const session = service.get(sessionId);
    const step = session.steps.find((s) => s.id === stepId);
    if (!step) return { ok: false, error: 'Passo não encontrado.' };
    const res = kind === 'karaf-log' ? await devContext.karafLog(session, step) : kind === 'oracle-sql' ? devContext.oracleSql(session, step) : { ok: false as const, error: 'Tipo de prova inválido.' };
    if (!res.ok) return res;
    return { ok: true, session: service.addBlock(sessionId, step.id, res.block) };
  });
  ipcMain.handle('evidence:bug-context', (_, parentKey: unknown, typeId: unknown) =>
    service.bugContext(typeof parentKey === 'string' ? parentKey : '', typeof typeId === 'string' ? typeId : undefined)
  );
  ipcMain.handle('evidence:create-bug', (_, id: unknown, input: unknown) => {
    const v = (input ?? {}) as Record<string, unknown>;
    const str = (x: unknown) => (typeof x === 'string' ? x : '');
    const values: Record<string, string | string[]> = {};
    for (const [k, val] of Object.entries((v.fieldValues ?? {}) as Record<string, unknown>)) {
      if (typeof val === 'string') values[k] = val;
      else if (Array.isArray(val)) values[k] = val.filter((x): x is string => typeof x === 'string');
    }
    return service.createBug(requireId(id), {
      stepIds: Array.isArray(v.stepIds) ? v.stepIds.filter((x): x is string => typeof x === 'string') : [],
      parentKey: str(v.parentKey),
      issueTypeId: str(v.issueTypeId),
      summary: str(v.summary),
      description: str(v.description),
      assignee: str(v.assignee),
      fieldValues: values,
      attachMedia: v.attachMedia === true,
      confirmed: v.confirmed === true
    });
  });
  ipcMain.handle('evidence:lookup-issue', (_, issueKey: string) => service.lookupIssue(String(issueKey ?? '')));

  ipcMain.handle('evidence:preview-jira', (_, id: string, includeVideos: boolean, attachFiles?: boolean) =>
    service.previewJiraPublication(requireId(id), !!includeVideos, attachFiles !== false)
  );
  ipcMain.handle('evidence:publish-jira', (_, id: string, issueKey: string, includeVideos: boolean, attachFiles?: boolean) =>
    service.publishToJira(requireId(id), String(issueKey ?? ''), { includeVideos: !!includeVideos, attachFiles: attachFiles !== false })
  );

  // ---- Gravação de cliques e reexecução do roteiro (Windows) ----
  const CLICK_SETTLE_MS = 500;
  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  let watcher: { stop: () => void; sessionId: string } | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let replaying = false;
  let abortReplay = false;

  /** Retângulo do monitor em pixels físicos da área de trabalho virtual (a mesma escala dos cliques gravados). */
  const displayPixels = (display: Electron.Display) => {
    const origin = screen.dipToScreenPoint({ x: display.bounds.x, y: display.bounds.y });
    return {
      x: origin.x,
      y: origin.y,
      width: Math.round(display.bounds.width * display.scaleFactor),
      height: Math.round(display.bounds.height * display.scaleFactor)
    };
  };

  /** Print do monitor indicado (o principal, se omitido). */
  const captureDisplayPng = async (display: Electron.Display): Promise<Buffer> => {
    const px = displayPixels(display);
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: px.width, height: px.height } });
    const source = sources.find((s) => s.display_id === String(display.id)) ?? sources.find((s) => s.id.startsWith('screen:'));
    if (!source || source.thumbnail.isEmpty()) throw new Error('Não consegui capturar a tela.');
    return source.thumbnail.toPNG();
  };

  /** Monitor que contém o clique: usa o retângulo físico reportado pelo Windows quando disponível para evitar desvio de DPI/borda. */
  const displayForClick = (x: number, y: number, monitor?: RawClickMonitor): Electron.Display => {
    if (monitor) {
      const all = screen.getAllDisplays();
      let best: Electron.Display | undefined;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const d of all) {
        const px = displayPixels(d);
        const score =
          Math.abs(px.x - monitor.x) +
          Math.abs(px.y - monitor.y) +
          Math.abs(px.width - monitor.width) +
          Math.abs(px.height - monitor.height);
        if (score < bestScore) {
          bestScore = score;
          best = d;
        }
      }
      if (best) return best;
    }
    return screen.getDisplayNearestPoint(screen.screenToDipPoint({ x, y }));
  };

  const clickedOnHub = (click: RawClick): boolean => {
    const hubVisible = !mainWindow.isDestroyed() && !mainWindow.isMinimized() && mainWindow.isVisible();
    const bounds = hubVisible ? screen.dipToScreenRect(mainWindow, mainWindow.getBounds()) : null;
    return isClickOnOwnApp(click, path.basename(process.execPath, path.extname(process.execPath)), bounds, hubVisible && mainWindow.isFocused());
  };

  const stopWatcher = () => {
    watcher?.stop();
    watcher = null;
  };

  ipcMain.handle('evidence:record-clicks-start', (_, id: string, rawOptions?: unknown) => {
    requireId(id);
    const recordOptions = sanitizeReplayOptions(rawOptions);
    let lastClickAt = 0;
    if (replaying) throw new Error('Aguarde a reexecução terminar.');
    stopWatcher();
    const sessionId = id;
    const handle = startClickWatcher(
      (click) => {
        // Cliques no próprio Hub (ex.: o botão de parar) não são passos.
        if (clickedOnHub(click)) return;
        // Tempo real desde o clique anterior: na reexecução vira uma espera, para não clicar antes de a tela abrir.
        const now = Date.now();
        const gap = lastClickAt ? Math.min(now - lastClickAt, recordOptions.maxRecordedDelayMs) : 0;
        lastClickAt = now;
        queue = queue
          .then(async () => {
            await sleep(CLICK_SETTLE_MS);
            // O print é do monitor onde o clique aconteceu; o marcador usa o mesmo retângulo físico do GetCursorPos.
            const display = displayForClick(click.x, click.y, click.monitor);
            const px = displayPixels(display);
            const png = await captureDisplayPng(display);
            const marker = computeClickMarker(click, px);
            const action = {
              id: crypto.randomUUID(),
              type: 'click' as const,
              x: click.x,
              y: click.y,
              button: click.button,
              ...(click.win ? { win: click.win } : {})
            };
            const where = click.win?.title.trim() || click.win?.process;
            const wait = recordOptions.recordDelays && gap >= 300 ? [{ id: crypto.randomUUID(), type: 'wait' as const, ms: Math.round(gap) }] : [];
            const updated = service.addStep(sessionId, png, where ? `Clique em ${where}`.slice(0, 200) : undefined, {
              actions: [...wait, action],
              marker
            });
            safeSend(mainWindow, EVIDENCE_AUTO_EVENT, updated);
          })
          .catch((err) => {
            console.warn('[evidence] falha ao registrar clique', err);
            safeSend(mainWindow, EVIDENCE_AUTO_ERROR_EVENT, err instanceof Error ? err.message : String(err));
          });
      },
      (reason) => {
        watcher = null;
        console.warn('[evidence]', reason);
        safeSend(mainWindow, EVIDENCE_AUTO_EVENT, null);
      }
    );
    watcher = { stop: handle.stop, sessionId };
    return true;
  });
  ipcMain.handle('evidence:record-clicks-stop', () => {
    stopWatcher();
    return true;
  });
  ipcMain.handle('evidence:set-actions', (_, id: string, stepId: string, actions: unknown) => service.setActions(requireId(id), String(stepId), actions));

  ipcMain.handle('evidence:replay', async (_, id: string, rawOptions?: unknown): Promise<EvidenceReplayResult> => {
    requireId(id);
    const opts = sanitizeReplayOptions(rawOptions);
    if (replaying) throw new Error('Já existe uma reexecução em andamento.');
    const source = service.get(id);
    const steps = source.steps.filter((s) => s.actions?.length);
    if (steps.length === 0) throw new Error('Nenhum passo tem ações gravadas para reexecutar.');
    stopWatcher();
    replaying = true;
    abortReplay = false;
    const target = service.createReplaySession(id);
    let replayError: string | undefined;
    const replayer = new InputReplayer();
    const progress = (done: number, extra: Partial<EvidenceReplayProgress> = {}) =>
      safeSend(mainWindow, EVIDENCE_REPLAY_EVENT, { sessionId: target.id, done, total: steps.length, ...extra } satisfies EvidenceReplayProgress);
    const abortKey = globalShortcut.register(EVIDENCE_REPLAY_ABORT_HOTKEY, () => {
      abortReplay = true;
    });
    const wasMaximized = mainWindow.isMaximized();
    try {
      await replayer.start();
      mainWindow.minimize();
      await sleep(opts.countdownMs);
      const failures: string[] = [];
      for (const [i, step] of steps.entries()) {
        let stepError: string | undefined;
        try {
          for (const action of step.actions ?? []) {
            if (abortReplay) throw new Error('Reexecução interrompida.');
            await replayer.perform(action, opts);
            if (action.type !== 'wait') await sleep(opts.actionDelayMs * opts.speedFactor);
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          if (abortReplay || !opts.continueOnError) throw new Error(`Passo ${i + 1}: ${message}`);
          stepError = message;
          failures.push(`passo ${i + 1}`);
        }
        if (abortReplay) throw new Error('Reexecução interrompida.');
        await sleep(opts.settleMs * opts.speedFactor);
        // O print é do monitor onde o cursor parou (o último clique do passo), esteja a janela onde estiver.
        const shot = await captureDisplayPng(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()));
        const title = stepError ? `${step.title ?? 'Passo'} (falhou: ${stepError})`.slice(0, 200) : step.title;
        service.addStep(target.id, shot, title, { actions: step.actions, marker: step.marker, expected: step.expected, testData: step.testData, zephyrIndex: step.zephyrIndex });
        progress(i + 1);
      }
      if (failures.length) replayError = `Falhas em: ${failures.join(', ')}`;
      progress(steps.length, { finished: true, ...(replayError ? { error: replayError } : {}) });
    } catch (err) {
      replayError = err instanceof Error ? err.message : String(err);
      progress(service.get(target.id).steps.length, { finished: true, error: replayError });
    } finally {
      replayer.close();
      if (abortKey) globalShortcut.unregister(EVIDENCE_REPLAY_ABORT_HOTKEY);
      replaying = false;
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (wasMaximized && !mainWindow.isMaximized()) mainWindow.maximize();
      mainWindow.focus();
    }
    const session = service.get(target.id);
    return { session, done: session.steps.length, total: steps.length, ...(replayError ? { error: replayError } : {}) };
  });
  app.on('will-quit', stopWatcher);

  const registered = globalShortcut.register(EVIDENCE_HOTKEY, () => {
    // Destino fixo (etapa Execução do fluxo): o print vai para o passo escolhido e não cria passo novo.
    const target = hotkeyStepTarget;
    if (target) {
      captureScreenPng()
        .then((png) => {
          const result: EvidenceHotkeyStepResult = { session: service.setStepImage(target.sessionId, target.stepId, png), stepId: target.stepId };
          safeSend(mainWindow, EVIDENCE_HOTKEY_STEP_EVENT, result);
        })
        .catch((err) => safeSend(mainWindow, EVIDENCE_HOTKEY_STEP_EVENT, { error: err instanceof Error ? err.message : String(err) } satisfies EvidenceHotkeyStepResult));
      return;
    }
    if (!activeSessionId) return;
    const sessionId = activeSessionId;
    captureScreenPng(activeSourceId)
      .then((png) => safeSend(mainWindow, EVIDENCE_HOTKEY_EVENT, service.addStep(sessionId, png)))
      .catch((err) => safeSend(mainWindow, EVIDENCE_HOTKEY_EVENT, { error: err instanceof Error ? err.message : String(err) } satisfies EvidenceHotkeyResult));
  });
  if (registered) app.on('will-quit', () => globalShortcut.unregister(EVIDENCE_HOTKEY));
}
