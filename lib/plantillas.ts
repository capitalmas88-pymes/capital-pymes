// lib/plantillas.ts — motor de mensajes SIN IA: 50 plantillas en 10 situaciones.
// Variables {nombre}, bloques condicionales [?variable: texto], rotación por semilla y edición con "restaurar".

import { money, reglasDe, ventasDe, puntosDe, diasSinComprar } from './engine';
import type { S, Aviso } from './engine';
import type { Tono } from './reglas';

export type Situacion =
  | 'posventa' | 'reposicion' | 'riesgo' | 'inactivo' | 'puntos_vencer'
  | 'puntos_canje' | 'cumple' | 'bienvenida' | 'referidos' | 'sobrestock';

export type Ctx = Record<string, string | number | undefined | null>;
export type Plantilla = { id: string; sit: Situacion; tono: Tono; texto: string };

// `necesita` = variables que el sistema NO puede completar solo y hay que pasar en `extra`
export const SITUACIONES: Record<Situacion, { nombre: string; cuando: string; necesita: string[] }> = {
  posventa:      { nombre: 'Posventa',                cuando: '24–48 hs después de una compra',                necesita: [] },
  reposicion:    { nombre: 'Reposición',              cuando: 'Se cumplió el ciclo de recompra de un producto', necesita: [] },
  riesgo:        { nombre: 'Cliente en riesgo',       cuando: 'Hace más de lo habitual que no compra',          necesita: [] },
  inactivo:      { nombre: 'Relanzamiento',           cuando: 'Cliente inactivo, con oferta',                   necesita: [] },
  puntos_vencer: { nombre: 'Puntos por vencer',       cuando: 'Puntos que caducan pronto',                      necesita: ['puntos_vencen', 'dias_vencen'] },
  puntos_canje:  { nombre: 'Premio listo para canjear', cuando: 'Tiene puntos disponibles para usar',           necesita: [] },
  cumple:        { nombre: 'Cumpleaños',              cuando: 'Cumpleaños próximo o de hoy',                    necesita: [] },
  bienvenida:    { nombre: 'Bienvenida',              cuando: 'Cliente nuevo, primera compra',                  necesita: [] },
  referidos:     { nombre: 'Referidos',               cuando: 'Pedir recomendaciones a un buen cliente',        necesita: [] },
  sobrestock:    { nombre: 'Sobrestock / promo',      cuando: 'Producto con stock inmovilizado',                necesita: ['producto_promo'] },
};

