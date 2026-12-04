// lib/seo.ts — textos comerciales y SEO de productos SIN IA (plantillas + datos reales del producto).
// Reemplaza a lib/ia.ts: acá vive el tipo Seo que usa engine.ts.

import { money, stk, reglasDe } from './engine';
import type { S, Prod } from './engine';

export type Seo = { titulo: string; descripcion: string; keywords: string[]; slug: string };

export const CANALES = ['Instagram', 'Facebook', 'WhatsApp', 'MercadoLibre', 'Tienda Nube'];
export const TONOS = ['cercano', 'divertido', 'premium', 'urgente (oferta)'];

const EMOJI = /[\uD83C-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF]|\uFE0F/g;
const punto = (x: string) => { const t = x.trim().replace(/\s+/g, ' '); return /[.!?]$/.test(t) ? t : t + '.'; };
const cut = (x: string, max: number) => (x.length <= max ? x : x.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:.\-–|]+$/, ''));

export const slugify = (x: string) =>
  x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

/** Descripción lista para publicar. `n` rota entre 2 variantes por tono. Nunca muestra costo ni margen. */
export function descripcionProducto(s: S, p: Prod, canal: string, tono: string, n = 0): string {
  const neg = s.neg.nombre.trim() || 'nuestro local', st = stk(s, p), precio = money(p.price);
  const pocas = st > 0 && p.min > 0 && st <= p.min && st <= 10; // la escasez solo se menciona si es REAL: stock en el mínimo y 10 unidades o menos
  const op: Record<string, string[]> = {
    cercano: [`¡Hola! Te presento ${p.name} 😊 Lo encontrás en ${neg}.`, `Te cuento sobre ${p.name}: una opción que no puede faltar en ${neg} 🙌`],
    divertido: [`¡Alerta de antojo! 🎉 ${p.name} llegó para alegrarte el día.`, `${p.name}: ¿ya lo probaste? 😍 Pasá a buscarlo por ${neg}.`],
    premium: [`Presentamos ${p.name}, una selección de ${neg}.`, `${p.name}: calidad y cuidado en cada detalle.`],
    'urgente (oferta)': [
      pocas ? `¡Últimas unidades de ${p.name}! Quedan ${st}.` : `¡Es el momento de llevarte ${p.name}!`,
      pocas ? `Quedan solo ${st} de ${p.name}. No te lo pierdas.` : `${p.name} te espera en ${neg}. ¡Aprovechalo!`],
  };
  const abre = (op[tono] ?? op.cercano)[Math.abs(n) % 2];

  const detalle: string[] = [];
  if (p.combo?.length) {
    const comp = p.combo.map(c => { const q = s.prods.find(x => x.id === c.pid); return q ? `${c.qty > 1 ? c.qty + '× ' : ''}${q.name}` : ''; }).filter(Boolean);
    if (comp.length) detalle.push(`Incluye: ${comp.join(', ')}.`);
  }
  if (p.notes?.trim()) detalle.push(punto(p.notes));

  const precioL = tono === 'premium' ? `Valor: ${precio}.` : `Precio: ${precio}.`;
  const cta: Record<string, string> = {
    Instagram: 'Escribinos por mensaje directo para pedirlo 📩', Facebook: 'Mandanos un mensaje para reservarlo.',
    WhatsApp: 'Respondé este mensaje y te lo reservamos.', MercadoLibre: 'Si tenés dudas, preguntanos antes de comprar.',
    'Tienda Nube': 'Agregalo al carrito y listo.',
  };
  const llamado = cta[canal] ?? cta.WhatsApp;

  let t: string;
  if (canal === 'MercadoLibre' || canal === 'Tienda Nube') {
    t = [abre, '', ...detalle.map(d => `• ${d}`), `• ${st > 0 ? 'Disponible' : 'Consultar disponibilidad'}`, `• ${precioL}`, '', llamado].join('\n');
  } else {
    t = [abre, ...detalle, precioL, llamado].join('\n');
    if (canal === 'Instagram') {
      const tags = [...new Set([...p.name.split(/\s+/).map(slugify).filter(w => w.length >= 3).slice(0, 3), slugify(neg).replace(/-/g, '')])].filter(Boolean);
      t += '\n\n' + tags.map(w => `#${w}`).join(' ');
    }
  }
  if (reglasDe(s).emojis === false) t = t.replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1');
  return t.trim();
}

/** Metadatos para buscadores: título ≤ 60, meta descripción ≤ 155, palabras clave y slug. */
export function seoProducto(s: S, p: Prod, rubro = '', ciudad = ''): Seo {
  const neg = s.neg.nombre.trim(), r = rubro.trim(), c = ciudad.trim();
  let titulo = p.name + (r ? ` - ${r}` : '') + (c ? ` en ${c}` : '');
  if (neg && titulo.length + 3 + neg.length <= 60) titulo += ` | ${neg}`;
  titulo = cut(titulo, 60);

  const nota = p.notes?.trim().split(/[.\n]/)[0]?.trim();
  const descripcion = cut([
    `Comprá ${p.name}${c ? ` en ${c}` : ''} a ${money(p.price)}.`,
    r ? punto(r[0].toUpperCase() + r.slice(1)) : '',
    nota ? punto(nota) : '',
    neg ? `Consultá disponibilidad en ${neg}.` : 'Consultá disponibilidad y envíos.',
  ].filter(Boolean).join(' '), 155);

  const base = p.name.toLowerCase().trim();
  const palabras = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(w => w.length >= 4);
  const keywords = [...new Set([base, `comprar ${base}`, ...(c ? [`${base} ${c.toLowerCase()}`, c.toLowerCase()] : []), ...(r ? [r.toLowerCase()] : []), ...palabras])].slice(0, 8);
  return { titulo, descripcion, keywords, slug: slugify(p.name) };
}
