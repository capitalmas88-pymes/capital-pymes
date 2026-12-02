// lib/asistente.ts — asistente SIN IA: entiende la pregunta por palabras clave y responde con datos reales del sistema.
// Uso: responder(s, 'cómo cerró la caja hoy') → texto (con saltos de línea: mostralo con white-space: pre-wrap).

import { money, pyl, saldos, stk, por, saldo, puntosDe, ventasDe, ultimaCompra, diasSinComprar, inactivos, transito, enTransito,
  proxCumple, turnoActual, esperado, reglasDe, avisos, ivaRes } from './engine';
import type { S, Contacto, Prod } from './engine';

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const pct1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('es-AR');
const hora = (x: string) => new Date(x).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const fechaHora = (x: string) => new Date(x).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const fecha = (x: string) => new Date(x).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const lista = (xs: string[], max = 6) => xs.slice(0, max).join('\n') + (xs.length > max ? `\n…y ${xs.length - max} más.` : '');

/* ───────── Período: hoy · ayer · semana · mes · año ───────── */
type Per = { nombre: string; f: (d: Date) => boolean };
function periodo(q: string, def: 'hoy' | 'semana' | 'mes' = 'hoy'): Per {
  const h0 = new Date(); h0.setHours(0, 0, 0, 0);
  const t0 = +h0, dia = 864e5, hoy = new Date();
  if (/\bayer\b/.test(q)) return { nombre: 'ayer', f: d => +d >= t0 - dia && +d < t0 };
  if (/semana/.test(q)) return { nombre: 'los últimos 7 días', f: d => +d >= t0 - 6 * dia };
  if (/\bmes\b|mensual/.test(q)) return { nombre: 'este mes', f: d => d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth() };
  if (/\bano\b|anual/.test(q)) return { nombre: 'este año', f: d => d.getFullYear() === hoy.getFullYear() };
  if (/\bhoy\b/.test(q)) return { nombre: 'hoy', f: d => +d >= t0 };
  if (def === 'semana') return { nombre: 'los últimos 7 días', f: d => +d >= t0 - 6 * dia };
  if (def === 'mes') return { nombre: 'este mes', f: d => d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth() };
  return { nombre: 'hoy', f: d => +d >= t0 };
}

/* ───────── Búsqueda de clientes y productos nombrados en la pregunta ───────── */
function buscarContacto(s: S, q: string, tipo?: 'CLI' | 'PROV'): Contacto | undefined {
  const cs = s.contactos.filter(c => !tipo || c.tipo === tipo);
  const exacto = cs.find(c => c.name.trim().length >= 3 && q.includes(norm(c.name.trim())));
  if (exacto) return exacto;
  return cs.find(c => norm(c.name).split(/\s+/).some(w => w.length >= 4 && new RegExp(`\\b${w}\\b`).test(q)));
}
function buscarProducto(s: S, q: string): Prod | undefined {
  return s.prods.filter(p => norm(p.name).length >= 3 && q.includes(norm(p.name))).sort((a, b) => b.name.length - a.name.length)[0];
}

/* ───────── Respuestas ───────── */
const AYUDA = [
  '¿Cómo va el día? (resumen)', '¿Cómo cerró la caja hoy?', '¿Cuánto tengo en caja y banco?', '¿Cuánto vendí hoy / esta semana / este mes?',
  '¿Cuánto gané este mes?', '¿Cuáles son los productos más vendidos?', '¿Qué productos tengo que reponer?', '¿Cuánto stock hay de [producto]?',
  '¿Quién me debe plata?', '¿Qué tengo que pagar?', '¿Qué clientes están inactivos?', '¿Cuántos puntos tiene [cliente]?',
  '¿Quién cumple años pronto?', '¿Qué productos tienen poco margen?', '¿Cuánto IVA tengo que pagar?', '¿Cuánto hay en fondos en tránsito?',
  '¿Qué gastos tuve este mes?', '¿Qué reglas de rentabilidad tengo?', 'Contame del cliente [nombre]',
];
export const SUGERENCIAS = ['¿Cómo va el día?', '¿Cómo cerró la caja hoy?', '¿Cuánto vendí esta semana?', '¿Qué tengo que reponer?', '¿Quién me debe plata?', '¿Qué clientes están inactivos?'];

