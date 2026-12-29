import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'

function sandbox(t) {
  const temp=mkdtempSync(join(tmpdir(),'xkh-handoff-'))
  t.after(()=>{ if (dirname(temp)===tmpdir()) rmSync(temp,{recursive:true,force:true,maxRetries:3}) })
  const root=join(temp,'project')
  mkdirSync(root)
  const env={...process.env}
  for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k]
  env.GIT_CONFIG_NOSYSTEM='1'
  env.GIT_CONFIG_GLOBAL=join(temp,'empty-config')
  function run(cwd,exe,args,ok=true) {
    const r=spawnSync(exe,args,{cwd,env,encoding:'utf8'})
    const output=(r.stdout||'')+(r.stderr||'')
    assert.equal(r.status,ok?0:1,exe+' '+args.join(' ')+'\n'+(r.error||output))
    return output.trim()
  }
  const git=(...args)=>run(root,'git',args)
  const task=(...args)=>run(root,process.execPath,['tools/handoff.mjs',...args])
  git('init','-q','-b','dev/phase-01')
  git('config','user.name','Test')
  git('config','user.email','test@example.invalid')
  mkdirSync(join(root,'tools'))
  copyFileSync(new URL('../tools/handoff.mjs',import.meta.url),join(root,'tools/handoff.mjs'))
  git('add','tools')
  git('commit','-qm','initial')
  return {root,git,task,run,temp}
}

test('交接跟随暂存区，遗漏、占位、旧记录改名和绕过钩子的提交都能识别',t=>{
  const {root,git,task,run}=sandbox(t)
  const fail=(...args)=>run(root,'git',args,false)
  const base=git('rev-parse','HEAD')
  task('install')
  task('install')
  writeFileSync(join(root,'README.md'),'docs only\n')
  git('add','README.md')
  assert.match(fail('commit','-m','missing'),/缺少本次新增/)
  const file=task('new','FE-01A')
  git('add',file)
  const saved=readFileSync(join(root,file),'utf8').replaceAll('待填','测试记录').replace('验证：测试记录','验证：未通过，已记录原因')
  writeFileSync(join(root,file),saved)
  assert.match(fail('commit','-m','placeholder'),/交接未完成/)
  git('add',file)
  task('check')
  git('commit','-qm','valid')
  task('range',base,git('rev-parse','HEAD'))
  git('mv',file,file.replace(/\d{17}/,'20261229000000000'))
  assert.match(fail('commit','-m','rename'),/缺少本次新增/)
  // Simulate a client without the local hook, inside this temporary test repository only.
  git('commit','--no-verify','-qm','missing doc')
  assert.match(run(root,process.execPath,['tools/handoff.mjs','range',base,git('rev-parse','HEAD')],false),/缺少本次新增/)
})

test('同一克隆的旧工作树没有工具文件时仍能拦截，状态可见',t=>{
  const {temp,root,run,git,task}=sandbox(t)
  task('install')
  const other=join(temp,'second worktree')
  git('worktree','add','-qb','old',other)
  run(other,'git',['rm','tools/handoff.mjs'])
  assert.match(run(other,'git',['commit','-m','without helper'],false),/缺少本次新增/)
  assert.match(task('status'),/second worktree[\s\S]*D\s+tools\/handoff.mjs/)
  assert.equal(git('status','--porcelain'),'')
  assert.ok(root)
})

test('安装保留已有钩子和自定义路径',t=>{
  const {root,run,git}=sandbox(t)
  const pre=join(root,'.git','hooks','pre-commit')
  mkdirSync(dirname(pre),{recursive:true})
  writeFileSync(pre,'original')
  const install=()=>run(root,process.execPath,['tools/handoff.mjs','install'],false)
  assert.match(install(),/未覆盖/)
  assert.equal(readFileSync(pre,'utf8'),'original')
  git('config','core.hooksPath','custom')
  assert.match(install(),/core.hooksPath/)
})
