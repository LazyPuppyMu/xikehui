// This script is also installed in the shared Git directory. Keep it dependency-free.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(import.meta.url)
const folder = 'docs/team/handoffs'
const fields = ['任务', '执行人', '基线', '改动', '影响', '验证', '未完成', '下一步', '接手人']
const git = (...args) => execFileSync('git', ['-c','core.quotePath=false', ...args], {
  encoding: 'utf8', stdio: ['ignore','pipe','pipe'], maxBuffer: 16*1024*1024,
}).trimEnd()
function maybe(...args) {
  try { return git(...args) } catch { return '' }
}
const hook = ['#!/bin/sh','# xikehui-handoff-v1',
  'exec node "$(git rev-parse --git-path hooks/xkh-handoff.mjs)" check',''].join('\n')

function install() {
  if (maybe('config','--get','core.hooksPath')) throw Error('已有 core.hooksPath，保留现状。请在已有钩子中串接交接检查。')
  const hooks = git('rev-parse','--path-format=absolute','--git-path','hooks')
  const pre = join(hooks,'pre-commit')
  const script = join(hooks,'xkh-handoff.mjs')
  mkdirSync(hooks,{recursive:true})
  const current = existsSync(pre) && readFileSync(pre,'utf8').replaceAll('\r','') === hook
  if ((!current && (existsSync(pre) || existsSync(script))) ||
      [pre,script].some(p => lstatSync(p,{throwIfNoEntry:false})?.isSymbolicLink())) {
    throw Error('检测到已有钩子、脚本或符号链接，未覆盖。请人工合并已有钩子。')
  }
  writeFileSync(script, readFileSync(source))
  writeFileSync(pre, hook, {mode:0o755})
  chmodSync(pre,0o755)
  console.log('已启用本仓库共享提交检查，其他克隆需单独安装。')
}

function draft(task) {
  if (!/^[A-Z][A-Z0-9]*-\d+[A-Z]?$/.test(task || '')) throw Error('请提供任务编号，例如 FE-01A')
  const date=new Date().toISOString()
  const stamp=date.replace(/[-:.TZ]/g,'')
  const file=folder+'/'+stamp+'-'+task+'.md'
  mkdirSync(folder,{recursive:true})
  const values=[task,'待填',git('rev-parse','--short','HEAD')]
  const rows=fields.map((field,i)=>'- '+field+'：'+(values[i]||'待填'))
  writeFileSync(file,['# '+task+' · '+date,'',...rows,''].join('\n'),{flag:'wx'})
  console.log(file)
}

function validate(file, body) {
  const rows=body.split(/\r?\n/)
  const errors=[]
  for (const field of fields) {
    const prefix='- '+field+'：'
    const values=rows.filter(l=>l.startsWith(prefix)).map(l=>l.slice(prefix.length).trim())
    const v=values[0]||''
    if (values.length!==1 || !v || /待填|^待补充$|^TODO\b|^TBD\b|^[.。…—\s-]+$/i.test(v)
      || (field==='任务' && !file.endsWith('-'+v+'.md'))
      || (field==='基线' && !/^[a-f0-9]{7,40}$/i.test(v))) errors.push(field)
  }
  if (errors.length) throw Error(file+' 交接未完成或格式错误：'+errors.join('、'))
}

function check(commit) {
  const args=commit ? [commit+'^',commit] : ['--cached']
  const paths=git('diff','--no-renames','--name-only','-z',...args).split('\0').filter(Boolean)
  if (!paths.length) return
  const added=git('diff','--find-renames=100%','--name-only','--diff-filter=A','-z',...args,'--',folder)
    .split('\0').filter(file=>/^docs\/team\/handoffs\/\d{17}-[A-Z][A-Z0-9]*-\d+[A-Z]?\.md$/.test(file))
  if (!added.length) throw Error('缺少本次新增的开发交接。生成草稿：node tools/handoff.mjs new FE-01A，填完后将该文件一并 git add。旧分支可用 node "$(git rev-parse --git-path hooks/xkh-handoff.mjs)" new FE-01A。')
  for (const file of added) {
    const blob=(commit||'')+':'+file
    const mode = commit ? git('ls-tree',commit,'--',file) : git('ls-files','--stage','--',file)
    if (!mode.startsWith('100644 ') && !mode.startsWith('100755 ')) throw Error('交接必须是普通文件')
    validate(file,git('show',blob))
  }
}