function rAyuda() { return 'Puedo responderte con los datos de tu sistema. Por ejemplo:\n' + AYUDA.map(x => `• ${x}`).join('\n'); }

function rCaja(s: S) {
  const t = turnoActual(s);
  if (!t) return 'Todavía no hay ningún turno de caja registrado.';
  if (!t.cierra) {
    const esp = esperado(s, t);
    return `La caja sigue abierta desde las ${hora(t.abre)}. Esperado hasta ahora:\n` + Object.entries(esp).map(([m, v]) => `• ${m}: ${money(v)}`).join('\n');
  }
  const e = t.esperado ?? {}, c = t.contado ?? {};
  const difs = Object.keys(e).map(m => ({ m, e: e[m], c: c[m] ?? 0, d: (c[m] ?? 0) - e[m] }));
  const tot = difs.reduce((a, x) => a + x.d, 0);
  const cierre = Math.abs(tot) < 0.5 ? 'Cerró sin diferencias.' : `Cerró con una diferencia total de ${money(tot)} (${tot < 0 ? 'faltante' : 'sobrante'}).`;
  const cuerpo = difs.map(x => `• ${x.m}: esperado ${money(x.e)}, contado ${money(x.c)}${Math.abs(x.d) >= 0.5 ? ` → diferencia ${money(x.d)}` : ' ✔'}`).join('\n');
  return `La última caja cerró el ${fechaHora(t.cierra)}. ${cierre}\n${cuerpo}`;
}

function rDinero(s: S) {
  const { caja, banco } = saldos(s), tr = transito(s);
  return `Hoy tenés:\n• Caja (efectivo): ${money(caja)}\n• Banco / billeteras: ${money(banco)}\n• Total disponible: ${money(caja + banco)}` + (tr > 0 ? `\n• Fondos en tránsito (todavía no liberados): ${money(tr)}` : '');
}

function rVentas(s: S, q: string) {
  const p = periodo(q, 'hoy');
  const ops = s.txs.filter(t => !t.void && t.type === 'SALE' && p.f(new Date(t.at)));
  if (!ops.length) return `No hay ventas registradas ${p.nombre}.`;
  const r = pyl(s, p.f);
  return `Ventas ${p.nombre}: ${ops.length} ${ops.length === 1 ? 'operación' : 'operaciones'} por ${money(r.vn)} (sin IVA, con descuentos aplicados).\n• Ticket promedio: ${money(r.vn / ops.length)}\n• Ganancia bruta: ${money(r.bruta)}`;
}

function rResultado(s: S, q: string) {
  const p = periodo(q, 'mes'), r = pyl(s, p.f);
  if (!r.vn && !r.g) return `No hay movimientos registrados ${p.nombre}.`;
  const mg = r.vn > 0 ? ` (${pct1((r.neta / r.vn) * 100)}% de las ventas)` : '';
  return `Resultado ${p.nombre}:\n• Ventas netas: ${money(r.vn)}\n• Costo de mercadería: ${money(r.c)}\n• Ganancia bruta: ${money(r.bruta)}\n• Gastos: ${money(r.g)}\n• Comisiones de plataforma: ${money(r.gc)}\n• Resultado neto: ${money(r.neta)}${mg}`;
}

