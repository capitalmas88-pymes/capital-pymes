'use client';
// Guardar como app/IA.tsx (al lado de page.tsx). Ya NO usa IA externa ni /api/ia:
// el asistente responde con los datos del sistema y los textos/SEO salen de plantillas + datos del producto.
import { useEffect, useRef, useState } from 'react';
import { S, guardarContenido, money, stk } from '../lib/engine';
import { Seo, slugify, CANALES, TONOS, descripcionProducto, seoProducto } from '../lib/seo';
import { responder, SUGERENCIAS } from '../lib/asistente';

type Act = (fn: (n: S) => string | null, ok: string) => boolean;
const COL = { ok: '#3fb950', mid: '#d29922', bad: '#f85149', azul: '#58a6ff' };

/* ═════════ 1. Asistente flotante (responde con los datos del sistema) ═════════ */
type Msg = { role: 'user' | 'assistant'; content: string };

export function ChatIA({ s }: { s: S }) {
  const [open, setOpen] = useState(false); const [msgs, setMsgs] = useState<Msg[]>([]); const [txt, setTxt] = useState('');
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);

  const enviar = (t: string) => {
    const q = t.trim(); if (!q) return;
    // se responde con el estado actual de la app (s se actualiza solo): no hay red ni claves de por medio
    setMsgs(m => [...m, { role: 'user', content: q }, { role: 'assistant', content: responder(s, q) }]); setTxt('');
  };

  if (!open) return <button className="p" onClick={() => setOpen(true)} title="Asistente"
    style={{ position: 'fixed', right: 18, bottom: 18, borderRadius: 999, padding: '12px 18px', zIndex: 50, boxShadow: '0 4px 14px rgba(0,0,0,.5)' }}>🤖 Asistente</button>;
  return (<div className="box" style={{ position: 'fixed', right: 18, bottom: 18, width: 'min(380px, calc(100vw - 36px))', height: 'min(560px, calc(100vh - 36px))',
    zIndex: 50, display: 'flex', flexDirection: 'column', boxShadow: '0 8px 30px rgba(0,0,0,.6)' }}>
    <div className="row"><b>🤖 Asistente de {s.neg.nombre || 'tu negocio'}</b>
      <span><button onClick={() => setMsgs([])} title="Nueva conversación">🗑️</button> <button onClick={() => setOpen(false)}>✕</button></span></div>
    <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
      {!msgs.length && (<><p className="mut">Preguntame sobre ventas, caja, stock, clientes o cuentas pendientes. Respondo con los datos de tu sistema y no modifico nada. Escribí «ayuda» para ver todo lo que sé responder.</p>
        <div className="pills">{SUGERENCIAS.map(q => <button key={q} onClick={() => enviar(q)}>{q}</button>)}</div></>)}
      {msgs.map((m, i) => (<div key={i} style={{ margin: '8px 0', textAlign: m.role === 'user' ? 'right' : 'left' }}>
        <span style={{ display: 'inline-block', maxWidth: '88%', padding: '8px 12px', borderRadius: 12, whiteSpace: 'pre-wrap', textAlign: 'left',
          background: m.role === 'user' ? '#1f6feb' : '#21262d', color: '#e6edf3' }}>{m.content}</span></div>))}
      <div ref={fin} /></div>
    <div className="form" style={{ gridTemplateColumns: '1fr auto' }}>
      <input value={txt} placeholder="Escribí tu consulta…" onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') enviar(txt); }} />
      <button className="p" disabled={!txt.trim()} onClick={() => enviar(txt)}>Enviar</button></div></div>);
}