function range(base,head) {
  if (![base,head].every(s=>/^[a-f0-9]{40}$/i.test(s||''))) throw Error('请指定两个完整提交 SHA')
  // Frozen pre-adoption history. A new commit on an old branch still needs a note.
  const before=[
    '1a86720effddf0c85efb32ac04d2ff4d3e693c38', // DEV-01
    '5044a2094305a366891361f7c5fbb66f314cc10f', // AG-03
    'b1ac15652ab989a87b2e758ae1cab3b023150260', // DSH-03
    '36801b5b5882f7f4a8267005c58fecc4dc37e74e', // DSH-04
    '77cba62ad28a0202e56de8e8cae4c34aa9e9a4d4', // DSH-04 local snapshot
    'b951dc98b47eeb431a8ce5798669b0efb737e0d7', // PR 15: same tree and parent as 77cba62
  ].filter(sha=>maybe('cat-file','-t',sha)==='commit')
  const commits=git('rev-list','--no-merges',base+'..'+head,...before.map(sha=>'^'+sha)).split('\n').filter(Boolean)
  let checked=0
  const failed=[]
  for(const sha of commits) {
    try { check(sha);checked++ } catch(e) { failed.push(sha.slice(0,9)+' '+e.message) }
  }
  if (failed.length) throw Error(failed.join('\n'))
  console.log('交接检查通过，检查 '+checked+' 个普通提交，旧规则前的提交与合并提交不计。')
}

function status() {
  const baseline=['upstream/dev/phase-01','origin/dev/phase-01','dev/phase-01'].find(b=>maybe('rev-parse','--verify',b+'^{commit}'))
  if (!baseline) throw Error('未找到 dev/phase-01，请确认远程仓库并先 fetch。')
  console.log('本地 Git 引用快照。联调基线 '+baseline+' '+git('rev-parse','--short',baseline))
  console.log('主线 '+(maybe('rev-parse','--short',baseline.replace('dev/phase-01','main'))||'未知'))
  const seen=new Set()
  function report(ref,label) {
    const sha=maybe('rev-parse','--verify',ref+'^{commit}')
    if (!sha||seen.has(sha)) return
    seen.add(sha)
    const [behind,ahead]=git('rev-list','--left-right','--count',baseline+'...'+sha).split(/\s+/)
    console.log(label+' '+sha.slice(0,9)+'  落后 '+behind+' / 独有 '+ahead+'  '+git('log','-1','--format=%s',sha).slice(0,100))
    if (ahead!=='0' || ref===baseline) {
      const span=ahead==='0'?sha:baseline+'..'+sha
      const entries=maybe('log','-4','--format=','--name-only',span,'--',folder,'docs/team/results','docs/team/CHANGES.md')
      for (const path of [...new Set(entries.split('\n').filter(Boolean))].slice(0,5)) console.log('  '+path)
    }
  }
  report(baseline,'联调记录')
  for (const block of git('worktree','list','--porcelain').split(/\r?\n\r?\n/)) {
    const dir=block.match(/^worktree (.+)$/m)?.[1]
    const sha=block.match(/^HEAD (\w+)/m)?.[1]
    if(!dir||!sha) continue
    const branch=block.match(/^branch refs\/heads\/(.+)$/m)?.[1]||'detached'
    const upstream=maybe('for-each-ref','--format=%(upstream:short) %(upstream:track)','refs/heads/'+branch)
    console.log('\n工作树 '+dir+' ['+branch+' '+sha.slice(0,9)+'] '+upstream)
    report(sha,branch)
    try {
      const state=git('-C',dir,'status','--porcelain','--untracked-files=normal')
      console.log(state ? '  未提交（只列前 12 行）\n'+state.split('\n').slice(0,12).join('\n') : '  工作区干净')
    } catch {console.log('  该工作树不可读，状态未知')}
  }
  console.log('\n其他远程分支（含未纳入基线的 PR）')
  for(const ref of git('for-each-ref','--format=%(refname)','refs/remotes','refs/handoff/pr','refs/heads').split('\n').filter(Boolean)) {
    if(ref.startsWith('refs/handoff/pr/') && maybe('rev-list','-1',baseline+'..'+ref))
      console.log('  PR #'+ref.split('/').at(-1)+' → '+git('rev-parse','--short',ref))
    if(!seen.has(maybe('rev-parse',ref)) && maybe('rev-list','-1',baseline+'..'+ref))report(ref,ref)
  }
  console.log('请另查 GitHub 的实时 Issue / PR 状态。历史 PR 引用不代表仍待审，分支领先不代表已发布。')
}

try {
  process.chdir(git('rev-parse','--show-toplevel'))
  const [op,...args]=process.argv.slice(2)
  switch(op){
    case 'status':status();break
    case 'install':install();break
    case 'new':draft(args[0]);break
    case 'check':check();console.log('交接检查通过');break
    case 'range':range(...args);break
    default:throw Error('用法：node tools/handoff.mjs status | install | new 编号 | check | range 基线SHA 目标SHA')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode=1
}
