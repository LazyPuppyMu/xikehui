import {useEffect, useLayoutEffect, useMemo, useState} from 'react'
import {ArrowUpRight, Download, FileText, Printer, Shuffle} from 'lucide-react'
import {Brand, href, useSite} from '../core/Site'
import {courseTerms} from '../core/search'
import type {Material, Question} from '../core/model'
import Home from '../pages/Home'
import './papers.css'

const demo = import.meta.env.VITE_PAPER_DEMO === 'yes'
const normalize = (text:string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const tokens = (input:string) => input.normalize('NFKC').toLowerCase()
  .replace(/历年|真题|试卷|原卷/g,' ').replace(/([\u4e00-\u9fff])\s+([abc](?:\d+)?)(?![a-z\d]|\s*卷)/g,'$1$2')
  .replace(/(期末|期中|半期|[ab]卷|\d{4})/g,' $1 ').trim().split(/\s+/).filter(Boolean)

function Navigation(){
  const {path,basket} = useSite()
  return <nav className="pp-nav" aria-label="主导航">
    <a href="#/" aria-label="习课会首页"><Brand className="pp-logo"/></a>
    <a href="#/library" aria-current={path==='/library'?'page':undefined}>原卷</a>
    <a href="#/practice" aria-current={path==='/practice'?'page':undefined}>挑题</a>
    <a href="#/compose" aria-current={path==='/compose'?'page':undefined}>组卷{basket.length>0?' · '+basket.length:''}</a>
  </nav>
}

function PdfLinks({file}:{file:Material}){
  const name = file.title.replace(/[\\/:*?"<>|]/g,'-')+'.pdf'
  return <>
    <a className="btn primary" href={file.url} target="_blank" rel="noopener noreferrer">查看原卷 <ArrowUpRight size={16}/></a>
    <a className="btn" href={file.url} download={name}><Download size={16}/> 下载 PDF</a>
  </>
}

function Browse({pick}:{pick:boolean}){
  const {catalog,params,go,update,basket,toggleBasket} = useSite()
  const [text,setText]=useState(params.q||'')
  useEffect(()=>setText(params.q||''),[params.q])
  const files=useMemo(()=>new Map(catalog.materials.map(f=>[f.id,f])),[catalog])
  const bank=useMemo(()=>{
    const byFile=new Map<string,Question[]>()
    for(const q of catalog.questions){
      if(!byFile.has(q.materialId)) byFile.set(q.materialId,[])
      byFile.get(q.materialId)!.push(q)
    }
    return byFile
  },[catalog])
  const courses=useMemo(()=>[...catalog.courses].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN')),[catalog])
  const names=new Map(courses.map(c=>[c.id,c.name]))
  const years=[...new Set(catalog.materials.map(f=>f.year))].sort((a,b)=>b-a)
  const needle=tokens(params.q||'')
  const matches=(m:Material,extra='')=>{
    if(params.course && params.course!==m.courseId) return false
    if(params.year && params.year!==String(m.year)) return false
    if(params.material && m.id!==params.material) return false
    const hay=normalize([courseTerms(names.get(m.courseId)),m.title,m.year,extra].join(' · '))
    return needle.every(t=>hay.includes(t))
  }
  const results=catalog.materials.filter(m=>matches(m)).sort((a,b)=>b.year-a.year)
  const questions=catalog.questions.filter(q=>{
    const m=files.get(q.materialId)
    return m && matches(m,[q.kind,q.stem,...q.topics].join(' '))
  })
  const count=pick? questions.length:results.length
  const clear=()=>{setText('');go(pick?'/practice':'/library')}
  return <>
    <form className="pp-filter panel" onSubmit={e=>{e.preventDefault();update({q:text.trim(),material:undefined})}}>
      <input aria-label="搜索内容" type="search" value={text} maxLength={240} placeholder={pick?'课程、考点、题型':'课程简称、年份、卷别'} onChange={e=>setText(e.target.value)}/>
      <button className="btn primary">搜索</button>
      <select aria-label="课程" value={params.course||''} onChange={e=>update({course:e.target.value,material:undefined})}>
        <option value="">全部课程</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select aria-label="年份" value={params.year||''} onChange={e=>update({year:e.target.value,material:undefined})}>
        <option value="">全部年份</option>{years.map(y=><option key={y} value={y}>{y} 学年</option>)}
      </select>
    </form>
    <div className="pp-line">
      <strong aria-live="polite">{pick?count+' 道可选题':count+' 份原卷'}</strong>
      <button type="button" className="btn" onClick={clear}>清空筛选</button>
      {pick && <a className="btn primary" href="#/compose">去组卷 · {basket.length}</a>}
    </div>
    {params.material && <p>{files.get(params.material)?.title}</p>}
    {!count && <div className="panel pp-box"><h2>{pick?'没有匹配的摘题':'没有找到匹配的原卷'}</h2>
      <p>{pick?'部分原卷尚未拆题，可以直接查看整份 PDF。':'试试课程简称，或清空年份与卷别。尚未收录的试卷暂时无法提供。'}</p>
      {pick && <a className="btn primary" href={href('/library',{course:params.course,year:params.year,q:params.q})}>去看原卷</a>}
    </div>}
    {pick ? <div className="pp-list">{questions.map(q=>{
      const m=files.get(q.materialId)!
      const selected=basket.includes(q.id)
      return <article key={q.id} className="panel pp-box">
        <small>{names.get(q.courseId)} · {q.kind} · {m.year} 学年</small>
        <h3>{q.stem}</h3>
        <div className="pp-line"><a className="pp-link" href={m.url+'#page='+q.page} target="_blank" rel="noopener noreferrer">原卷第 {q.page} 页 ↗</a>
        <button type="button" className={selected?'btn':'btn primary'} aria-pressed={selected} onClick={()=>toggleBasket(q.id)}>{selected?'移出试卷':'加入组卷'}</button></div>
      </article>
    })}</div> : <div className="pp-grid">{results.map(m=>{
      const n=bank.get(m.id)?.length||0
      return <article className="panel pp-box" key={m.id}>
        <small><FileText size={16}/> {m.year} 学年 · {m.pages} 页{m.hasAnswer?' · 含答案页':''}</small>
        <h3>{m.title}</h3>
        {n>0 && <a className="pp-link" href={href('/practice',{material:m.id})}>挑选本卷 {n} 道题 →</a>}
        <div className="pp-actions"><PdfLinks file={m}/></div>
      </article>
    })}</div>}
    {pick && count>0 && <div className="pp-bottom"><a className="btn primary" href="#/compose">查看选题并组卷 · {basket.length}</a></div>}
  </>
}

function shuffle(pool:Question[],count:number){
  const copy=[...pool]
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy.slice(0,count)
}

type Attempt={ids:string[],answers:Record<string,string>,submitted:boolean}
const draftKey='xkh.paper.attempt.v1'
function Compose(){
  const {basket,catalog,toggleBasket,clearBasket} = useSite()
  const map=new Map(catalog.questions.map(q=>[q.id,q]))
  const selected=basket.map(id=>map.get(id)).filter((q):q is Question=>!!q)
  const courses=catalog.courses.filter(c=>catalog.questions.some(q=>q.courseId===c.id))
  const [course,setCourse]=useState(courses[0]?.id||'')
  const pool=catalog.questions.filter(q=>q.courseId===course)
  const [size,setSize]=useState(Math.min(5,pool.length))
  const [attempt,setAttempt]=useState<Attempt|null>(()=>{
    try{
      const x:Attempt=JSON.parse(sessionStorage.getItem(draftKey)||'null')
      if(x && Array.isArray(x.ids) && x.ids.length && x.ids.every(id=>map.has(id)&&typeof (x.answers[id]??'')==='string'))return x
    }catch{ /* Storage may be disabled in embedded browsers. */ }
    return null
  })
  const [volatile,setVolatile]=useState(false)
  useEffect(()=>{
    try{if(attempt)sessionStorage.setItem(draftKey,JSON.stringify(attempt));else sessionStorage.removeItem(draftKey)}
    catch{setVolatile(true)}
  },[attempt])
  const begin=(list:Question[])=>{
    if(!list.length)return
    setAttempt({ids:list.map(q=>q.id),answers:{},submitted:false})
    window.scrollTo(0,0)
  }
  if(!attempt)return <>
    <section className="panel pp-box">
      <h2><Shuffle size={20}/> 按课程随机组卷</h2>
      <div className="pp-actions">
        <select aria-label="组卷课程" value={course} onChange={e=>{
          setCourse(e.target.value)
          setSize(Math.min(5,catalog.questions.filter(q=>q.courseId===e.target.value).length))
        }}>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="题量" value={size} onChange={e=>setSize(Number(e.target.value))}>{pool.map((q,i)=><option key={q.id} value={i+1}>{i+1} 题</option>)}</select>
        <button className="btn primary" disabled={!pool.length} onClick={()=>begin(shuffle(pool,size))}>生成试卷</button>
      </div>
      <p>本课有 {pool.length} 道摘题，单次不重复。暂未拆题的课程可在原卷页查看。</p>
    </section>
    <section className="panel pp-box">
      <h2>手动组卷 · 已选 {selected.length} 题</h2>
      <div className="pp-actions">
        <a className="btn" href="#/practice">去挑题</a>
        {!!selected.length && <><button className="btn primary" onClick={()=>begin(selected)}>用已选题组卷</button>
        <button className="btn" onClick={()=>{if(confirm('清空已选题目？'))clearBasket()}}>清空已选</button></>}
      </div>
      {selected.map((q,i)=><div key={q.id} className="pp-row"><span>{i+1}. {q.stem}</span>
        <button className="btn" onClick={()=>toggleBasket(q.id)}>移除</button></div>)}
    </section>
  </>
  const done=attempt.ids.filter(id=>attempt.answers[id]?.trim()).length
  const setAnswer=(id:string,value:string)=>setAttempt(prev=>prev?{...prev,answers:{...prev.answers,[id]:value}}:null)
  return <div className="pp-sheet">
    <h2>习课会 · {demo?'示例':'真题'}练习卷</h2>
    <div className="pp-line pp-controls">
      <span>{attempt.submitted?'已交卷':'已答'} · {done} / {attempt.ids.length}</span>
      <button className="btn" onClick={()=>window.print()}><Printer size={16}/> 打印空白卷</button>
      <button className="btn" onClick={()=>{if(confirm('结束本卷并清除本次作答？选题篮会保留。'))setAttempt(null)}}>重新组卷</button>
    </div>
    <p className="pp-controls">{attempt.submitted?'请对照参考答案与原卷自行核对，主观题不自动判分。':volatile?'当前浏览器无法暂存，刷新会丢失作答。':'作答仅在当前标签页暂存，交卷后查看参考答案。'}</p>
    {attempt.ids.map((id,i)=>{
      const q=map.get(id)!
      const m=catalog.materials.find(f=>f.id===q.materialId)!
      const answer=attempt.answers[id]||''
      return <section key={id} className="panel pp-box">
        <small>{catalog.courses.find(c=>c.id===q.courseId)?.name} · {q.kind}</small>
        <h3>{i+1}. {q.stem}</h3>
        {q.choices.length?q.choices.map((choice,j)=>{
          const key=String.fromCharCode(65+j)
          return <label className="pp-choice" key={key}><input type="radio" name={id} value={key} checked={answer===key} disabled={attempt.submitted} onChange={()=>setAnswer(id,key)}/>{key}. {choice}</label>
        }):<><textarea aria-label={'第'+(i+1)+'题作答'} value={answer} readOnly={attempt.submitted} placeholder="在此填写答案，或在纸上演算" onChange={e=>setAnswer(id,e.target.value)}/><div className="pp-space"/></>}
        {attempt.submitted && <div className="pp-result"><strong>{!answer.trim()?'未作答 · ':''}参考答案　{q.answer}</strong><p>{q.explanation}</p>
        <a className="pp-link" href={m.url+'#page='+q.page} target="_blank" rel="noopener noreferrer">核对原卷第 {q.page} 页 ↗</a></div>}
      </section>
    })}
    <div className="pp-bottom pp-controls">{attempt.submitted?
      <button className="btn primary" onClick={()=>begin(attempt.ids.map(id=>map.get(id)!))}>再做一遍</button>:
      <button className="btn primary" onClick={()=>{
        if(done!==attempt.ids.length&&!confirm('还有未答题目，确认交卷？'))return
        setAttempt({...attempt,submitted:true});window.scrollTo(0,0)
      }}>交卷查看答案</button>}</div>
  </div>
}

export default function Papers(){
  const {path,catalog}=useSite()
  const home=path==='/'
  const title=path==='/compose'?'基础组卷':path==='/practice'?'挑选题目':'历年原卷'
  useLayoutEffect(()=>{window.scrollTo(0,0)},[path])
  return <main id="content" className={home?'home-page':'pp-page'}>
    {home?<Home paperNav={<Navigation/>}/>:<>
      <header className="xkh-mast">
        <div className="xkh-mast-art" aria-hidden="true"><Brand className="xkh-watermark"/></div>
        <Navigation/>
        <div className="pp-heading"><h1>{title}</h1><p>{demo?'演示数据 · 自编练习':'免费使用 · 无需登录'}　{catalog.courses.length} 门课程 · {catalog.materials.length} 份 PDF · {catalog.questions.length} 道题</p></div>
      </header>
      <div className="pp-content">
        {path==='/compose'?<Compose/>:<Browse key={path} pick={path==='/practice'}/>}
      </div>
    </>}
  </main>
}