/* ═════════ 2 y 3. Productos y combos: descripción comercial + SEO ═════════ */
function Editor({ s, act, id, onClose }: { s: S; act: Act; id: number; onClose: () => void }) {
  const p = s.prods.find(x => x.id === id)!;
  const [canal, setCanal] = useState(CANALES[0]); const [tono, setTono] = useState(TONOS[0]);
  const [rubro, setRubro] = useState(''); const [ciudad, setCiudad] = useState('');
  const [desc, setDesc] = useState(p.desc ?? ''); const [n, setN] = useState(0);
  const [seo, setSeo] = useState<Seo>(p.seo ?? { titulo: '', descripcion: '', keywords: [], slug: slugify(p.name) });
  const cnt = (v: string, max: number) => <small style={{ color: v.length > max ? COL.bad : '#8b949e' }}>{v.length}/{max}</small>;
  return (<div className="box" style={{ marginTop: 10, borderColor: COL.azul }}>
    <div className="row"><h3>✨ {p.combo ? '🎁 ' : ''}{p.name} · {money(p.price)}</h3><button onClick={onClose}>✕ Cerrar</button></div>
    <h3>Descripción comercial</h3>
    <div className="form">
      <label>Canal<select value={canal} onChange={e => setCanal(e.target.value)}>{CANALES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Tono<select value={tono} onChange={e => setTono(e.target.value)}>{TONOS.map(c => <option key={c}>{c}</option>)}</select></label></div>
    <div className="pills"><button className="p" onClick={() => { setDesc(descripcionProducto(s, p, canal, tono, n)); setN(n + 1); }}>{n ? '🔄 Otra variante' : '✨ Generar descripción'}</button>
      {desc && <button onClick={() => navigator.clipboard?.writeText(desc)}>📋 Copiar</button>}</div>
    <textarea rows={6} style={{ width: '100%' }} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Acá aparece el texto. Podés editarlo antes de guardar." />
    <p className="mut">Se arma con el nombre, el precio, las notas y el stock del producto. Nunca muestra costo ni margen, y solo menciona pocas unidades si el stock realmente es bajo.</p>

    <h3>SEO para el catálogo online</h3>
    <div className="form">
      <label>Rubro (opcional)<input value={rubro} onChange={e => setRubro(e.target.value)} placeholder="Ej: panadería artesanal" /></label>
      <label>Ciudad / zona (opcional)<input value={ciudad} onChange={e => setCiudad(e.target.value)} placeholder="Ej: Río Tercero, Córdoba" /></label></div>
    <div className="pills"><button className="p" onClick={() => setSeo(seoProducto(s, p, rubro, ciudad))}>🔎 Sugerir SEO</button></div>
    <div className="form">
      <label>Título SEO {cnt(seo.titulo, 60)}<input value={seo.titulo} onChange={e => setSeo({ ...seo, titulo: e.target.value })} /></label>
      <label>Meta descripción {cnt(seo.descripcion, 155)}<input value={seo.descripcion} onChange={e => setSeo({ ...seo, descripcion: e.target.value })} /></label>
      <label>Palabras clave (separadas por coma)<input value={seo.keywords.join(', ')} onChange={e => setSeo({ ...seo, keywords: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>
      <label>Slug (URL)<input value={seo.slug} onChange={e => setSeo({ ...seo, slug: slugify(e.target.value) })} /></label></div>
    <div style={{ border: '1px solid #30363d', borderRadius: 8, padding: '8px 12px', margin: '8px 0' }}>
      <small className="mut">Vista previa en Google</small>
      <div style={{ color: '#8ab4f8', fontSize: 18 }}>{seo.titulo || p.name}</div>
      <div style={{ color: '#3fb950', fontSize: 12 }}>tutienda.com/productos/{seo.slug || slugify(p.name)}</div>
      <div style={{ color: '#bdc1c6', fontSize: 13 }}>{seo.descripcion || 'Sin meta descripción todavía.'}</div></div>
    <button className="p" onClick={() => { if (act(n2 => guardarContenido(n2, id, desc.trim(), seo), `Contenido de «${p.name}» guardado.`)) onClose(); }}>💾 Guardar en el producto</button></div>);
}

export function CatalogoIA({ s, act }: { s: S; act: Act }) {
  const [id, setId] = useState(0);
  return (<div className="box" style={{ marginTop: 14 }}><h3>✨ Contenido comercial y SEO</h3>
    <p className="mut">Generá textos para redes y e-commerce y los metadatos para buscadores a partir de los datos de cada producto. Todo es editable antes de guardar. Incluye combos.</p>
    <div className="scroll"><table><thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th>Descripción</th><th>SEO</th><th></th></tr></thead><tbody>
      {s.prods.map(p => (<tr key={p.id}><td>{p.combo ? '🎁 ' : ''}{p.name}</td><td>{money(p.price)}</td><td>{stk(s, p)}</td>
        <td>{p.desc ? '✅' : '—'}</td><td>{p.seo?.titulo ? '✅' : '—'}</td>
        <td><button className="p" onClick={() => setId(id === p.id ? 0 : p.id)}>✨ Generar</button></td></tr>))}</tbody></table></div>
    {id > 0 && <Editor key={id} s={s} act={act} id={id} onClose={() => setId(0)} />}</div>);
}