// 10 situaciones × 5 variantes (2 cercanas · 2 directas · 1 formal) = 50 mensajes
export const PLANTILLAS: Plantilla[] = [
  // ── Posventa ──
  { id: 'posventa-1', sit: 'posventa', tono: 'cercano', texto: 'Hola {nombre}, ¿cómo estás? 😊 Te escribo de {negocio} para saber qué tal te fue con {ultimo_producto}. ¿Estuvo todo bien? Cualquier cosa, respondeme por acá.' },
  { id: 'posventa-2', sit: 'posventa', tono: 'cercano', texto: '¡Hola {nombre}! Gracias por tu compra en {negocio} 🙌 ¿Cómo te cayó {ultimo_producto}? Tu opinión nos ayuda un montón.' },
  { id: 'posventa-3', sit: 'posventa', tono: 'directo', texto: 'Hola {nombre}, ¿llegó todo bien con {ultimo_producto}? Si hubo algún problema, avisame y lo resolvemos hoy.' },
  { id: 'posventa-4', sit: 'posventa', tono: 'directo', texto: '{nombre}, ¿qué te pareció {ultimo_producto}? Respondeme con un ✔ si estuvo todo bien o contame qué podemos mejorar.' },
  { id: 'posventa-5', sit: 'posventa', tono: 'formal',  texto: 'Estimado/a {nombre}: desde {negocio} queremos confirmar que su compra de {ultimo_producto} haya sido satisfactoria. Quedamos a su disposición ante cualquier consulta.' },

  // ── Reposición ──
  { id: 'reposicion-1', sit: 'reposicion', tono: 'cercano', texto: 'Hola {nombre} 👋 Hace {dias_sin_comprar} días que te llevaste {ultimo_producto}, ¿ya te estás quedando sin? Te lo guardamos para que pases cuando quieras. [?puntos_saldo:Además tenés {puntos_saldo} puntos para usar.]' },
  { id: 'reposicion-2', sit: 'reposicion', tono: 'cercano', texto: '¡Hola {nombre}! Calculamos que {ultimo_producto} se te puede estar terminando 😉 ¿Te preparamos uno en {negocio}?' },
  { id: 'reposicion-3', sit: 'reposicion', tono: 'directo', texto: '{nombre}, pasaron {dias_sin_comprar} días desde tu última compra de {ultimo_producto}. ¿Reponemos? Respondé SÍ y te lo dejamos listo.' },
  { id: 'reposicion-4', sit: 'reposicion', tono: 'directo', texto: 'Hola {nombre}. Es momento de reponer {ultimo_producto}. Avisame y te lo reservo en {negocio}.' },
  { id: 'reposicion-5', sit: 'reposicion', tono: 'formal',  texto: 'Estimado/a {nombre}: según su ciclo habitual de compra, es buen momento para reponer {ultimo_producto}. Quedamos atentos para coordinar su pedido.' },

  // ── Cliente en riesgo ──
  { id: 'riesgo-1', sit: 'riesgo', tono: 'cercano', texto: 'Hola {nombre}, ¿cómo andás? Hace un tiempo que no te vemos por {negocio} y quería saludarte 😊 ¿Todo bien? [?puntos_saldo:Te recuerdo que tenés {puntos_saldo} puntos esperándote.]' },
  { id: 'riesgo-2', sit: 'riesgo', tono: 'cercano', texto: '¡{nombre}, te extrañamos! Pasaron {dias_sin_comprar} días desde tu última visita a {negocio}. Cuando quieras, acá estamos 🙌' },
  { id: 'riesgo-3', sit: 'riesgo', tono: 'directo', texto: '{nombre}, hace {dias_sin_comprar} días que no comprás en {negocio}. ¿Hubo algo que no te convenció? Contame y lo mejoro.' },
  { id: 'riesgo-4', sit: 'riesgo', tono: 'directo', texto: 'Hola {nombre}. Vi que hace {dias_sin_comprar} días que no nos visitás. ¿Te ayudo con algo? [?puntos_saldo:Tenés {puntos_saldo} puntos disponibles.]' },
  { id: 'riesgo-5', sit: 'riesgo', tono: 'formal',  texto: 'Estimado/a {nombre}: hemos notado que no registra compras recientes en {negocio}. Si lo desea, podemos ayudarle con lo que necesite.' },

  // ── Relanzamiento (inactivos, con oferta) ──
  { id: 'inactivo-1', sit: 'inactivo', tono: 'cercano', texto: 'Hola {nombre}, ¡te extrañamos en {negocio}! 💚 Hace {dias_sin_comprar} días que no nos visitás. Con este mensaje tenés {oferta}% de descuento en tu próxima compra. ¡Te esperamos!' },
  { id: 'inactivo-2', sit: 'inactivo', tono: 'cercano', texto: '¡{nombre}, cuánto tiempo! 😍 Volvé a {negocio} y llevate {oferta}% de descuento en tu próxima compra. Es nuestra forma de decirte que te extrañamos.' },
  { id: 'inactivo-3', sit: 'inactivo', tono: 'directo', texto: '{nombre}, hace {dias_sin_comprar} días que no comprás. Para que vuelvas, tenés {oferta}% de descuento en tu próxima compra en {negocio}. Mencioná este mensaje al pagar.' },
  { id: 'inactivo-4', sit: 'inactivo', tono: 'directo', texto: 'Hola {nombre}. Tu {oferta}% de descuento te espera en {negocio}, válido en tu próxima compra. ¿Pasás esta semana?' },
  { id: 'inactivo-5', sit: 'inactivo', tono: 'formal',  texto: 'Estimado/a {nombre}: como cliente de {negocio}, le ofrecemos un {oferta}% de descuento en su próxima compra. Será un gusto volver a atenderle.' },

  // ── Puntos por vencer ──
  { id: 'puntos_vencer-1', sit: 'puntos_vencer', tono: 'cercano', texto: 'Hola {nombre} ⏳ Te aviso que {puntos_vencen} de tus puntos vencen en {dias_vencen} días. Pasá por {negocio} y usalos antes de perderlos.' },
  { id: 'puntos_vencer-2', sit: 'puntos_vencer', tono: 'cercano', texto: '¡{nombre}! Tenés {puntos_saldo} puntos en {negocio} y {puntos_vencen} se vencen en {dias_vencen} días 🎁 No los dejes pasar.' },
  { id: 'puntos_vencer-3', sit: 'puntos_vencer', tono: 'directo', texto: '{nombre}, {puntos_vencen} puntos tuyos vencen en {dias_vencen} días. Canjealos en tu próxima compra en {negocio}.' },
  { id: 'puntos_vencer-4', sit: 'puntos_vencer', tono: 'directo', texto: 'Aviso: {puntos_vencen} de tus puntos vencen en {dias_vencen} días. Usalos en {negocio} antes de esa fecha.' },
  { id: 'puntos_vencer-5', sit: 'puntos_vencer', tono: 'formal',  texto: 'Estimado/a {nombre}: le informamos que {puntos_vencen} de sus puntos vencerán en {dias_vencen} días. Puede canjearlos en su próxima compra en {negocio}.' },

  // ── Premio listo para canjear ──
  { id: 'puntos_canje-1', sit: 'puntos_canje', tono: 'cercano', texto: '¡Buenas noticias, {nombre}! 🎉 Juntaste {puntos_saldo} puntos en {negocio}: equivalen a {puntos_valor} de descuento en tu próxima compra.' },
  { id: 'puntos_canje-2', sit: 'puntos_canje', tono: 'cercano', texto: 'Hola {nombre} 😊 Ya tenés {puntos_saldo} puntos para canjear ({puntos_valor} de descuento). Cuando pases por {negocio}, pedí usarlos.' },
  { id: 'puntos_canje-3', sit: 'puntos_canje', tono: 'directo', texto: '{nombre}, tenés {puntos_saldo} puntos disponibles = {puntos_valor} de descuento. Pedí el canje al pagar en {negocio}.' },
  { id: 'puntos_canje-4', sit: 'puntos_canje', tono: 'directo', texto: 'Tu saldo en {negocio}: {puntos_saldo} puntos ({puntos_valor}). Podés usarlos en tu próxima compra.' },
  { id: 'puntos_canje-5', sit: 'puntos_canje', tono: 'formal',  texto: 'Estimado/a {nombre}: su saldo actual es de {puntos_saldo} puntos, equivalentes a {puntos_valor} de descuento en {negocio}. Puede canjearlos en su próxima compra.' },

  // ── Cumpleaños ──
  { id: 'cumple-1', sit: 'cumple', tono: 'cercano', texto: '¡Feliz cumpleaños, {nombre}! 🎂 Todo el equipo de {negocio} te desea un día genial. ¡Pasá a festejar con nosotros!' },
  { id: 'cumple-2', sit: 'cumple', tono: 'cercano', texto: '¡{nombre}, hoy es tu día! 🎉 Desde {negocio} te mandamos un abrazo enorme y los mejores deseos.' },
  { id: 'cumple-3', sit: 'cumple', tono: 'directo', texto: 'Feliz cumple, {nombre}. Saludos de parte de {negocio}. Mostrá este mensaje y tenés {oferta}% de descuento en tu próxima compra.' },
  { id: 'cumple-4', sit: 'cumple', tono: 'directo', texto: '{nombre}, ¡feliz cumpleaños! De parte de todos en {negocio}. Que tengas un gran día.' },
  { id: 'cumple-5', sit: 'cumple', tono: 'formal',  texto: 'Estimado/a {nombre}: en nombre de {negocio} le deseamos un muy feliz cumpleaños.' },

  // ── Bienvenida (cliente nuevo) ──
  { id: 'bienvenida-1', sit: 'bienvenida', tono: 'cercano', texto: '¡Hola {nombre}, bienvenido/a a {negocio}! 🙌 Gracias por tu primera compra. [?puntos_saldo:Ya sumaste {puntos_saldo} puntos para la próxima.] Cualquier cosa, escribime por acá.' },
  { id: 'bienvenida-2', sit: 'bienvenida', tono: 'cercano', texto: '¡Bienvenido/a, {nombre}! 😊 Nos alegra tenerte en {negocio}. Si necesitás algo, acá estamos.' },
  { id: 'bienvenida-3', sit: 'bienvenida', tono: 'directo', texto: '{nombre}, gracias por tu primera compra en {negocio}. [?puntos_saldo:Tenés {puntos_saldo} puntos acumulados.] Guardá este número para pedidos y consultas.' },
  { id: 'bienvenida-4', sit: 'bienvenida', tono: 'directo', texto: 'Hola {nombre}. Registramos tu primera compra en {negocio}. Guardá este contacto para pedidos y consultas.' },
  { id: 'bienvenida-5', sit: 'bienvenida', tono: 'formal',  texto: 'Estimado/a {nombre}: le damos la bienvenida a {negocio} y le agradecemos su primera compra. Quedamos a su disposición.' },

  // ── Referidos ──
  { id: 'referidos-1', sit: 'referidos', tono: 'cercano', texto: 'Hola {nombre} 😊 Si te gustó {negocio}, ¿le recomendarías a un amigo o familiar? Nos ayudás un montón. [?premio_referido:Como agradecimiento, {premio_referido}.]' },
  { id: 'referidos-2', sit: 'referidos', tono: 'cercano', texto: '¡{nombre}! Los mejores clientes de {negocio} llegan por recomendación 🙌 ¿Tenés a alguien a quien le pueda servir? [?premio_referido:Te damos {premio_referido} por cada referido que compre.]' },
  { id: 'referidos-3', sit: 'referidos', tono: 'directo', texto: '{nombre}, ¿conocés a alguien que necesite lo que vendemos en {negocio}? Pasale mi contacto. [?premio_referido:Beneficio por referido: {premio_referido}.]' },
  { id: 'referidos-4', sit: 'referidos', tono: 'directo', texto: 'Hola {nombre}. Si recomendás {negocio} a alguien y compra, avisame. [?premio_referido:Recibís {premio_referido}.]' },
  { id: 'referidos-5', sit: 'referidos', tono: 'formal',  texto: 'Estimado/a {nombre}: si está conforme con {negocio}, le agradeceremos que nos recomiende con sus conocidos. [?premio_referido:Beneficio por recomendación: {premio_referido}.]' },

  // ── Sobrestock / promo ──
  { id: 'sobrestock-1', sit: 'sobrestock', tono: 'cercano', texto: 'Hola {nombre} 👋 Esta semana tenemos {producto_promo} con {oferta}% de descuento en {negocio}. ¿Te lo reservo?' },
  { id: 'sobrestock-2', sit: 'sobrestock', tono: 'cercano', texto: '¡{nombre}! 😍 Promo en {negocio}: {producto_promo} con {oferta}% de descuento. Si te interesa, respondeme y te lo separo.' },
  { id: 'sobrestock-3', sit: 'sobrestock', tono: 'directo', texto: '{nombre}: {producto_promo} con {oferta}% de descuento en {negocio}. ¿Te reservo uno?' },
  { id: 'sobrestock-4', sit: 'sobrestock', tono: 'directo', texto: 'Promo: {producto_promo} con {oferta}% de descuento. Respondé SÍ y te lo dejo apartado.' },
  { id: 'sobrestock-5', sit: 'sobrestock', tono: 'formal',  texto: 'Estimado/a {nombre}: le informamos que {producto_promo} cuenta con un {oferta}% de descuento en {negocio}. Quedamos a su disposición para reservárselo.' },
];

