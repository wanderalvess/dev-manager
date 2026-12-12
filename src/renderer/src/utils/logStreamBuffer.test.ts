import { describe, it, expect } from 'vitest';
import { appendLogChunk, emptyLogBuffer, bufferFromText, bufferText, lineTimestamp } from './logStreamBuffer';

describe('logStreamBuffer', () => {
  it('junta linhas cortadas entre pedaços', () => {
    let b = appendLogChunk(emptyLogBuffer(), '2026-12-08T10:00:00.1Z a\n2026-12-08T10:00');
    expect(b.lines).toEqual(['2026-12-08T10:00:00.1Z a']);
    b = appendLogChunk(b, ':01.2Z b\n');
    expect(b.lines).toEqual(['2026-12-08T10:00:00.1Z a', '2026-12-08T10:00:01.2Z b']);
    expect(b.partial).toBe('');
    expect(b.lastTs).toBe('2026-12-08T10:00:01.2Z');
  });

  it('guarda só as últimas N linhas', () => {
    const b = appendLogChunk(emptyLogBuffer(), 'a\nb\nc\nd\n', 2);
    expect(b.lines).toEqual(['c', 'd']);
  });

  it('na reconexão descarta o que já foi visto', () => {
    const b = bufferFromText('2026-12-08T10:00:01Z x\n');
    const next = appendLogChunk(b, '2026-12-08T10:00:01Z x\n2026-12-08T10:00:02Z y\n', 100, b.lastTs);
    expect(next.lines).toEqual(['2026-12-08T10:00:01Z x', '2026-12-08T10:00:02Z y']);
  });

  it('texto e timestamp', () => {
    expect(bufferText(appendLogChunk(emptyLogBuffer(), 'a\nb'))).toBe('a\nb');
    expect(lineTimestamp('sem data')).toBeNull();
  });
});
