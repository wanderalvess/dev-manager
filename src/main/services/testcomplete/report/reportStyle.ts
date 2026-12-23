/** As cores são as do tema claro e do escuro do Hub. O Alerta é listrado para não se confundir com a Falha. */
export const REPORT_STYLE = `
:root{--bg:#fff;--ink:#14181f;--soft:#4a5361;--line:#d9dee5;--head:#f1f3f6;--ok:#12784a;--warn:#94640a;--warn2:#d4c19d;--bad:#bd3239;--other:#6b7480}
@media screen and (prefers-color-scheme:dark){:root{--bg:#11151b;--ink:#e8ecf1;--soft:#a9b4c2;--line:#2c343f;--head:#1b212a;--ok:#4dc786;--warn:#e1a637;--warn2:#675331;--bad:#f0666d;--other:#8d98a6}}
*{box-sizing:border-box}
body{margin:0 auto;max-width:1500px;padding:24px 28px 48px;background:var(--bg);color:var(--ink);font:14px/1.5 "Segoe UI",system-ui,sans-serif}
h1{margin:0 0 8px;font-size:24px;line-height:1.25;overflow-wrap:anywhere}
h2{margin:32px 0 10px;padding-top:14px;border-top:1px solid var(--line);font-size:18px}
h3{margin:22px 0 8px;font-size:15px}
h4{margin:16px 0 6px;font-size:14px}
.code-title{margin:8px 0 4px;font-size:12px}
pre{margin:0 0 10px;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:var(--head);font:12px/1.5 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
p{margin:6px 0 10px;color:var(--soft);overflow-wrap:anywhere}
ul{margin:6px 0 12px;padding-left:20px}
li{margin:3px 0;overflow-wrap:anywhere}
nav{display:flex;flex-wrap:wrap;gap:4px 16px;margin-bottom:12px}
nav a{color:inherit}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{background:var(--head)}
td{overflow-wrap:anywhere;min-width:82px}
.n{min-width:0;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:normal}
td.s{min-width:0;white-space:nowrap}
td.bar{width:28%;min-width:110px}
td.bar div{display:flex;gap:2px;height:14px;margin-top:3px}
td.bar i{flex-basis:0;min-width:3px}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{width:11px;height:11px}
i.passed{background:var(--ok)}
i.warning{background:repeating-linear-gradient(135deg,var(--warn) 0 2px,var(--warn2) 2px 5px)}
i.failed{background:var(--bad)}
i.other{background:var(--other)}
@page{size:A4 landscape;margin:12mm}
@media print{body{max-width:none;padding:0;font-size:11px}table{font-size:10px}td{min-width:56px}nav{display:none}.scroll{overflow:visible}tr{break-inside:avoid}h2,h3,h4,.code-title{break-after:avoid}pre{break-inside:avoid}i{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
`;