/* ───────── Selección y edición ───────── */
export type Variante = Plantilla & { editada: boolean };

/** Las 5 variantes de una situación: primero las del tono del negocio. `over` = ediciones guardadas (id → texto). */
export function variantes(sit: Situacion, tono: Tono, over: Record<string, string> = {}): Variante[] {
  const ps = PLANTILLAS.filter(p => p.sit === sit);
  return [...ps.filter(p => p.tono === tono), ...ps.filter(p => p.tono !== tono)]
    .map(p => ({ ...p, texto: over[p.id] ?? p.texto, editada: over[p.id] != null }));
}
/** Rota entre las variantes del tono del negocio según la semilla (así no mandás siempre lo mismo). */
export function elegir(sit: Situacion, tono: Tono, seed: number, over: Record<string, string> = {}): Variante {
  const pool = variantes(sit, tono, over).filter(v => v.tono === tono);
  const lista = pool.length ? pool : variantes(sit, tono, over);
  return lista[Math.abs(Math.floor(seed)) % lista.length];
}

/* ───────── Render: variables + condicionales ───────── */
const lleno = (v: unknown) => v != null && v !== '' && !(typeof v === 'number' && !(v > 0));
const EMOJI = /[\uD83C-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF]|\uFE0F/g;
const limpiar = (t: string) => t.replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1').trim();

