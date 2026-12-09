import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InfrStartCapture, type LogStream } from './InfrStartCapture';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'infr-capture-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

/** Fluxo falso: o teste empurra texto e fecha quando quer; kill também fecha, como o processo de verdade. */
function fakeStream() {
  let data: (c: string) => void = () => {};
  let close: () => void = () => {};
  const s: LogStream = {
    onData: (cb) => (data = cb),
    onClose: (cb) => (close = cb),
    kill: () => close()
  };
  return { stream: s, push: (t: string) => data(t), end: () => close() };
}

const tick = () => new Promise<void>((r) => setTimeout(r, 5));

describe('InfrStartCapture', () => {
  it('grava só o que o Hub liga, sem DEBUG/TRACE, e reconecta com --since sem repetir', async () => {
    const opened: { container: string; since: string }[] = [];
    const streams: ReturnType<typeof fakeStream>[] = [];
    const cap = new InfrStartCapture({
      dir: () => dir,
      now: () => new Date('2026-12-08T14:30:00Z'),
      sleep: () => tick(),
      reconnectMs: 0,
      open: (_d, container, since) => {
        opened.push({ container, since });
        const f = fakeStream();
        streams.push(f);
        return f.stream;
      }
    });
    const session = cap.begin('distro', '39')!;
    expect(session).toBeDefined();
    session.watch('wta-39');
    session.watch('wta-39');
    await tick();
    expect(opened).toHaveLength(1);
    expect(opened[0].since).toBe('2026-12-08T14:29:58Z');
    streams[0].push('2026-12-08T14:30:01.000000000Z linha ok\n2026-12-08T14:30:01.100000000Z x | TRACE | ruido\n');
    streams[0].end();
    await tick();
    await tick();
    // Reconectou a partir da última hora vista (a do TRACE descartado também conta)
    expect(opened).toHaveLength(2);
    expect(opened[1].since).toBe('2026-12-08T14:30:01.100000000Z');
    streams[1].push('2026-12-08T14:30:01.000000000Z linha ok\n2026-12-08T14:30:02.000000000Z linha nova\n');
    const info = await session.finish();
    const text = fs.readFileSync(info.path, 'utf8');
    expect(text.match(/linha ok/g)).toHaveLength(1);
    expect(text).toContain('[wta-39] 2026-12-08T14:30:02.000000000Z linha nova');
    expect(text).not.toContain('ruido');
    expect(info).toMatchObject({ lines: 2, filtered: 1, truncated: false });
    expect(text).toContain('1 linhas DEBUG/TRACE descartadas');
  });

  it('finish encerra as conexões abertas e não prende a subida', async () => {
    let killed = 0;
    const cap = new InfrStartCapture({
      dir: () => dir,
      now: () => new Date(),
      sleep: () => tick(),
      open: () => {
        const f = fakeStream();
        return { ...f.stream, kill: () => { killed++; f.end(); } };
      }
    });
    const session = cap.begin('distro', '39')!;
    session.watch('oracle-39');
    await tick();
    await session.finish();
    expect(killed).toBe(1);
  });

  it('nome inseguro não abre sessão; poda os arquivos antigos', () => {
    const cap = new InfrStartCapture({ dir: () => dir, now: () => new Date(2026, 11, 8, 10, 0, 0), sleep: async () => {}, open: () => undefined });
    expect(cap.begin('distro', 'a;b')).toBeUndefined();
    const sub = path.join(dir, 'infr-captures');
    fs.mkdirSync(sub, { recursive: true });
    for (let i = 1; i <= 25; i++) fs.writeFileSync(path.join(sub, `subida-39-202611${String(i).padStart(2, '0')}-100000.log`), 'x');
    cap.begin('distro', '39');
    const left = fs.readdirSync(sub).filter((n) => n.startsWith('subida-'));
    expect(left.length).toBeLessThanOrEqual(20);
    expect(left).not.toContain('subida-39-20261101-100000.log');
  });
});