function rTop(s: S, q: string) {
  const p = periodo(q, 'mes'), m = new Map<string, { q: number; $: number }>();
  for (const t of s.txs) {
    if (t.void || t.type !== 'SALE' || !p.f(new Date(t.at))) continue;
    for (const i of t.items) { const o = m.get(i.name) ?? { q: 0, $: 0 }; o.q += i.qty; o.$ += i.qty * i.price; m.set(i.name, o); }
  }
  if (!m.size) return `No hay ventas de productos ${p.nombre}.`;
  const top = [...m.entries()].sort((a, b) => b[1].q - a[1].q);
  return `Lo más vendido ${p.nombre}:\n` + lista(top.map(([n, o], i) => `${i + 1}. ${n}: ${o.q} u. (${money(o.$)})`), 5);
}

function rProducto(s: S, p: Prod) {
  const st = stk(s, p), mg = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;
  return `${p.name}${p.combo ? ' (combo)' : ''}: stock ${st}${p.min ? ` (mínimo ${p.min})` : ''}${!p.combo && st <= p.min ? ' ⚠ hay que reponer' : ''}.\nPrecio ${money(p.price)} · costo ${money(p.cost)} · margen ${pct1(mg)}%.`;
}
function rStockBajo(s: S) {
  const ps = s.prods.filter(p => !p.combo && p.stock <= p.min).map(p => `• ${p.name}: ${p.stock} (mínimo ${p.min})`);
  const is = s.insumos.filter(i => i.stock <= i.min).map(i => `• ${i.name}: ${i.stock} ${i.unit} (mínimo ${i.min})`);
  if (!ps.length && !is.length) return 'Todo el stock está por encima del mínimo. 👌';
  return (ps.length ? `Productos para reponer:\n${lista(ps)}` : '') + (ps.length && is.length ? '\n\n' : '') + (is.length ? `Insumos para reponer:\n${lista(is)}` : '');
}

function agrupaDeuda(s: S, tipos: ('SALE' | 'PURCHASE' | 'EXPENSE')[]) {
  const pend = por(s, tipos), m = new Map<string, number>(), hoy = new Date().toISOString().slice(0, 10);
  let total = 0, vencidas = 0;
  for (const t of pend) {
    const sd = saldo(s, t); if (!(sd > 0)) continue;
    total += sd; if (t.due && t.due < hoy) vencidas++;
    const n = s.contactos.find(c => c.id === t.cid)?.name ?? t.prov ?? 'Sin asignar';
    m.set(n, (m.get(n) ?? 0) + sd);
  }
  return { total, vencidas, filas: [...m.entries()].sort((a, b) => b[1] - a[1]).map(([n, v]) => `• ${n}: ${money(v)}`) };
}
function rCobrar(s: S) {
  const d = agrupaDeuda(s, ['SALE']);
  if (!(d.total > 0)) return 'No tenés cuentas pendientes de cobro. 👌';
  return `Te deben ${money(d.total)}${d.vencidas ? ` (${d.vencidas} comprobante${d.vencidas === 1 ? '' : 's'} vencido${d.vencidas === 1 ? '' : 's'})` : ''}:\n${lista(d.filas)}`;
}
function rPagar(s: S) {
  const d = agrupaDeuda(s, ['PURCHASE', 'EXPENSE']);
  if (!(d.total > 0)) return 'No tenés pagos pendientes. 👌';
  return `Tenés para pagar ${money(d.total)}${d.vencidas ? ` (${d.vencidas} vencido${d.vencidas === 1 ? '' : 's'})` : ''}:\n${lista(d.filas)}`;
}

function rInactivos(s: S) {
  const dias = s.cfg.camp.diasInactivo, xs = inactivos(s, dias);
  if (!xs.length) return `No hay clientes inactivos (más de ${dias} días sin comprar). 👌`;
  return `${xs.length} cliente${xs.length === 1 ? '' : 's'} sin comprar hace más de ${dias} días:\n` + lista(xs.map(x => `• ${x.c.name}: ${x.d} días (compró ${money(x.gastado)} en total)`), 5) + '\nPodés escribirles desde Marketing → Clientes inactivos.';
}