/** {variable} → valor · [?variable: texto] → el bloque se muestra solo si la variable tiene valor (número > 0 o texto). */
export function renderizar(texto: string, ctx: Ctx, opts: { emojis?: boolean; firma?: string } = {}) {
  const faltan = new Set<string>();
  let t = texto.replace(/\[\?(\w+):([^\]]*)\]/g, (_m, k: string, body: string) => (lleno(ctx[k]) ? body : ''));
  t = t.replace(/\{(\w+)\}/g, (_m, k: string) => {
    const v = ctx[k];
    if (v == null || v === '') { faltan.add(k); return ''; }
    return String(v);
  });
  if (opts.emojis === false) t = t.replace(EMOJI, '');
  t = limpiar(t);
  if (opts.firma && opts.firma.trim()) t += `\n— ${opts.firma.trim()}`;
  return { texto: t, faltan: [...faltan] };
}

/* ───────── Datos reales del cliente ───────── */
export function contexto(s: S, cid: number, extra: Ctx = {}): Ctx {
  const c = s.contactos.find(x => x.id === cid);
  const v = ventasDe(s, cid).sort((a, b) => (a.at < b.at ? 1 : -1)); // más reciente primero
  const nombres = [...new Set((v[0]?.items ?? []).map(i => i.name))].slice(0, 2);
  const dias = diasSinComprar(s, cid);
  const pts = s.cfg.fid.activo ? puntosDe(s, cid) : 0;
  const l1 = reglasDe(s).links[0];
  return {
    nombre: c?.name ?? '',
    negocio: s.neg.nombre || 'nuestro local',
    ultimo_producto: nombres.join(' y '),
    dias_sin_comprar: dias ?? '',
    dias: dias ?? '', // alias del texto viejo «Hace {dias} días…»
    puntos_saldo: pts,
    puntos_valor: pts > 0 ? money(pts * s.cfg.fid.valor) : '',
    oferta: s.cfg.camp.ofertaPct,
    link: l1?.url ?? '',
    ...extra,
  };
}

