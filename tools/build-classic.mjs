// Restore the original app using the already published edition's immutable PDF URLs.
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {build} from 'vite'
import {studentCatalog,validateCatalog} from '../src/core/model.ts'

const [source,manifest]=process.argv.slice(2)
if(!source||!manifest) throw Error('Expected archive root and release manifest')
const raw=await readFile(resolve(source,'src/data/campus.local.json'))
const release=JSON.parse(await readFile(manifest,'utf8'))
if(release.scope!=='free-exams'||createHash('sha256').update(raw).digest('hex')!==release.catalog) throw Error('Archive mismatch')
const base=JSON.parse(await readFile('src/data/catalog.json','utf8'))
const all=studentCatalog(base,JSON.parse(raw))
const papers=all.materials.filter(m=>m.category==='真题'&&Object.hasOwn(release.files,m.id)).map(m=>{
  const hash=release.files[m.id]
  if(!/^[0-9a-f]{64}$/.test(hash)) throw Error('Invalid object hash')
  return {...m,url:'./files/papers/'+hash.slice(0,32)+'.pdf'}
})
const ids=new Set(papers.map(m=>m.id))
const questions=all.questions.filter(q=>q.source==='真题'&&ids.has(q.materialId)&&release.questions.includes(q.id))
if(!papers.length||papers.length!==Object.keys(release.files).length||questions.length!==release.questions.length) throw Error('Release set mismatch')
const materials=[...papers,...base.materials]
const courses=all.courses.filter(c=>materials.some(m=>m.courseId===c.id)||base.courses.some(b=>b.id===c.id))
const data=validateCatalog({...base,courses,materials,questions:[...questions,...base.questions]})
await build({
  mode:'classic',publicDir:false,build:{outDir:'.work/classic'},
  plugins:[{name:'classic-catalog',enforce:'pre',
    load(id){
      const path=id.replaceAll('\\','/')
      if(path.endsWith('/src/data/catalog.json'))return JSON.stringify(data)
      if(path.endsWith('/src/data/campus.local.json'))return '{"schemaVersion":1,"materials":[],"questions":[]}'
    }
  }]
})
console.log({courses:courses.length,papers:papers.length,materials:materials.length,questions:data.questions.length,videos:data.videos.length})
