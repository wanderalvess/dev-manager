import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import iconv from 'iconv-lite';
import { LogWatcherService } from './LogWatcherService';

describe('LogWatcherService', () => {
  let tempDir: string;
  let service: LogWatcherService;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-manager-log-test-'));
    service = new LogWatcherService();
  });

  afterEach(() => {
    service.stopAll();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignora erro de remoção de pasta temporária se algum handle estiver pendente
    }
  });

  it('verifica arquivo inexistente corretamente', () => {
    const fakePath = path.join(tempDir, 'inexistente.log');
    const status = service.checkFile(fakePath, 'source-1');
    expect(status.exists).toBe(false);
    expect(status.fileSizeBytes).toBe(0);
  });

  it('verifica arquivo existente e lê linhas iniciais', async () => {
    const logFile = path.join(tempDir, 'service.log');
    fs.writeFileSync(logFile, 'Linha 1\nLinha 2\nLinha 3\nLinha 4\n');

    const status = service.checkFile(logFile, 'source-1');
    expect(status.exists).toBe(true);
    expect(status.fileSizeBytes).toBeGreaterThan(0);

    const { lines } = await service.readLastLines(logFile, 2);
    expect(lines).toEqual(['Linha 3', 'Linha 4']);
  });

  it('inicia monitoramento e detecta novas linhas gravadas', async () => {
    const logFile = path.join(tempDir, 'winthor-test.log');
    fs.writeFileSync(logFile, 'Inicial\n');

    const chunks: string[][] = [];
    const { status, initialLines } = await service.startWatch(
      'winthor-test',
      logFile,
      (event) => {
        chunks.push(event.lines);
      },
      10
    );

    expect(status.exists).toBe(true);
    expect(initialLines).toEqual(['Inicial']);

    // Escreve nova linha no arquivo
    fs.appendFileSync(logFile, 'Nova Linha em Tempo Real\n');

    // Aguarda o ciclo de polling (800ms)
    await new Promise((resolve) => setTimeout(resolve, 800));

    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks.flat()).toContain('Nova Linha em Tempo Real');
  });

  it('recusa zerar arquivo que não é log, mesmo que exista', async () => {
    const notLog = path.join(tempDir, 'config.json');
    fs.writeFileSync(notLog, '{"segredo": true}');

    expect(await service.clearLogFile(notLog)).toBe(false);
    expect(fs.readFileSync(notLog, 'utf-8')).toBe('{"segredo": true}');
  });

  it('lê windows-1252 com acentos, no início e nas linhas novas', async () => {
    const logFile = path.join(tempDir, 'delphi.log');
    fs.writeFileSync(logFile, iconv.encode('Conexão inválida – código 1\n', 'windows-1252'));

    const received: string[] = [];
    const { status, initialLines } = await service.startWatch(
      'delphi',
      logFile,
      (event) => received.push(...event.lines),
      10,
      'windows-1252'
    );
    expect(status.error).toBeUndefined();
    expect(initialLines).toEqual(['Conexão inválida – código 1']);

    fs.appendFileSync(logFile, iconv.encode('Emissão concluída\n', 'windows-1252'));
    await vi.waitFor(() => expect(received).toEqual(['Emissão concluída']), { timeout: 3000 });
  });

  it('não estraga o acento UTF-8 gravado em duas partes', async () => {
    const logFile = path.join(tempDir, 'utf8.log');
    fs.writeFileSync(logFile, 'Início\n');
    const received: string[] = [];
    await service.startWatch('utf8', logFile, (event) => received.push(...event.lines), 10);

    const bytes = Buffer.from('ação\n', 'utf-8');
    fs.appendFileSync(logFile, bytes.subarray(0, 2));
    await new Promise((resolve) => setTimeout(resolve, 800));
    fs.appendFileSync(logFile, bytes.subarray(2));
    await vi.waitFor(() => expect(received).toEqual(['ação']), { timeout: 3000 });
  });

  it('rotação: outro arquivo com o mesmo nome é lido do início, mesmo já sendo maior que o anterior', async () => {
    const logFile = path.join(tempDir, 'rotacao.log');
    fs.writeFileSync(logFile, iconv.encode('Emissão antiga\n', 'windows-1252'));
    const events: Array<{ lines: string[]; rotated: boolean }> = [];
    await service.startWatch(
      'rotacao',
      logFile,
      (event) => events.push({ lines: event.lines, rotated: Boolean(event.truncatedOrRotated) }),
      10,
      'windows-1252'
    );

    const next = path.join(tempDir, 'novo.log');
    fs.writeFileSync(next, iconv.encode('Primeira linha da emissão nova\nSegunda ação\n', 'windows-1252'));
    fs.renameSync(logFile, path.join(tempDir, 'rotacao.log.1'));
    fs.renameSync(next, logFile);

    const newLines = () => events.filter((e) => !e.rotated).flatMap((e) => e.lines);
    await vi.waitFor(() => expect(newLines()).toEqual(['Primeira linha da emissão nova', 'Segunda ação']), { timeout: 3000 });
    expect(events[0].rotated).toBe(true);
  });

  it('arquivo zerado por outro programa: avisa e continua com o que vier depois', async () => {
    const logFile = path.join(tempDir, 'truncado.log');
    fs.writeFileSync(logFile, 'uma linha comprida que será descartada\n');
    const lines: string[] = [];
    let rotated = 0;
    await service.startWatch(
      'truncado',
      logFile,
      (event) => {
        if (event.truncatedOrRotated) rotated++;
        else lines.push(...event.lines);
      },
      10
    );
    fs.writeFileSync(logFile, 'ação\n');
    await vi.waitFor(() => expect(lines).toEqual(['ação']), { timeout: 3000 });
    expect(rotated).toBeGreaterThanOrEqual(1);
  });

  it('não lê nem monitora arquivos dentro da pasta de dados do app', async () => {
    const appData = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-manager-appdata-'));
    const prev = process.env.CONFIG_DIR;
    process.env.CONFIG_DIR = appData;
    try {
      const secret = path.join(appData, 'dados.log');
      fs.writeFileSync(secret, 'segredo\n');

      expect(service.checkFile(secret).exists).toBe(false);
      expect((await service.readLastLines(secret)).lines).toEqual([]);
      expect(await service.clearLogFile(secret)).toBe(false);
      expect(fs.readFileSync(secret, 'utf-8')).toBe('segredo\n');
    } finally {
      if (prev === undefined) delete process.env.CONFIG_DIR;
      else process.env.CONFIG_DIR = prev;
      fs.rmSync(appData, { recursive: true, force: true });
    }
  });

  it('zera o arquivo no disco com clearLogFile', async () => {
    const logFile = path.join(tempDir, 'winthor-zerar.log');
    fs.writeFileSync(logFile, 'Conteudo que deve ser apagado\n');

    const success = await service.clearLogFile(logFile);
    expect(success).toBe(true);

    const content = fs.readFileSync(logFile, 'utf-8');
    expect(content).toBe('');
  });
});
