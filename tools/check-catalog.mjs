import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readCatalog } from './read-catalog.mjs'
const catalog = await readCatalog(process.argv[2] ? resolve(process.argv[2]) : undefined)
const pub = fileURLToPath(new URL('../public/',import.meta.url))
for (const {id,url} of [...catalog.materials,...catalog.videos]) {
  if (!url.startsWith('./files/')) continue
  const info = await stat(resolve(pub,url)).catch(()=>undefined)
  if (!info?.isFile() || !info.size) throw new Error(id+' 缺少对应文件或文件为空 · public/'+url.slice(2))
}
console.log('目录通过校验。课程 %d，资料 %d，试题 %d，网课 %d', ...['courses','materials','questions','videos'].map(key=>catalog[key].length))