function rPuntos(s: S, q: string) {
  if (!s.cfg.fid.activo) return 'La fidelización por puntos está desactivada en Configuración.';
  const c = buscarContacto(s, q, 'CLI');
  if (c) { const p = puntosDe(s, c.id); return `${c.name} tiene ${p} punto${p === 1 ? '' : 's'} (equivalen a ${money(p * s.cfg.fid.valor)} de descuento).`; }
  const cs = s.contactos.filter(x => x.tipo === 'CLI').map(x => ({ x, p: puntosDe(s, x.id) })).filter(o => o.p > 0).sort((a, b) => b.p - a.p);
  if (!cs.length) return 'Ningún cliente tiene puntos acumulados todavía.';
  const tot = cs.reduce((a, o) => a + o.p, 0);
  return `Hay ${tot} puntos en circulación (${money(tot * s.cfg.fid.valor)} en descuentos posibles). Los que más tienen:\n` + lista(cs.map(o => `• ${o.x.name}: ${o.p}`), 5);
}

function rCumple(s: S) {
  const xs = s.contactos.filter(c => c.tipo === 'CLI').map(c => ({ c, d: proxCumple(c) })).filter(o => o.d != null && (o.d as number) <= 30)
    .sort((a, b) => (a.d as number) - (b.d as number));
  if (!xs.length) return 'No hay cumpleaños en los próximos 30 días (o faltan cargar las fechas en la ficha de los clientes).';
  return 'Cumpleaños en los próximos 30 días:\n' + lista(xs.map(o => `• ${o.c.name}: ${o.d === 0 ? 'hoy 🎂' : o.d === 1 ? 'mañana' : `en ${o.d} días`}`));
}

function rMargen(s: S) {
  const r = reglasDe(s), umbral = Math.max(r.margenMin, s.cfg.mgBajo);
  const xs = s.prods.filter(p => p.price > 0).map(p => ({ p, m: ((p.price - p.cost) / p.price) * 100 })).filter(o => o.m < umbral).sort((a, b) => a.m - b.m);
  if (!xs.length) return `Todos tus productos tienen margen de ${pct1(umbral)}% o más. 👌`;
  return `Productos con margen menor a ${pct1(umbral)}%:\n` + lista(xs.map(o => `• ${o.p.name}: ${pct1(o.m)}% (precio ${money(o.p.price)}, costo ${money(o.p.cost)})`), 6) + '\nConviene revisar su precio o su costo.';
}

function rReglas(s: S) {
  const r = reglasDe(s);
  return `Reglas de rentabilidad:\n• Margen neto mínimo por venta: ${pct1(r.margenMin)}%\n• Tope de descuento: ${pct1(r.topeDesc)}%\n• Modo: ${r.modoMargen === 'bloquear' ? 'bloquea las ventas que no cumplen' : 'solo avisa'}\n• Ciclo de recompra: ${r.recompraDias} días · inactivo desde ${r.inactivoDias} días`;
}

function rGastos(s: S, q: string) {
  const p = periodo(q, 'mes'), m = new Map<string, number>();
  for (const t of s.txs) {
    if (t.void || t.type !== 'EXPENSE' || !p.f(new Date(t.at))) continue;
    const cat = (t.desc.includes(':') ? t.desc.split(':')[0] : t.desc.split(' · ')[0]).trim() || 'Otros';
    m.set(cat, (m.get(cat) ?? 0) + t.amount - (t.iva ?? 0));
  }
  if (!m.size) return `No hay gastos registrados ${p.nombre}.`;
  const tot = [...m.values()].reduce((a, x) => a + x, 0);
  return `Gastos ${p.nombre}: ${money(tot)} (sin IVA)\n` + lista([...m.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => `• ${c}: ${money(v)}`), 6);
}

