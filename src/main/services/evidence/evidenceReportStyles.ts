export const CSS = `
  *{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;color:#1f2937;margin:0;padding:24px;background:#fff}
  h1{margin:0 0 4px;font-size:22px}h2{font-size:16px;margin:0 0 6px;color:#1f3a5f}
  .banner{background:#1f3a5f;color:#fff;border-radius:8px;padding:14px 18px}.banner .muted{color:#d5deea}
  .num{display:inline-block;min-width:24px;height:24px;line-height:24px;padding:0 6px;text-align:center;border-radius:12px;background:#1f3a5f;color:#fff;font-size:13px;margin-right:8px}
  .muted{color:#6b7280;font-size:12px}
  .meta{display:grid;grid-template-columns:repeat(2,1fr);gap:4px 24px;margin:12px 0;font-size:13px}
  .verdict{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;color:#fff}
  .passed{background:#15803d}.failed{background:#b91c1c}.blocked{background:#b45309}.pending{background:#6b7280}
  @page{size:A4;margin:12mm}
  .step{border:1px solid #e5e7eb;border-radius:8px;padding:12px;margin:12px 0}
  .step h2{break-after:avoid;page-break-after:avoid}
  .step img{max-width:100%;border:1px solid #e5e7eb;border-radius:4px}
  .attention{margin:8px 0;padding:8px 12px;border-radius:8px;font-size:13px;border:1px solid #e5e7eb;border-left:4px solid #6b7280;break-inside:avoid}
  .attention.failed{border-left-color:#b91c1c;background:#fef2f2}.attention.blocked{border-left-color:#b45309;background:#fffbeb}.attention.pending{background:#f9fafb;color:#111827}.attention ul{margin:4px 0 0;padding-left:20px}.attention a{color:inherit}
  .shot,.shot img{break-inside:avoid;page-break-inside:avoid}
  .shot img{max-height:240mm;object-fit:contain}
  /* Grid não quebra entre páginas no Chromium: um bloco grande ia inteiro para a página seguinte e deixava um vazio. */
  @media print{body{padding:0}.step{break-inside:auto}.pair.one{display:block}.block{break-inside:avoid}.step-top{break-inside:avoid;page-break-inside:avoid}}
  .field{font-size:13px;margin:4px 0}.field b{color:#374151}
  table.summary{border-collapse:collapse;margin:8px 0;font-size:13px}table.summary td{padding:2px 14px 2px 0}
  .shot{position:relative;display:inline-block;max-width:100%;margin-top:8px}.shot img{display:block}
  .mark{position:absolute;width:30px;height:30px;transform:translate(-50%,-50%);border:3px solid #dc2626;background:rgba(220,38,38,.15);border-radius:50%}
  .blocks{margin-top:10px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0;align-items:start}.pair.one{grid-template-columns:1fr}
  .block{border:1px solid #e5e7eb;border-left:4px solid #9ca3af;border-radius:6px;overflow:hidden;min-width:0}
  .block.sql{border-left-color:#d4a017}.block.api{border-left-color:#5b84bd}
  .block-head{break-after:avoid;page-break-after:avoid;display:flex;gap:8px;align-items:center;background:#f3f4f6;padding:5px 8px;font-size:12px;font-weight:600}
  .tag{background:#1f2937;color:#fff;border-radius:4px;padding:0 6px;font-size:11px}.tag.before{background:#b45309}.tag.after{background:#15803d}
  .block-meta{padding:3px 8px;font-size:11px;color:#6b7280;border-bottom:1px solid #e5e7eb}
  .block pre{margin:0;padding:8px;font:11px/1.45 Consolas,Menlo,monospace;white-space:pre-wrap;word-break:break-word}
  .block pre+pre{border-top:1px dashed #d1d5db}.block .lbl{padding:4px 8px 0;font-size:10px;color:#6b7280;text-transform:uppercase}
  .code{position:relative}.block .code pre{background:#0f1720;color:#e6edf3}
  .copy{position:absolute;right:6px;top:6px;border:0;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;background:#3b4b5e;color:#fff}
  .tabwrap{padding:4px 8px 8px;overflow-x:auto}table.data{border-collapse:collapse;font-size:11.5px;margin:4px 0 8px}
  table.data th,table.data td{border:1px solid #d0d7de;padding:3px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
  table.data th{background:#f0f3f6;white-space:nowrap}table.data td.n{color:#6b7280}table.data tr{break-inside:avoid}
  table.data td.ok{background:#f0faf3}table.data td.diff{background:#fef2f2;color:#991b1b;font-weight:600}table.data small{display:block;font-weight:400}
  .compare{margin:4px 8px;padding:6px 10px;border-radius:6px;font-size:12px}.compare.ok{background:#f0faf3;color:#166534}.compare.diff{background:#fef2f2;color:#991b1b}
  @media print{.copy{display:none}.tabwrap{overflow:visible}.block.sql{break-inside:auto}table.data.short,.compare,.code{break-inside:avoid}}
`;

export const SLIDES_CSS = `
  @page{size:A4 landscape;margin:0}body{padding:0;background:#e5e7eb}
  /* 1mm a menos que a página: com altura exata o arredondamento empurra o fim do slide para uma página em branco. */
  .slide{width:297mm;height:209mm;padding:14mm 16mm;background:#fff;page-break-after:always;break-after:page;overflow:hidden;display:flex;flex-direction:column;gap:8px;margin:0 auto}
  .slide h1{font-size:30px}.slide h2{font-size:22px}.slide .step{border:0;padding:0;margin:0}
  .slide .cols{display:grid;grid-template-columns:1fr 1.4fr;gap:16px;flex:1;min-height:0}
  .slide img{max-height:140mm;object-fit:contain}.slide .pair{grid-template-columns:1fr 1fr}.slide .block pre{font-size:10px;max-height:60mm;overflow:hidden}
  .slide:last-of-type{break-after:auto;page-break-after:auto}
  .slide.cover{justify-content:center}.slide.cover h1{font-size:38px}
  @media screen{.slide{margin:12px auto;box-shadow:0 1px 6px rgba(0,0,0,.2)}}
`;

/** O relatório é um arquivo avulso aberto por file://: sem a API de área de transferência, cai no execCommand. */
export const COPY_SCRIPT = `<script>
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.copy');if(!b)return;
  var t=b.parentElement.querySelector('pre').textContent;
  function done(ok){b.textContent=ok?'copiado':'não copiou';setTimeout(function(){b.textContent='copiar'},1500)}
  function old(){var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand('copy')}catch(x){}a.remove();done(ok)}
  if(navigator.clipboard)navigator.clipboard.writeText(t).then(function(){done(true)},old);else old();
});
</script>`;
