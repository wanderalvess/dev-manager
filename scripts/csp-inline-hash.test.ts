import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';
import { replaceUnsafeInlineWithHashes } from './csp-inline-hash';

const sha = (text: string) => `'sha256-${crypto.createHash('sha256').update(text, 'utf8').digest('base64')}'`;

function page(csp: string, body: string): string {
  return `<html><head><meta http-equiv="Content-Security-Policy" content="${csp}" />${body}</head></html>`;
}

describe('replaceUnsafeInlineWithHashes', () => {
  it('troca unsafe-inline do script-src pelo hash do script embutido e preserva o style-src', () => {
    const html = page(
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';",
      '<script>var a = 1;</script><script type="module" src="/main.js"></script>'
    );
    const out = replaceUnsafeInlineWithHashes(html);
    expect(out).toContain(`script-src 'self' ${sha('var a = 1;')};`);
    expect(out).toContain("style-src 'self' 'unsafe-inline';");
  });

  it('calcula o hash com LF mesmo quando o arquivo tem CRLF', () => {
    const html = page("script-src 'self' 'unsafe-inline';", '<script>\r\n  var a = 1;\r\n</script>');
    expect(replaceUnsafeInlineWithHashes(html)).toContain(sha('\n  var a = 1;\n'));
  });

  it('sem script embutido, só remove o unsafe-inline', () => {
    const html = page("script-src 'self' 'unsafe-inline'; img-src 'self';", '<script src="/a.js"></script>');
    expect(replaceUnsafeInlineWithHashes(html)).toContain("script-src 'self'; img-src 'self';");
  });

  it('não mexe em HTML sem unsafe-inline no script-src', () => {
    const html = page("script-src 'self'; style-src 'unsafe-inline';", '<script>var a = 1;</script>');
    expect(replaceUnsafeInlineWithHashes(html)).toBe(html);
  });

  it('o index.html do app tem o CSP que o build sabe endurecer', () => {
    const html = fs.readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf-8');
    const out = replaceUnsafeInlineWithHashes(html);
    const scriptSrc = /script-src\s([^;"]*)/.exec(out)?.[1] ?? '';
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).toMatch(/'sha256-[A-Za-z0-9+/=]+'/);
  });
});
