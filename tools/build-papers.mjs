// Explicit private input, never fall back to production data for a demo.
import { readFile, realpath, mkdir, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { build } from 'vite'
import { studentCatalog, validateCatalog } from '../src/core/model.ts'

const [source, permission] = process.argv.slice(2)
const demo = source === '--demo'
if (!source || (!demo && !permission)) throw Error('Supply an archive and a local release manifest, or --demo')
const json = async path => JSON.parse(await readFile(path,'utf8'))
const digest = data => createHash('sha256').update(data).digest('hex')
const raw = demo ? null : await readFile(resolve(source,'src/data/campus.local.json'))
const allow = demo ? null : await json(permission)
if (!demo && (allow.catalog !== digest(raw) || allow.scope !== 'free-exams')) throw Error('Release manifest mismatch')
const catalog = studentCatalog(await json('src/data/catalog.json'), demo ? undefined : JSON.parse(raw))
const materials = catalog.materials.filter(m=>demo ? m.category==='练习题' : m.category==='真题' && Object.hasOwn(allow.files,m.id))
if (!materials.length || (!demo && materials.length!==Object.keys(allow.files).length)) throw Error('Invalid release set')
const ids = new Set(materials.map(m=>m.id))
const courses = catalog.courses.filter(c=>materials.some(m=>m.courseId===c.id))
const questions = catalog.questions.filter(q=>ids.has(q.materialId) && (demo || (q.source==='真题' && allow.questions.includes(q.id))))
if(!questions.length || (!demo && questions.length!==allow.questions.length)) throw Error('Invalid question set')
const root = await realpath(resolve(demo ? '.' : source, demo ? 'public/files/study' : 'public/files/campus'))
const outDir = demo ? '.work/paper-demo' : '.work/papers'
const copies = new Map()
for(const m of materials){
  const path = await realpath(resolve(demo ? '.' : source,'public',m.url))
  if(!path.startsWith(root+sep) || !/\.pdf$/i.test(path)) throw Error('Unexpected path')
  const bytes = await readFile(path)
  const sha = digest(bytes)
  if (!bytes.subarray(0,1024).includes('%PDF-') || (!demo && allow.files[m.id]!==sha)) throw Error('PDF mismatch')
  m.url='./files/papers/'+sha.slice(0,32)+'.pdf'
  copies.set(m.url,{path,sha})
}
const data=validateCatalog({schemaVersion:1,materials,courses,questions,videos:[]})
await build({
  mode:'papers',publicDir:false,build:{outDir,emptyOutDir:true},
  define:{'import.meta.env.VITE_PAPER_DEMO':JSON.stringify(demo?'yes':'no')},
  plugins:[{name:'papers-only',enforce:'pre',
    load(id){
      const path=id.replaceAll('\\','/')
      if(path.endsWith('/src/data/catalog.json'))return JSON.stringify(data)
      if(path.endsWith('/src/data/campus.local.json'))return '{"schemaVersion":1,"materials":[],"questions":[]}'
    },
    transformIndexHtml(html){
      return html.replace('习课会为本校同学提供课程资料和真题检索入口，可设置组卷方案、考前速刷和个人笔记。','免费查找、查看、下载历年原卷，按课程或自选题目组卷练习。')
    }
  }]
})
await mkdir(resolve(outDir,'files/papers'),{recursive:true})
for (const [key,{path,sha}] of copies){
  const bytes=await readFile(path)
  if(digest(bytes)!==sha)throw Error('Source changed during build')
  await writeFile(resolve(outDir,key),bytes)
}
console.log({demo,courses:courses.length,materials:materials.length,pdfs:copies.size,questions:questions.length})