function rIva(s: S, q: string) {
  const p = periodo(q, 'mes'), { deb, cred } = ivaRes(s, p.f), d = deb - cred;
  return `IVA ${p.nombre}:\n• Débito fiscal (ventas): ${money(deb)}\n• Crédito fiscal (compras y gastos): ${money(cred)}\n• ${d >= 0 ? `A pagar: ${money(d)}` : `Saldo a favor: ${money(-d)}`}`;
}

function rTransito(s: S) {
  const xs = s.txs.filter(enTransito);
  if (!xs.length) return 'No tenés fondos en tránsito: todo lo cobrado por plataformas ya fue liberado.';
  return `Fondos en tránsito: ${money(transito(s))} en ${xs.length} venta${xs.length === 1 ? '' : 's'}:\n` + lista(xs.map(t => `• #${t.id} ${t.plat ?? ''}: se libera el ${fecha(t.libera as string)}`), 4);
}

function rAvisos(s: S) {
  const a = avisos(s), cu = a.filter(x => x.tipo === 'CUMPLE').length, re = a.filter(x => x.tipo === 'RECOMPRA').length;
  const ina = inactivos(s, s.cfg.camp.diasInactivo).length;
  if (!a.length && !ina) return 'No hay mensajes pendientes por enviar hoy. 👌';
  return `Pendientes en Marketing:\n• Cumpleaños próximos: ${cu}\n• Avisos de recompra: ${re}\n• Clientes inactivos para relanzar: ${ina}`;
}

function rCliente(s: S, c: Contacto) {
  if (c.tipo === 'PROV') {
    const d = agrupaDeuda(s, ['PURCHASE', 'EXPENSE']).filas.find(f => f.includes(c.name));
    return `${c.name} (proveedor)${c.tel ? ` · ${c.tel}` : ''}.\n${d ? `Le debés: ${d.split(': ')[1]}` : 'No tenés deuda pendiente con él.'}`;
  }
  const v = ventasDe(s, c.id), u = ultimaCompra(s, c.id), d = diasSinComprar(s, c.id);
  if (!v.length) return `${c.name} todavía no tiene compras registradas.`;
  const gastado = v.reduce((a, t) => a + t.amount, 0);
  const deuda = por(s, ['SALE']).filter(t => t.cid === c.id).reduce((a, t) => a + saldo(s, t), 0);
  const pts = s.cfg.fid.activo ? puntosDe(s, c.id) : 0;
  return `${c.name}${c.tel ? ` · ${c.tel}` : ''}\n• Compras: ${v.length} por ${money(gastado)} (ticket promedio ${money(gastado / v.length)})\n• Última compra: ${fecha(u as string)} (${d === 0 ? 'hoy' : `hace ${d} día${d === 1 ? '' : 's'}`})` +
    (deuda > 0 ? `\n• Debe: ${money(deuda)}` : '') + (pts > 0 ? `\n• Puntos: ${pts} (${money(pts * s.cfg.fid.valor)})` : '');
}

function rResumen(s: S) {
  const p = periodo('hoy'), ops = s.txs.filter(t => !t.void && t.type === 'SALE' && p.f(new Date(t.at))), r = pyl(s, p.f);
  const { caja, banco } = saldos(s), bajos = s.prods.filter(x => !x.combo && x.stock <= x.min).length;
  const cob = agrupaDeuda(s, ['SALE']), pag = agrupaDeuda(s, ['PURCHASE', 'EXPENSE']), t = turnoActual(s);
  return `Resumen de hoy:\n• Caja: ${t && !t.cierra ? 'abierta' : 'cerrada'}\n• Ventas: ${ops.length ? `${ops.length} por ${money(r.vn)} (ganancia bruta ${money(r.bruta)})` : 'todavía no hay'}\n• Disponible: ${money(caja + banco)}\n• Por cobrar: ${money(cob.total)}${cob.vencidas ? ` (${cob.vencidas} vencido${cob.vencidas === 1 ? '' : 's'})` : ''}\n• Por pagar: ${money(pag.total)}${pag.vencidas ? ` (${pag.vencidas} vencido${pag.vencidas === 1 ? '' : 's'})` : ''}\n• Productos para reponer: ${bajos}`;
}

