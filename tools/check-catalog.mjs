import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateCatalog } from '../src/core/model.ts'
const input = process.argv[2] ? resolve(process.argv[2]) : new URL('../src/data/catalog.json', import.meta.url)
const catalog = validateCatalog(JSON.parse(await readFile(input, 'utf8')))
const pub = fileURLToPath(new URL('../public/',import.meta.url))
for (const {id,url} of [...catalog.materials,...catalog.videos]) {
  if (!url.startsWith('./files/')) continue
  const info = await stat(resolve(pub,url)).catch(()=>undefined)
  if (!info?.isFile() || !info.size) throw new Error(id+' 缺少对应文件或文件为空 · public/'+url.slice(2))
}
console.log('目录通过校验。课程 %d，资料 %d，试题 %d，网课 %d', ...['courses','materials','questions','videos'].map(key=>catalog[key].length))
