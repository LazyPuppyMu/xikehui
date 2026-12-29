import {useState,useEffect} from 'react'
import {Printer,Shuffle} from 'lucide-react'
import {useSite} from '../core/Site'
import type {Question} from '../core/model'
import './quickPaper.css'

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
export default function QuickPaper(){
  const {basket,catalog,toggleBasket,clearBasket,params} = useSite()
  const map=new Map(catalog.questions.map(q=>[q.id,q]))
  const selected=basket.map(id=>map.get(id)).filter((q):q is Question=>!!q)
  const courses=catalog.courses.filter(c=>catalog.questions.some(q=>q.source==='真题'&&q.courseId===c.id))
  const [course,setCourse]=useState(courses.find(c=>c.id===params.course)?.id||courses[0]?.id||'')
  const pool=catalog.questions.filter(q=>q.source==='真题'&&q.courseId===course)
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
      <h2><Shuffle size={20}/> 按课程随机抽取真题</h2>
      <div className="pp-actions">
        <select aria-label="组卷课程" value={course} onChange={e=>{
          setCourse(e.target.value)
          setSize(Math.min(5,catalog.questions.filter(q=>q.source==='真题'&&q.courseId===e.target.value).length))
        }}>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="题量" value={size} onChange={e=>setSize(Number(e.target.value))}>{pool.map((q,i)=><option key={q.id} value={i+1}>{i+1} 题</option>)}</select>
        <button className="btn primary" disabled={!pool.length} onClick={()=>begin(shuffle(pool,size))}>生成试卷</button>
      </div>
      <p>本课有 {pool.length} 道摘题，单次不重复。暂未拆题的课程可在原卷页查看。</p>
    </section>
    <section className="panel pp-box">
      <h2>手动组卷 · 已选 {selected.length} 题</h2>
      <div className="pp-actions">
        <a className="btn" href="#/practice?source=真题">去挑题</a>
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
    <h2>习课会 · 练习卷</h2>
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
