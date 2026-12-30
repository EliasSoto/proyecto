import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const endpoint = (import.meta.env.DEV ? (import.meta.env.VITE_API_URL || 'http://localhost:8000') : '') + '/api/contacts'
const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const paths = {
  plus: 'M12 5v14M5 12h14',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  back: 'M15 5l-7 7 7 7'
}
function Icon({name}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
function Avatar({contact}) {
  const initials = contact.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('')
  return <span className="avatar" aria-hidden="true" style={{'--h': [214,257,168,341,28][(contact.id-1)%5]}}>{initials.toUpperCase()}</span>
}

function App() {
  const [items,setItems] = useState(null)
  const [query,setQuery] = useState('')
  const [selected,setSelected] = useState(null)
  const [mode,setMode] = useState('list')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)

  async function load() {
    setError('')
    try {
      const res = await fetch(endpoint)
      if (!res.ok) throw Error()
      setItems(await res.json())
    } catch { setError('No se pudo cargar la agenda.') }
  }
  useEffect(()=>{ load() },[])

  const q = normalize(query.trim())
  const visible = (items ?? []).filter(c =>
    normalize(c.name).includes(q) || normalize(c.email || '').includes(q) ||
    c.phone.includes(q) || (/^[0-9 ()+.-]+$/.test(q) && /\d/.test(q) &&
      c.phone.replace(/\D/g,'').includes(q.replace(/\D/g,'')))
  ).sort((a,b)=>a.name.localeCompare(b.name,'es'))
  const current = visible.find(c=>c.id===selected) || visible[0]
  function change(next) {
    setError('')
    setMode(next)
  }
  async function save(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    data.email ||= null
    if (!data.name.trim() || (!data.phone.trim() && !data.email))
      return setError('Indica el nombre y al menos un teléfono o correo.')
    setBusy(true)
    try {
      const res = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
      if (res.status===422) return setError('Revisa el correo y el teléfono. El número necesita al menos tres dígitos.')
      if (!res.ok) throw Error()
      const contact = await res.json()
      setItems([...items,contact])
      setSelected(contact.id)
      setQuery('')
      change('detail')
    } catch { setError('No se pudo guardar el contacto.') }
    finally { setBusy(false) }
  }
  async function remove() {
    setBusy(true)
    try {
      const res = await fetch(endpoint+'/'+current.id,{method:'DELETE'})
      if (!res.ok && res.status!==404) throw Error()
      setItems(items.filter(c=>c.id!==current.id))
      change('list')
    } catch { setError('No se pudo eliminar el contacto.') }
    finally { setBusy(false) }
  }

  const add = <button className="primary" disabled={!items || busy || mode==='new'} onClick={()=>change('new')}><Icon name="plus"/>Nuevo contacto</button>
  return <main className={mode}>
    <aside>
      <header><h1>Contactos</h1><span>{items?.length}</span></header>
      <label className="search"><Icon name="search"/><input type="search" aria-label="Buscar contactos" placeholder="Buscar" value={query} disabled={!items || busy} onChange={e=>{setQuery(e.target.value);change('list')}}/></label>
      <nav>
        {!items ? error ? <button onClick={load}>{error} Reintentar</button> : 'Cargando…' :
          !visible.length ? <p>{items.length ? 'Sin resultados' : 'Aún no hay contactos'}</p> :
          visible.map(c=><button key={c.id} disabled={busy} aria-pressed={current===c && mode!=='new'} onClick={()=>{setSelected(c.id);change('detail')}}>
            <Avatar contact={c}/><span>{c.name}<small>{c.phone || c.email}</small></span>
          </button>)}
      </nav>
      {add}
    </aside>
    <section>
      {mode==='new' ? <form onSubmit={save}>
        <h2>Nuevo contacto</h2>
        <p>Añade un teléfono, un correo o ambos.</p>
        <label>Nombre<input autoFocus required name="name" autoComplete="name" maxLength="100" placeholder="Nombre y apellido"/></label>
        <label>Teléfono<input name="phone" type="tel" maxLength="32" placeholder="+34 600 000 000"/></label>
        <label>Correo electrónico<input name="email" type="email" maxLength="254" placeholder="nombre@ejemplo.com"/></label>
        <footer><button type="button" disabled={busy} onClick={()=>change('list')}>Cancelar</button><button className="primary" disabled={busy}>Guardar</button></footer>
      </form> : current ? <>
        <button className="return" disabled={busy} onClick={()=>change('list')}><Icon name="back"/>Contactos</button>
        <Avatar contact={current}/><h2>{current.name}</h2>
        <article>
          {current.phone && <a href={'tel:'+current.phone}><small>Teléfono</small>{current.phone}</a>}
          {current.email && <a href={'mailto:'+current.email}><small>Correo electrónico</small>{current.email}</a>}
        </article>
        {mode==='delete' ? <div><strong>¿Eliminar este contacto?</strong>
          <footer><button disabled={busy} onClick={()=>change('detail')}>Cancelar</button><button disabled={busy} className="danger" onClick={remove}>Eliminar</button></footer></div> :
          <button className="danger" onClick={()=>change('delete')}><Icon name="trash"/>Eliminar contacto</button>}
      </> : items && <div className="empty">
        <div className="book"><Icon name={items.length?'search':'user'}/></div>
        <h2>{items.length?'Sin resultados':'Tu agenda'}</h2>
        <p>{items.length?'Prueba con otro nombre, teléfono o correo.':'Guarda tu primer contacto para empezar.'}</p>
        {items.length ? <button onClick={()=>setQuery('')}>Borrar búsqueda</button> : add}
      </div>}
      {items && error && <p role="alert">{error}</p>}
    </section>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>)
