// lib/reglas.ts — reglas de negocio PURAS (sin IA, sin dependencias de la app).
// engine.ts importa de acá; este archivo no importa nada, así que no hay ciclos.

export type RubroId = 'gastro' | 'retail' | 'servicios' | 'mayorista' | 'custom';
export type Tono = 'cercano' | 'formal' | 'directo';
export type ModoMargen = 'bloquear' | 'avisar';

export type Reglas = {
  rubro: RubroId;
  margenMin: number;      // % de margen neto mínimo exigido por operación
  topeDesc: number;       // % máximo de descuento total (Happy Hour + manual + canje) sobre el bruto
  modoMargen: ModoMargen; // 'bloquear' rechaza la venta · 'avisar' la deja pasar (la UI muestra el aviso)
  recompraDias: number;   // ciclo estimado de recompra del rubro
  inactivoDias: number;   // días sin comprar para considerar al cliente inactivo
  tono: Tono;             // tono sugerido de comunicación
  emojis: boolean;
  firma: string;
  links: { nombre: string; url: string }[];
  plantillas: Record<string, string>; // textos de plantillas editados por el dueño (id → texto); sin entrada = original
};

type Preset = {
  nombre: string; detalle: string;
  recompraDias: number; inactivoDias: number; tono: Tono; emojis: boolean;
  margenMin: number; topeDesc: number;
  fid: { pesos: number; valor: number }; // 1 punto cada «pesos» $ · cada punto canjea «valor» $
};

// Valores iniciales SUGERIDOS: son un punto de partida, el dueño los ajusta en Configuración.
export const RUBROS: Record<RubroId, Preset> = {
  gastro:    { nombre: 'Gastronomía / Alimentos', detalle: 'Recompra frecuente, ticket bajo',
               recompraDias: 7,  inactivoDias: 30,  tono: 'cercano', emojis: true,  margenMin: 30, topeDesc: 20, fid: { pesos: 100, valor: 5 } },
  retail:    { nombre: 'Retail / Indumentaria', detalle: 'Recompra por temporada',
               recompraDias: 45, inactivoDias: 90,  tono: 'cercano', emojis: true,  margenMin: 35, topeDesc: 25, fid: { pesos: 100, valor: 4 } },
  servicios: { nombre: 'Servicios', detalle: 'Recompra por ciclo de servicio',
               recompraDias: 60, inactivoDias: 120, tono: 'directo', emojis: false, margenMin: 40, topeDesc: 15, fid: { pesos: 100, valor: 5 } },
  mayorista: { nombre: 'Mayorista / B2B', detalle: 'Pocos clientes, tickets altos, margen ajustado',
               recompraDias: 30, inactivoDias: 90,  tono: 'formal',  emojis: false, margenMin: 12, topeDesc: 8,  fid: { pesos: 500, valor: 10 } },
  custom:    { nombre: 'Personalizado', detalle: 'Configurás todo a mano',
               recompraDias: 15, inactivoDias: 60,  tono: 'cercano', emojis: true,  margenMin: 0,  topeDesc: 100, fid: { pesos: 100, valor: 5 } },
};

// Por defecto NO restringe nada (margen mínimo 0, tope 100, solo avisa): un negocio existente sigue vendiendo igual.
export const reglasDefault = (): Reglas => ({
  rubro: 'custom', margenMin: 0, topeDesc: 100, modoMargen: 'avisar',
  recompraDias: 15, inactivoDias: 60, tono: 'cercano', emojis: true, firma: '', links: [], plantillas: {},
});

// Aplica el preset de un rubro conservando firma y links. 'custom' no toca los valores.
export function aplicarPreset(actual: Reglas, id: RubroId): Reglas {
  if (id === 'custom') return { ...actual, rubro: 'custom' };
  const p = RUBROS[id];
  return { ...actual, rubro: id, margenMin: p.margenMin, topeDesc: p.topeDesc, modoMargen: 'bloquear',
    recompraDias: p.recompraDias, inactivoDias: p.inactivoDias, tono: p.tono, emojis: p.emojis };
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const f1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('es-AR');

/** Ganancia y margen neto de una operación.
 *  ingreso  = lo que realmente es ingreso del negocio (sin IVA y sin recargos trasladados al cliente)
 *  costo    = costo de la mercadería vendida
 *  comision = comisiones de cobro / canal que absorbe el comercio */
export function margenNeto(m: { ingreso: number; costo: number; comision: number }) {
  const ganancia = r2(m.ingreso - m.costo - m.comision);
  const pct = m.ingreso > 0 ? r2((ganancia / m.ingreso) * 100) : ganancia < 0 ? -100 : 0;
  return { ganancia, pct };
}

/** Evalúa una venta contra las reglas. `msgs` siempre trae los incumplimientos; `err` solo si el modo es 'bloquear'. */
export function evaluarVenta(r: Reglas, x: { bruto: number; descuento: number; ganancia: number; pct: number }) {
  const msgs: string[] = [];
  const dpct = x.bruto > 0 ? (x.descuento / x.bruto) * 100 : 0;
  if (dpct > r.topeDesc + 1e-9) msgs.push(`El descuento total es ${f1(dpct)}% y el tope configurado es ${f1(r.topeDesc)}%.`);
  if (x.pct < r.margenMin - 1e-9) msgs.push(`El margen neto de esta venta es ${f1(x.pct)}% y el mínimo exigido es ${f1(r.margenMin)}%.`);
  return { ok: msgs.length === 0, msgs, err: r.modoMargen === 'bloquear' && msgs.length ? msgs.join(' ') : null };
}

/** Mayor descuento ($) que se puede dar sin pasar el tope ni perforar el margen mínimo.
 *  bruto y costo sin IVA · comPct = % de comisión que absorbe el comercio sobre lo cobrado. */
export function descuentoMaximo(r: Reglas, bruto: number, costo: number, comPct = 0) {
  if (!(bruto > 0)) return 0;
  const den = 1 - comPct / 100 - r.margenMin / 100;
  if (den <= 0.0001) return 0;
  const porTope = (bruto * r.topeDesc) / 100;
  const porMargen = Math.max(0, bruto - costo / den); // ingreso mínimo para sostener el margen
  return r2(Math.min(porTope, porMargen));
}

/** Valida y normaliza un cambio manual de reglas. Devuelve mensaje de error o null. */
export function validarReglas(r: Partial<Reglas>): string | null {
  if (r.margenMin != null && !(r.margenMin >= 0 && r.margenMin <= 95)) return 'El margen mínimo debe estar entre 0 y 95%.';
  if (r.topeDesc != null && !(r.topeDesc >= 0 && r.topeDesc <= 100)) return 'El tope de descuento debe estar entre 0 y 100%.';
  if (r.recompraDias != null && !(r.recompraDias > 0)) return 'El ciclo de recompra debe ser mayor a 0 días.';
  if (r.inactivoDias != null && !(r.inactivoDias > 0)) return 'Los días de inactividad deben ser mayores a 0.';
  return null;
}
