/** Monta um .mht no formato que o TestComplete exporta, com dados inventados, para os testes. */

export interface FakeScenario {
  path: string[];
  name: string;
  status: number;
  items?: object[];
  /** Simula arquivo que cita o detalhe do cenário, mas não o traz. */
  omitDetail?: boolean;
}

export interface FakeLogOptions {
  suite?: string;
  startTime?: number;
  endTime?: number;
  encoding?: '7bit' | 'base64' | 'quoted-printable';
  /** Partes extras já prontas, como imagens e scripts do visualizador. */
  extraParts?: { location: string; type: string; body: string; encoding?: string }[];
  eol?: string;
}

interface Node {
  name: string;
  status?: number;
  children: (Node | object)[];
}

export const divergence = (field: string, expected: string, actual: string) => ({
  Type: 'Error',
  Message: `Falha no checkpoint ${field}`,
  AdditionalInfo: { text: `<p>${field} conferido. Valor esperado: ${expected}&nbsp;Valor gravado: ${actual}</p>` }
});

export const screenError = (message: string) => ({ Type: 'Error', Message: message });

const toBase64Lines = (text: string, eol: string) =>
  (Buffer.from(text, 'utf-8').toString('base64').match(/.{1,76}/g) ?? []).join(eol);

function toQuotedPrintable(text: string, eol: string): string {
  const units = [...Buffer.from(text, 'utf-8')].map((byte) =>
    byte === 61 || byte < 32 || byte > 126 ? `=${byte.toString(16).toUpperCase().padStart(2, '0')}` : String.fromCharCode(byte)
  );
  const lines: string[] = [''];
  for (const unit of units) {
    if (lines[lines.length - 1].length + unit.length > 75) lines.push('');
    lines[lines.length - 1] += unit;
  }
  return lines.join(`=${eol}`);
}

export function fakeTestCompleteLog(scenarios: FakeScenario[], options: FakeLogOptions = {}): string {
  const { suite = 'SUITE_VENDAS', startTime = 1765000000000, encoding = '7bit', eol = '\r\n' } = options;
  const root: Node = { name: suite, children: [] };
  const scripts: { location: string; content: unknown }[] = [];
  scenarios.forEach((scenario, index) => {
    let folder = root;
    for (const name of scenario.path) {
      let next = folder.children.find((c): c is Node => (c as Node).name === name && !('status' in c));
      if (!next) folder.children.push((next = { name, children: [] }));
      folder = next;
    }
    const file = `Log${index}.js`;
    folder.children.push({
      name: scenario.name,
      status: scenario.status,
      children: [{ name: `Script Test Log [${scenario.name}]`, providers: [{ href: `http://localhost/${file}` }], children: [] }]
    });
    if (!scenario.omitDetail) scripts.push({ location: file, content: { items: scenario.items ?? [] } });
  });
  const info = {
    startTime,
    endTime: options.endTime ?? startTime + 90 * 60000,
    computerName: 'QA-AUTO-01',
    userName: 'qa.exemplo',
    version: '15.0',
    errorCount: 7
  };
  scripts.unshift({ location: '_root.js', content: { ...root, info } });

  const encode = { '7bit': (t: string) => t, base64: (t: string) => toBase64Lines(t, eol), 'quoted-printable': (t: string) => toQuotedPrintable(t, eol) };
  const parts = [
    ...(options.extraParts ?? []).map((p) => ({ encoding: '7bit', ...p })),
    ...scripts.map(({ location, content }) => ({
      location: `http://localhost/${location}`,
      type: 'application/javascript; charset="utf-8"',
      encoding,
      body: encode[encoding](`\ufeff_json_loaded("${location}", ${JSON.stringify(content)});`)
    }))
  ];
  const boundary = '----=_NextPart_000_0000';
  return [
    '<!-- saved from url=(0016)http://localhost -->',
    'MIME-Version: 1.0',
    'Content-Type: multipart/related;',
    `\tboundary="${boundary}"`,
    '',
    'Mensagem em várias partes.',
    '',
    ...parts.flatMap((p) => [
      `--${boundary}`,
      `Content-Type: ${p.type}`,
      `Content-Transfer-Encoding: ${p.encoding}`,
      `Content-Location: ${p.location}`,
      '',
      p.body,
      ''
    ]),
    `--${boundary}--`,
    ''
  ].join(eol);
}