/** Un mensaje listo: rota la variante, completa los datos, respeta emojis y firma del negocio. */
export function generar(s: S, cid: number, sit: Situacion, o: { seed?: number; extra?: Ctx } = {}) {
  const r = reglasDe(s);
  const seed = o.seed ?? cid + Math.floor(Date.now() / 864e5);
  const v = elegir(sit, r.tono, seed, r.plantillas);
  return { id: v.id, ...renderizar(v.texto, contexto(s, cid, o.extra), { emojis: r.emojis, firma: r.firma }) };
}
/** Las 5 variantes de la situación ya completadas, para que el dueño elija. */
export function generarTodas(s: S, cid: number, sit: Situacion, extra: Ctx = {}) {
  const r = reglasDe(s), ctx = contexto(s, cid, extra);
  return variantes(sit, r.tono, r.plantillas).map(v => ({
    id: v.id, tono: v.tono, editada: v.editada, ...renderizar(v.texto, ctx, { emojis: r.emojis, firma: r.firma }),
  }));
}

/** Compatibilidad con la cola de avisos automáticos (cumpleaños / recompra / relanzamiento). */
export function mensajeAviso(s: S, a: Aviso, seed?: number) {
  const sit: Situacion = a.tipo === 'CUMPLE' ? 'cumple' : a.tipo === 'RECOMPRA' ? 'reposicion' : 'inactivo';
  const extra: Ctx = { dias_sin_comprar: a.dias, dias: a.dias };
  if (a.prod) extra.ultimo_producto = a.prod;
  return generar(s, a.cid, sit, { seed, extra });
}

/** Edición del dueño / restaurar el original (guardá luego la config para que persista). */
export function editarPlantilla(s: S, id: string, texto: string): string | null {
  if (!PLANTILLAS.some(p => p.id === id)) return 'Esa plantilla no existe.';
  if (!texto.trim()) return 'El mensaje no puede quedar vacío.';
  s.cfg.reglas = { ...reglasDe(s), plantillas: { ...reglasDe(s).plantillas, [id]: texto } };
  return null;
}
export function restaurarPlantilla(s: S, id: string): string | null {
  const { [id]: _quitada, ...resto } = reglasDe(s).plantillas;
  s.cfg.reglas = { ...reglasDe(s), plantillas: resto };
  return null;
}

/** Link para abrir WhatsApp con el mensaje escrito. Asume Argentina (549 + número sin 0 ni 15). */
export function linkWhatsApp(tel: string, texto: string, pais = '549') {
  let n = (tel || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!n) return '';
  if (!n.startsWith('54')) n = pais + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}
