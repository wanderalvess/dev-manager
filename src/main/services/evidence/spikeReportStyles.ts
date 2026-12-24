/**
 * Estilo do documento de Spike; entra depois do CSS do relatório de evidência, que cobre passos e blocos.
 * Segue o modelo de Spike usado pelo time: Tahoma, texto #363636, laranja e azul de destaque, capa com formas
 * diagonais, cabeçalho "SPIKE + título" e rodapé em toda página menos a capa. Logo e texto de rodapé da empresa
 * não ficam no código: vêm da configuração de quem gera.
 */
export const SPIKE_COLORS = { text: '#363636', orange: '#feac0e', blue: '#0897e9', cyan: '#12d7e4' } as const;

/** Texto seguro para `content: "..."` do CSS. */
export const cssString = (value: string): string => `"${value.replace(/[\r\n]+/g, ' ').replace(/[\\"]/g, '\\$&').replace(/</g, '\\3c ')}"`;

/** Cabeçalho e rodapé corridos, pelas caixas de margem do @page (a capa, primeira página, fica sem). */
export const spikePageCss = (title: string, footer: string): string => `
  @page{size:A4;margin:24mm 13mm 17mm}
  @page{@top-left{content:"SPIKE";font:700 13pt Tahoma,'Segoe UI',Arial,sans-serif;color:${SPIKE_COLORS.text};vertical-align:bottom;padding-bottom:5mm;width:22mm}
    @top-center{content:${cssString(title)};font:11pt Tahoma,'Segoe UI',Arial,sans-serif;color:${SPIKE_COLORS.blue};vertical-align:bottom;padding-bottom:5mm;text-align:left}
    @bottom-left{content:${cssString(footer)};font:7pt Tahoma,'Segoe UI',Arial,sans-serif;color:${SPIKE_COLORS.text}}
    @bottom-right{content:counter(page);font:8pt Tahoma,'Segoe UI',Arial,sans-serif;color:${SPIKE_COLORS.text}}}
  @page :first{margin:0;@top-left{content:none}@top-center{content:none}@bottom-left{content:none}@bottom-right{content:none}}
`;

