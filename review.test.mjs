import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,filterCases} from './web/review.mjs'
const run=JSON.parse(readFileSync('web/study.json'))
test('gate agrees with the independent judge',()=>{
  const result=evaluate(run)
  assert.equal(result.passed,run.gate.passed)
  assert.equal(result.checks,run.summary.candidate.check_passed)
  assert.equal(result.p95,run.summary.candidate.p95_ms)
  assert.equal(result.fixed-result.regressions,run.summary.candidate.passed-run.summary.baseline.passed)
})
test('preview keeps the recorded decision and applies latency independently',()=>{
  const before=JSON.stringify(run)
  const p={min_check_pct:0,max_p95_ms:0}
  assert.equal(evaluate(run,p).passed,false)
  assert.equal(JSON.stringify(run),before)
})
test('incomplete case evidence is rejected',()=>{
  assert.throws(()=>evaluate({...run,cases:run.cases.slice(1)}))
})
test('filter search and reviewer flags intersect',()=>{
  assert.deepEqual(filterCases(run.cases,'flag','C07',{C07:'flag'}).map(c=>c.id),['C07'])
  assert.equal(filterCases(run.cases,'check','D01',{}).length,0)
  assert.equal(filterCases(run.cases,'critical','',{}).length,7)
})
test('a changed grade with unchanged source evidence fails closed',()=>{
  const copy=structuredClone(run)
  copy.cases[0].candidate.passed=!copy.cases[0].candidate.passed
  assert.throws(()=>evaluate(copy))
})
test('reverting one fix to its measured baseline would hold the release at 95%',()=>{
  const copy=structuredClone(run)
  const example=copy.cases.find(c=>c.id==='C07')
  assert.equal(example.candidate.mode,'Verified sentence')
  assert.equal(evaluate(run).passed,true)
  example.candidate=example.baseline
  assert.equal(evaluate(copy).passed,false)
  assert.equal(evaluate(copy,{min_check_pct:90,max_p95_ms:run.gate.max_p95_ms}).passed,true)
  assert.equal(run.gate.min_check_pct,95)
})
