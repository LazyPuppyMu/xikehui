import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readAuthConfig } from '../src/core/authContract.ts'

const examples = JSON.parse(readFileSync(new URL('./fixtures/auth-config-v1.json', import.meta.url)))
const {account, noMail, paused, legacy} = examples
const read = data => readAuthConfig(Response.json(data))

test('v1：保留两项旧字段，识别正常配置与邮件暂停', async () => {
  for (const sample of [account, noMail]) {
    const result = await readAuthConfig(new Response(JSON.stringify(sample), {
      headers: {'content-type':'application/json; charset=utf-8'}
    }))
    assert.deepEqual(result, {status:'available', config:sample})
    assert.equal(result.config.capabilities.campusPdf, false)
  }
})

test('旧配置、缺字段、不支持的版本或错误类型均不能开启表单', async () => {
  const invalid = { status:'unavailable', reason:'invalid_response' }
  for (const data of [null, [], {}, legacy, {...account,version:2}, {...account,ok:false},
    {...account,authEnabled:'true'}, {...account,capabilities:null}, {...account,emailReady:'true'}]) {
    assert.deepEqual(await read(data), invalid)
  }
  for (const key of Object.keys(account.capabilities)) {
    for (const value of [undefined,'false',1,null]) {
      assert.deepEqual(await read({...account,capabilities:{...account.capabilities,[key]:value}}),invalid)
    }
  }
})

test('拒绝 HTML 回退页、错误媒体类型、无效 JSON 与非 200 响应',async()=>{
  for (const response of [new Response('<html>'), new Response('{',{headers:{'content-type':'application/json'}}),
    new Response(JSON.stringify(account),{headers:{'content-type':'application/jsonp'}})]) {
    assert.deepEqual(await readAuthConfig(response), {status:'unavailable',reason:'invalid_response'})
  }
  for (const status of [201,401,404,500]) {
    assert.deepEqual(await readAuthConfig(Response.json(account,{status})), {status:'unavailable',reason:'http_error'})
  }
})

test('总开关关闭时不因子开关开启而放行；暂停新登录不等于退出已有会话', async()=>{
  for (const sample of [paused,{...account,authEnabled:false}]) {
    assert.deepEqual(await read(sample),{status:'unavailable',reason:'disabled_by_server'})
  }
  const result=await read({...account,capabilities:{...account.capabilities,login:false}})
  assert.equal(result.status,'available')
  assert.equal(result.config.capabilities.login,false)
  assert.equal(result.config.capabilities.sync,true)
})

test('缺邮件、站点验证或发码依赖时只关闭相关能力',async()=>{
  for (const override of [{emailReady:false},{turnstileSiteKey:' '},
    {capabilities:{...account.capabilities,sendCode:false}}]) {
    const result=await read({...account,...override})
    assert.equal(result.status,'available')
    assert.deepEqual(result.config.capabilities,noMail.capabilities)
  }
})

test('未知字段忽略，不能透传为权限；关闭单个用途不影响另一用途', async()=>{
  const cap={...account.capabilities,register:false}
  const result=await read({...account,unknown:1,capabilities:{...cap,admin:true}})
  assert.deepEqual(result.config,{...account,capabilities:cap})
})