/* ───────── Entrada principal ───────── */
export function responder(s: S, pregunta: string): string {
  const q = norm(pregunta).replace(/[¿?¡!]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q) return 'Escribime tu consulta. Por ejemplo: «¿cómo va el día?».';
  const has = (re: RegExp) => re.test(q);

  if (has(/\bayuda\b|que (podes|sabes|haces)|que puedo preguntar|comandos/)) return rAyuda();
  if (has(/^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey)\b/) && q.split(' ').length <= 3) return '¡Hola! 👋 Preguntame por tus ventas, la caja, el stock, tus clientes o lo que te deben. Escribí «ayuda» para ver ejemplos.';
  if (has(/resumen|como (va|vamos|anduvo|anda)|panorama|novedades/)) return rResumen(s);

  // deudas e impuestos primero: «me debe plata» no es «cuánta plata tengo», «IVA a pagar» no es «pagos a proveedores»
  if (has(/\biva\b/)) return rIva(s, q);
  if (has(/\bdebo\b|a pagar|por pagar|pagos? pendientes?|que (tengo que )?pagar|proveedor(es)? (a|por) pagar/)) return rPagar(s);
  if (has(/me debe(n)?\b|por cobrar|a cobrar|fiado|deudor|cuentas? corrientes?|quien me debe|cobros? pendientes?/)) return rCobrar(s);

  if (has(/descuento maximo|\btope\b|reglas|margen minimo/)) return rReglas(s);

  // plata disponible (antes que «caja», para «cuánto tengo en caja»)
  if (has(/cuanto (tengo|hay)|cuant[ao]s? (plata|dinero)|dinero|saldo (de )?(caja|banco)|disponible|\bbanco\b/)) return rDinero(s);
  if (has(/\bcaja\b|cierre|cerro|apertura|turno/)) return rCaja(s);

  if (has(/punto/)) return rPuntos(s, q);
  if (has(/cumple/)) return rCumple(s);
  if (has(/inactiv|dejaron de|no vuelven|en riesgo|perdid|dejo de venir/)) return rInactivos(s);
  if (has(/mas vendid|mas se vende|\btop\b|ranking|que se vende|best ?seller/)) return rTop(s, q);
  if (has(/gasto/)) return rGastos(s, q);
  if (has(/ganancia|gane|resultado|rentabilidad|utilidad|beneficio|balance/)) return rResultado(s, q);
  if (has(/vend|venta|factur|ingres|recaud/)) return rVentas(s, q);
  if (has(/transito|liberad|liberan|mercado ?libre|tienda ?nube|shopify|plataforma/)) return rTransito(s);
  if (has(/margen|poco rentable|pierdo|barato|rentables?/) && !buscarProducto(s, q)) return rMargen(s);
  if (has(/aviso|mensaje|campana|marketing|recompra|promocion/)) return rAvisos(s);

  const prod = buscarProducto(s, q);
  if (has(/stock|reponer|faltante|se acaba|queda|quedan|hay de/) ) return prod ? rProducto(s, prod) : rStockBajo(s);
  if (prod) return rProducto(s, prod);

  const c = buscarContacto(s, q);
  if (c) return rCliente(s, c);
  if (has(/cliente|compro|ultima compra|historial/)) return 'Decime el nombre del cliente. Por ejemplo: «contame de ' + (s.contactos.find(x => x.tipo === 'CLI')?.name ?? 'Juan Pérez') + '».';

  return 'No entendí esa consulta. Probá con algo como:\n' + SUGERENCIAS.map(x => `• ${x}`).join('\n') + '\nO escribí «ayuda» para ver todo lo que sé responder.';
}