export const SPIKE_CSS = `
  body.spike{font-family:Tahoma,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:1.5;color:${SPIKE_COLORS.text}}
  .spike h2{font-size:18px;color:${SPIKE_COLORS.text};margin:0 0 12px;padding-bottom:5px;border-bottom:3px solid ${SPIKE_COLORS.orange}}
  .spike h3{font-size:14px;color:${SPIKE_COLORS.text};margin:16px 0 8px}
  .spike h4{font-size:13px;color:${SPIKE_COLORS.text};margin:14px 0 4px}
  .spike p{margin:0 0 8px}.spike ul,.spike ol{margin:0 0 8px;padding-left:22px}.spike li{margin-bottom:3px}
  .spike code{font:12px Consolas,Menlo,monospace;background:#f1f3f5;border-radius:3px;padding:0 4px}
  .spike a{color:${SPIKE_COLORS.blue}}
  .spike .num{background:${SPIKE_COLORS.text}}
  .cover{position:relative;width:210mm;height:296mm;overflow:hidden;break-after:page;page-break-after:always;margin:-24px -24px 24px}
  .cover svg{position:absolute;inset:0;width:100%;height:100%}
  .cover-in{position:absolute;left:24mm;right:86mm;top:108mm}
  .cover-kind{font-size:30pt;font-weight:700;color:${SPIKE_COLORS.text};line-height:1.1}
  .cover h1{font-size:19pt;line-height:1.3;margin:10mm 0 12mm;color:${SPIKE_COLORS.text}}
  .cover-date{font-size:14pt;font-weight:700}
  .cover-meta{margin-top:5mm;font-size:10.5pt;line-height:1.8}
  .cover-logo{position:absolute;right:16mm;top:14mm;max-height:14mm;max-width:60mm}
  .draft{display:inline-block;margin-bottom:8mm;padding:3px 12px;border:1.5px solid #b45309;border-radius:999px;color:#b45309;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
  .summary-page,.toc{break-after:page;page-break-after:always;margin-bottom:24px}
  .verdict-box{border:1.5px solid #6b7280;background:#f9fafb;border-radius:8px;padding:12px 16px;margin-bottom:14px;break-inside:avoid}
  .verdict-box p{font-size:15px;font-weight:700;margin:4px 0 0;line-height:1.4}
  .verdict-label{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#4b5563}
  .verdict-box.viable{border-color:#15803d;background:#f0faf3}.verdict-box.viable .verdict-label{color:#15803d}
  .verdict-box.viable_with_caveats,.verdict-box.unproven{border-color:#b45309;background:#fffbeb}
  .verdict-box.viable_with_caveats .verdict-label,.verdict-box.unproven .verdict-label{color:#b45309}
  .verdict-box.not_viable,.verdict-box.blocked{border-color:#b91c1c;background:#fef2f2}
  .verdict-box.not_viable .verdict-label,.verdict-box.blocked .verdict-label{color:#b91c1c}
  table.data.wide{width:100%;font-size:12.5px}table.data.wide th{white-space:normal}table.data.wide thead th{white-space:nowrap}
  table.data.kv th{width:42mm;background:#f6f7f8}
  table.data td p:last-child,table.data td ul:last-child{margin-bottom:0}
  .status,.proof{display:inline-block;padding:1px 9px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;vertical-align:middle}
  .status.answered,.proof.proven{background:#dcfce7;color:#166534}
  .status.partial,.proof.api_only,.proof.previous_test{background:#fef3c7;color:#92400e}
  .status.unverified,.proof.unverified{background:#fee2e2;color:#991b1b}
  .proof.code{background:#e0f1fd;color:#075985}
  .toc ol{list-style:none;padding:0}.toc li{padding:5px 0;border-bottom:1px dotted #c9ced4}.toc a{text-decoration:none;color:${SPIKE_COLORS.text}}
  .sec{margin:22px 0}.finding{margin:12px 0;break-inside:avoid}.finding h3{break-after:avoid}
  .spike .step h3{margin-top:0}
  pre.code-text{background:#0f1720;color:#e6edf3;border-radius:6px;padding:10px;font:11.5px/1.45 Consolas,Menlo,monospace;white-space:pre-wrap;word-break:break-word;break-inside:avoid}
  pre.code-text.long{break-inside:auto}
  footer.gen{margin-top:28px;padding-top:8px;border-top:1px solid #e5e7eb}
  /*
   * Quebras de página. Passo que cabe numa página não é cortado. Passo longo começa numa página nova, e dentro dele
   * a requisição e a resposta ficam inteiras sempre que cada uma couber; só um trecho maior que a página é dividido.
   */
  @media print{
    body.spike{padding:0}
    footer.gen{display:none}
    .cover{margin:0}.summary-page,.toc{margin-bottom:0}
    #sec-evidence,#sec-findings{break-before:page;page-break-before:always}
    .spike .sec>h2,.spike .step h3{break-after:avoid;page-break-after:avoid}
    .spike .step.fits{break-inside:avoid;page-break-inside:avoid}
    .spike .step.long{break-before:page;page-break-before:always}
    .spike h2+.step.long{break-before:auto;page-break-before:auto}
    .spike .step.long .block,.spike .step.long .step-top{break-inside:auto;page-break-inside:auto}
    .spike .block pre,.spike .code{break-inside:avoid;page-break-inside:avoid}
    /* Letra um pouco menor no papel: uma requisição de ~50 linhas cabe na página junto com o título do passo. */
    .spike .block pre{font-size:10px;line-height:1.4}
    .spike .block .lbl,.spike .block-head,.spike .block-meta{break-after:avoid;page-break-after:avoid}
  }
`;
