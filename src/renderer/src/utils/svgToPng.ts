import type { Bounds } from './tableDiagram';

const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor'];
/** Limite do canvas do Chromium é maior, mas acima disto a imagem passa de dezenas de MB. */
const MAX_SIDE = 8000;

/** Desenha o conteúdo de `[data-diagram]` numa imagem, com as cores do tema em uso. */
export async function svgToPng(svg: SVGSVGElement, bounds: Bounds, background: string): Promise<Blob> {
  const source = svg.querySelector<SVGGElement>('[data-diagram]');
  if (!source) throw new Error('O desenho ainda não está na tela.');
  const copy = source.cloneNode(true) as SVGGElement;
  copy.removeAttribute('transform');
  // As classes não valem fora da página: cada elemento leva a cor já calculada
  const from = source.querySelectorAll('*');
  copy.querySelectorAll('*').forEach((el, i) => {
    const style = getComputedStyle(from[i]);
    el.setAttribute('style', PROPS.map((p) => `${p}:${style.getPropertyValue(p).replace(/"/g, "'")}`).join(';'));
    el.removeAttribute('class');
  });
  const scale = Math.min(2, MAX_SIDE / Math.max(bounds.width, bounds.height));
  const out = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  out.setAttribute('viewBox', `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`);
  out.setAttribute('width', String(Math.round(bounds.width * scale)));
  out.setAttribute('height', String(Math.round(bounds.height * scale)));
  out.appendChild(copy);

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(out))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível criar a imagem.');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível criar a imagem.'))), 'image/png'));
}
