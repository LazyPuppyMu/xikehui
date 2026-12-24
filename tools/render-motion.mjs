// Assemble the standalone storyboard from its local assets. No runtime fetch or import.
import { readFile, writeFile } from 'node:fs/promises'
import { lettering } from '../src/core/lettering.ts'
const file = name => new URL('../' + name, import.meta.url)
const read = name => readFile(file(name),'utf8')
const [template,brandSource,rawSpec,ofl] = await Promise.all([
  'docs/motion/board.html.in','src/core/Brand.tsx','docs/motion/motion-spec.json','licenses/MaShanZheng-OFL.txt',
].map(read))
const spec=JSON.parse(rawSpec)
for(const [key,pair] of Object.entries(spec.intro.phases)){
  const [a,b]=pair
  if (!(a>=0 && b>a && b<=spec.intro.desktop)) throw Error('invalid phase '+key)
}
for (const placeholder of ['__XKH_BRAND__','__XKH_SPEC__']) {
  if(template.split(placeholder).length!==2) throw Error('expected exactly one '+placeholder)
}
const svg=brandSource.match(/return (<svg[\s\S]*?<\/svg>)/)?.[1]
  ?.replace('className={className}', 'class="xkh-lettering" xmlns="http://www.w3.org/2000/svg"')
  .replaceAll(/d=\{lettering\[(\d+)\]\}/g, (_,i) => 'd="'+lettering[Number(i)]+'"')
  .replaceAll('strokeWidth=','stroke-width=').replaceAll('strokeLinejoin=','stroke-linejoin=')
if(!svg || /[{}]|undefined/.test(svg) || svg.split('<path').length!==6) throw Error('字标解析异常')
const html=template.replace('__XKH_BRAND__',()=>svg)
  .replace('__XKH_SPEC__',()=>JSON.stringify(spec).replaceAll('<','\\u003c'))
  .replace('</body>',()=> '<!-- Ma Shan Zheng, SIL OFL 1.1. See licenses/MaShanZheng-OFL.txt. -->\n' +
    '<template id="xkh-lettering-license">'+ofl.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>\n</body>')
if (/__XKH_(BRAND|SPEC)__|<script[^>]+src=|<link[^>]+href=/i.test(html)) throw Error('分镜包含未处理标记或外部脚本')
await writeFile(file('docs/motion/动效分镜.html'),html,'utf8')
console.log('独立分镜已装配',Buffer.byteLength(html),'bytes')
