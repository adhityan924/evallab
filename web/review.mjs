export function evaluate(data,policy=data.gate){
  const cases=data.cases, checks=cases.filter(c=>c.split==='check')
  if(!Number.isFinite(policy.min_check_pct)||!Number.isFinite(policy.max_p95_ms))throw Error('Invalid policy')
  if(cases.length!==21||checks.length!==12||cases.some((c,i)=>{
    const dev=i<9
    return c.split!==(dev?'dev':'check')||c.id!==(dev?'D':'C')+String(dev?i+1:i-8).padStart(2,'0')||
      typeof c.critical!=='boolean'||!c.question||['baseline','candidate'].some(k=>{
        const r=c[k]
        const valid=r?.abstained?c.target===null:!!c.target&&!!r?.answer&&r.answer.includes(c.target)&&r.hit.excerpt.includes(r.answer)
        return typeof r?.abstained!=='boolean'||valid!==r.passed||typeof r?.passed!=='boolean'||!Number.isFinite(r.ms)||r.ms<0||
          !r.hit?.excerpt||!Number.isFinite(r.hit.vector)||!r.answer
      })
  }))throw Error('Incomplete comparison')
  const passed=checks.filter(c=>c.candidate.passed).length
  const critical=cases.filter(c=>c.critical&&!c.candidate.passed).length
  const regressions=cases.filter(c=>c.baseline.passed&&!c.candidate.passed).length
  const fixed=cases.filter(c=>!c.baseline.passed&&c.candidate.passed).length
  const p95=cases.map(c=>c.candidate.ms).sort((a,b)=>a-b)[Math.ceil(.95*cases.length)-1]
  const pct=100*passed/checks.length
  const rules=[
    ['Additional checks',pct>=policy.min_check_pct,pct.toFixed(1)+'% / '+policy.min_check_pct+'% min'],
    ['Critical misses',!critical,critical+' / 0 allowed'],
    ['Regressions',!regressions,regressions+' / 0 allowed'],
    ['Latency · p95',p95<=policy.max_p95_ms,Math.round(p95)+' / '+policy.max_p95_ms+' ms']
  ]
  return {rules,fixed,regressions,passed:rules.every(r=>r[1]),p95,checks:passed}
}

export function filterCases(cases,filter,term,notes){
  return cases.filter(c=>({
    all:true,miss:!c.candidate.passed,change:c.candidate.passed!==c.baseline.passed,
    critical:c.critical,check:c.split==='check',flag:notes[c.id]==='flag'
  })[filter]&&(c.id+' '+c.question).toLowerCase().includes(term.trim().toLowerCase()))
}
