import { readFile } from 'node:fs/promises'
import { build } from 'vite'
import { readCatalog } from './read-catalog.mjs'

// Build only the reviewed base catalog, even on a machine with a local exam archive.
const base = await readCatalog(new URL('../src/data/catalog.json', import.meta.url))
const assets = new Set()
for (const item of [...base.materials, ...base.videos]) {
  if (!item.url.startsWith('./files/')) continue
  if (item.url.startsWith('./files/campus/')) throw new Error('基础目录不可引用校内原卷')
  assets.add(item.url.slice(2))
}

await build({
  publicDir: false,
  build: { outDir: 'dist-base' },
  plugins: [{
    name: 'base-catalog-only',
    enforce: 'pre',
    load(id) {
      if (id.endsWith('/src/data/campus.local.json')) {
        return JSON.stringify({schemaVersion: 1, materials: [], questions: []})
      }
    },
    async buildStart() {
      for (const fileName of assets) {
        const source = await readFile(new URL('../public/' + fileName, import.meta.url))
        if (!source.length) throw new Error('资源为空 · ' + fileName)
        this.emitFile({type: 'asset', fileName, source})
      }
    },
  }],
})
console.log('基础版已生成 · 资料 %d，试题 %d，网课 %d', base.materials.length, base.questions.length, base.videos.length)
