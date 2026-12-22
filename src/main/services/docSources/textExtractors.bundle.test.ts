import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { build } from 'esbuild';

/** PDF mínimo de uma página com o texto informado (o leitor reconstrói a tabela xref). */
function minimalPdf(text: string): string {
  const stream = `BT /F1 18 Tf 40 100 Td (${text}) Tj ET`;
  return [
    '%PDF-1.4',
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj',
    `4 0 obj<</Length ${stream.length}>>stream`,
    stream,
    'endstream endobj',
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj',
    'trailer<</Root 1 0 R/Size 6>>',
    '%%EOF'
  ].join('\n');
}

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-bundle-'));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('extractPdfText compilado', () => {
  it('lê PDF num bundle fora do node_modules, como no aplicativo instalado e no MCP', async () => {
    const outfile = path.join(dir, 'extractors.mjs');
    await build({
      entryPoints: [path.join(__dirname, 'textExtractors.ts')],
      outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      external: ['*.node'],
      banner: { js: "import { createRequire as cr } from 'module';\nconst require = cr(import.meta.url);" },
      logLevel: 'silent'
    });
    const pdf = path.join(dir, 'a.pdf');
    fs.writeFileSync(pdf, minimalPdf('Tabela de precos'));
    const runner = path.join(dir, 'run.mjs');
    fs.writeFileSync(
      runner,
      "import fs from 'fs';import { extractPdfText } from './extractors.mjs';process.stdout.write(await extractPdfText(fs.readFileSync(process.argv[2])));"
    );
    expect(execFileSync(process.execPath, [runner, pdf], { encoding: 'utf-8' })).toContain('Tabela de precos');
  }, 30_000);
});
