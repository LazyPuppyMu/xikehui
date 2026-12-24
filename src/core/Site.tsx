import { useEffect, useId, useState, type ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { useSite } from './context'
import { Nav } from '../shell/Chrome'
import { Brand } from './Brand'

export { Brand, useSite }
export { href } from './routes'
export { SiteProvider } from './context'

interface PageProps { title:string; sub?:ReactNode; right?:ReactNode; children:ReactNode }
export function Page({ title, sub, right, children }:PageProps) {
  return <>
    <header className="xkh-mast">
      <div className="xkh-mast-art" aria-hidden="true"><Brand className="xkh-watermark"/></div>
      <div className="xkh-nav-slot"><Nav/></div>
      <div className="xkh-page-head">
        <div className="xkh-head-copy">
          <h1 tabIndex={-1}>{title}</h1>
          {sub && <div className="xkh-nav-sub">{sub}</div>}
        </div>
        {right && <div className="xkh-right">{right}</div>}
      </div>
    </header>
    <div className="xkh-content">{children}</div>
  </>
}

export function SearchBox({placeholder, label = '搜索'}: {placeholder:string; label?:string}) {
  const {params, update} = useSite()
  const [q, setQuery] = useState(params.q || '')
  const id = useId()
  useEffect(() => setQuery(params.q || ''), [params.q])
  return <form className="xkh-search" role="search" onSubmit={e => {
    e.preventDefault()
    setQuery(q.trim())
    update({q:q.trim() || undefined})
  }}>
    <label htmlFor={id}><Search size={18} aria-hidden="true"/><span className="sr-only">{placeholder}</span></label>
    <input type="search" id={id} maxLength={600} value={q} onChange={e=>setQuery(e.currentTarget.value)}
      placeholder={placeholder} autoComplete="off"/>
    {q && <button type="button" className="xkh-clear" aria-label="清空搜索" onClick={()=>{
      setQuery('')
      update({q:undefined})
      document.getElementById(id)?.focus()
    }}><X size={16} aria-hidden="true"/></button>}
    <button type="submit" className="xkh-submit">{label}</button>
  </form>
}

export function Empty({title, detail, children}:{title:string; detail?:string; children?:ReactNode}) {
  const id = useId()
  return <section className="xkh-empty" aria-labelledby={id}>
    <svg className="xkh-sheets" viewBox="0 0 160 104" aria-hidden="true" fill="none">
      <ellipse cx="81" cy="91" rx="61" ry="7" fill="#ddeaf9" opacity=".62"/>
      <path fill="#ebf5ff" d="M27 58c-4-22 20-44 43-45 23-1 26 12 40 16 18 4 33 8 28 32-4 20-22 25-54 25S31 82 27 58"/>
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M43 31l30-3 9 9h34l6 46H37Z" fill="#a2c9ef" stroke="#83aedc" strokeWidth="2"/>
        <g transform="rotate(-10 80 50)">
          <rect x="51" y="12" width="51" height="65" rx="5" fill="white" stroke="#6e9fce" strokeWidth="2"/>
          <path d="M60 24h17M60 33h31M60 40h26" stroke="#9cbee2" strokeWidth="3"/>
        </g>
        <g transform="rotate(12 88 50)">
          <rect x="68" y="21" width="47" height="52" rx="4" fill="#f8fdff" stroke="#82acda" strokeWidth="2"/>
          <path d="M78 32h12M78 41h26M78 48h20" stroke="#accced" strokeWidth="3"/>
        </g>
        <path d="M34 55Q33 51 39 51h80Q126 51 124 57l-6 26q-1 5-7 5H47q-5 0-6-5Z" fill="#d0e8ff" stroke="#699bc9" strokeWidth="2"/>
        <path d="M68 62h21" stroke="#fff" strokeWidth="5"/>
        <path d="M128 10v11m-5-6h10M22 44v7m-3-4h6" stroke="#76acdf" strokeWidth="2.6"/>
        <circle cx="135" cy="79" r="3.5" fill="#ecc078"/>
      </g>
    </svg>
    <h2 id={id}>{title}</h2>
    {detail && <p>{detail}</p>}
    {children && <div className="xkh-empty-actions">{children}</div>}
  </section>
}
