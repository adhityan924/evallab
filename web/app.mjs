import {evaluate,filterCases} from './review.mjs'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tags=pass=>pass?'ok':'fail'
const sign=pass=>pass?'✓':'×'
const notes={}
let data,policy,selected
const match=()=>filterCases(data.cases,$('filter').value,$('search').value,notes)

function gates(){
  const result=evaluate(data,policy)
  const preview=policy.min_check_pct!==data.gate.min_check_pct||policy.max_p95_ms!==data.gate.max_p95_ms
  $('gateTitle').textContent=preview?'Policy preview':'Release criteria'
  $('decision').className=tags(result.passed)
  $('decision').textContent=(preview?'Preview · ':'')+(result.passed?'Ready for review':'Release held')
  $('checks').innerHTML=result.rules.map(([name,pass,n])=>'<div class="rule"><i class="'+tags(pass)+'">'+sign(pass)+'</i>'+name+'<b>'+n+'</b></div>').join('')
  if(preview)$('checks').insertAdjacentHTML('beforeend','<p class="original">Recorded decision · '+(data.gate.passed?'Ready for review':'Release held')+'</p>')
  $('change').innerHTML='<b>'+result.fixed+' fixed &nbsp; / &nbsp; '+result.regressions+' regressions</b><span>'+result.checks+' of 12 additional checks passed</span>'
}

function matrix(){
  const grid=$('grid')
  grid.innerHTML='<small class="dev">Development · 9</small><small class="check">Additional checks · 12</small>'
  for(const [key,label] of [['baseline','Vector only'],['candidate','Hybrid']]){
    const heading=document.createElement('b')
    heading.textContent=label
    grid.append(heading)
    for(const c of data.cases){
      if(c.id==='C01')grid.append(document.createElement('span'))
      const b=document.createElement('button'),pass=c[key].passed
      b.dataset.id=c.id
      b.className=pass?'':'miss'
      b.title=label+' · '+c.id+' · '+(pass?'Pass':'Miss')+' · '+c.question
      b.setAttribute('aria-label',b.title)
      b.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1" d="'+(pass?'M3 8l3.4 3.4L13 4':'M4 4l8 8m0-8l-8 8')+'"/></svg>'
      b.onclick=()=>{
        $('filter').value='all'
        $('search').value=''
        selected=c
        queue()
        $('list').querySelector('[aria-current=true]').scrollIntoView({block:'nearest'})
        if(innerWidth<730)$('case').scrollIntoView({block:'start'})
      }
      grid.append(b)
    }
    const total=document.createElement('b')
    total.className='total'
    total.textContent=data.cases.filter(c=>c[key].passed).length+'/21'
    heading.dataset.count=total.textContent
    grid.append(total)
  }
  const peak=Math.max(1,...data.cases.flatMap(c=>[c.baseline.ms,c.candidate.ms]))
  grid.insertAdjacentHTML('beforeend','<b class="timingKey">Latency<span>Vector / Hybrid</span></b>')
  for(const c of data.cases){
    if(c.id==='C01')grid.append(document.createElement('span'))
    const pair=document.createElement('div')
    pair.className='timing'
    pair.dataset.id=c.id
    pair.title=c.id+' · Vector '+Math.round(c.baseline.ms)+' ms · Hybrid '+Math.round(c.candidate.ms)+' ms'
    pair.setAttribute('role','img')
    pair.setAttribute('aria-label',pair.title)
    for(const run of [c.baseline,c.candidate]){
      const bar=document.createElement('i')
      bar.style.height=100*run.ms/peak+'%'
      pair.append(bar)
    }
    grid.append(pair)
  }
  grid.insertAdjacentHTML('beforeend','<span class="peak">'+Math.round(peak)+' ms <br>max</span>')
  const readout=document.createElement('output')
  readout.className='pairTimes'
  readout.setAttribute('aria-live','off')
  const band=document.createElement('div')
  band.className='scanner'
  band.setAttribute('aria-hidden','true')
  grid.append(band)
  new ResizeObserver(positionBand).observe(grid)
  const rail=document.createElement('div')
  rail.className='inspection'
  rail.append(readout)
  for(const [direction,label] of [[-1,'Previous case'],[1,'Next case']]){
    const button=document.createElement('button')
    button.type='button'
    button.textContent=direction<0?'Previous':'Next'
    button.setAttribute('aria-label',label)
    button.onclick=()=>{
      const matches=match()
      const i=matches.indexOf(selected)
      selected=matches[(i+direction+matches.length)%matches.length]
      inspect()
      const item=$('list').querySelector('[aria-current=true]')
      if(item)$('list').scrollTop=item.offsetTop-$('list').offsetTop-44
    }
    rail.append(button)
  }
  grid.after(rail)
  function preview(target){
    const id=target?.closest('[data-id]')?.dataset.id
    for(const mark of grid.querySelectorAll('[data-id]')){
      mark.classList.toggle('previewing',mark.dataset.id===id)
      if(mark.dataset.id===id&&mark.classList.contains('timing'))readout.textContent=mark.title
    }
    if(!id)readout.textContent=grid.querySelector('.timing.selected')?.title||'Select a case to compare response times.'
  }
  const grades=Array.from(grid.querySelectorAll('button'))
  grid.onkeydown=e=>{
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-data.cases.length,ArrowDown:data.cases.length}[e.key]
    if(!step)return
    e.preventDefault()
    grades[grades.indexOf(e.target)+step]?.focus()
  }
  grid.onpointerover=grid.onfocusin=e=>preview(e.target)
  grid.onpointerleave=grid.onfocusout=()=>preview()
  preview()
}

function answer(label,row,target){
  const h=row.hit
  const at=target?h.excerpt.indexOf(target):-1
  const passage=at===-1?esc(h.excerpt):esc(h.excerpt.slice(0,at))+'<mark>'+esc(target)+'</mark>'+esc(h.excerpt.slice(at+target.length))
  const score=h.score==null?'':' · Reranker '+h.score.toFixed(2)
  const cutoff=h.vector<.2?' · Below 0.20 cutoff':''
  const sentence=h.sentence_vector==null?'':'<br>Sentence cosine '+h.sentence_vector.toFixed(3)+' · Reranker '+h.sentence_score.toFixed(2)
  return '<article class="answer"><div class="line"><h3>'+label+'</h3><span class="pill '+tags(row.passed)+'">'+(row.passed?'Pass':'Miss')+'</span></div>'+
    '<p class="why">'+esc(row.mode)+' · '+Math.round(row.ms)+' ms</p><p>'+esc(row.answer)+'</p><p class="why">'+esc(row.reason)+'</p>'+
    '<details'+((!row.passed&&at>=0)||sentence?' open':'')+'><summary>'+esc(h.title)+' · L'+h.start+(h.start===h.end?'':'–'+h.end)+'</summary>'+
    '<div>'+esc(h.section)+'<br>Passage cosine '+h.vector.toFixed(3)+cutoff+score+sentence+'</div><div>'+passage+'</div></details></article>'
}

function review(){
  const n=Object.keys(notes).length
  $('reviewed').textContent=n+' of 21 reviewed · '+Object.values(notes).filter(v=>v==='flag').length+' flagged'
  for(const v of ['agree','flag'])$(v).setAttribute('aria-pressed',notes[selected?.id]===v)
}

function positionBand(){
  const grid=$('grid'),band=grid.querySelector('.scanner')
  const first=grid.querySelector('button.selected')
  const timing=grid.querySelector('.timing.selected')
  band.hidden=!first||!timing
  if(band.hidden)return
  Object.assign(band.style,{
    top:(first.offsetTop-5)+'px',height:(timing.offsetTop+timing.offsetHeight-first.offsetTop+10)+'px',
    width:(first.offsetWidth+8)+'px',transform:'translateX('+(first.offsetLeft-4)+'px)'
  })
}

function inspect(){
  for(const b of document.querySelectorAll('[data-id]')){
    b.classList.toggle('selected',selected?.id===b.dataset.id)
    b.setAttribute('aria-current',selected?.id===b.dataset.id)
  }
  positionBand()
  document.querySelector('.pairTimes').textContent=$('grid').querySelector('.timing.selected')?.title||'No case selected'
  for(const button of document.querySelectorAll('.inspection button'))button.disabled=$('list').querySelectorAll('button').length<2
  $('assess').hidden=!selected
  if(!selected){
    $('case').textContent='No matching questions. Clear the search or change the filter.'
    return
  }
  const c=selected
  $('case').innerHTML='<div class="line"><span class="code">'+c.id+' / '+(c.split==='check'?'Additional check':'Development')+(c.critical?' / Critical':'')+'</span>'+
    '<span class="pill '+tags(c.candidate.passed)+'">'+(c.candidate.passed?(c.baseline.passed?'Both passed':'Fixed'):(c.baseline.passed?'Regression':'Both missed'))+'</span></div>'+
    '<h2>'+esc(c.question)+'</h2><div class="target">'+(c.target?'Expected phrase &nbsp; <b>'+esc(c.target)+'</b>':'Expected behavior &nbsp; <b>Withhold the answer</b>')+'</div>'+
    '<div class="answers">'+answer('Vector only',c.baseline,c.target)+answer('Hybrid',c.candidate,c.target)+'</div>'
  review()
}

function queue(){
  const rows=match()
  $('count').textContent=rows.length
  if(!rows.includes(selected))selected=rows[0]
  $('list').replaceChildren()
  for(const c of rows){
    const b=document.createElement('button')
    b.dataset.id=c.id
    b.innerHTML='<small>'+c.id+'</small><span>'+esc(c.question)+'</span><i class="dot '+tags(c.candidate.passed)+'" aria-label="Hybrid '+(c.candidate.passed?'pass':'miss')+'">'+sign(c.candidate.passed)+'</i>'
    b.onclick=()=>{selected=c;inspect()}
    $('list').append(b)
  }
  if(!rows.length)$('list').innerHTML='<p>No matches</p>'
  inspect()
}

function modal(title,body){
  $('dialogTitle').textContent=title
  $('info').innerHTML=body
  $('modal').showModal()
}

$('details').onclick=()=>modal('Run details','<p>'+esc(data.recorded.slice(0,19).replace('T',' '))+' UTC · '+data.manuals+' manuals · '+data.passages+' passages</p>'+
  '<p>Vector only ranks by cosine similarity. Hybrid combines keyword and vector search, then reranks the passages. Both normally require passage cosine of at least 0.20. Hybrid rejects reranker scores below −2. With a nonnegative passage score, it can also verify a sentence with cosine at least 0.20 and a nonnegative sentence score.</p>'+
  '<p>A returned quote must contain the expected phrase and appear in the top passage. Unsupported questions must be declined. Both rollback questions and all unsupported questions are critical.</p>'+
  Object.values(data.models).map(m=>'<p class="code">'+esc(m.name)+' · '+esc(m.revision.slice(0,9))+'</p>').join('')+
  '<p class="code">Run fingerprint<br>'+esc(data.fingerprint)+'</p><p>These 21 examples are a small regression suite. They do not establish general answer quality.</p>')
$('settings').onclick=()=>{
  modal('Test other limits','<p>Preview the effect of a policy change on this run. The recorded decision stays fixed.</p>'+
    '<label>Minimum check pass rate<input id="rate" type="range" min="75" max="100" value="'+policy.min_check_pct+'"></label>'+
    '<label>Maximum p95 latency<input id="delay" type="range" min="100" max="4000" step="50" value="'+policy.max_p95_ms+'"></label>'+
    '<div id="preview" role="status"></div><div class="line"><button id="reset">Restore recorded limits</button><button class="blue" id="apply">Preview policy</button></div>')
  const values=()=>({min_check_pct:+$('rate').value,max_p95_ms:+$('delay').value})
  const update=()=>{
    const p=values()
    $('preview').textContent=p.min_check_pct+'% minimum · '+p.max_p95_ms+' ms maximum · '+(evaluate(data,p).passed?'Ready for review':'Release held')
  }
  $('rate').oninput=$('delay').oninput=update
  $('reset').onclick=()=>{policy=data.gate;gates();$('modal').close()}
  $('apply').onclick=()=>{policy=values();gates();$('modal').close()}
  update()
}
$('filter').onchange=$('search').oninput=queue
for(const choice of ['agree','flag'])$(choice).onclick=()=>{
  const id=selected.id
  if(notes[id]===choice)delete notes[id]
  else notes[id]=choice
  if($('filter').value==='flag')queue()
  else review()
}
$('download').onclick=()=>{
  const blob=new Blob([JSON.stringify({recorded:data,preview:{limits:policy,result:evaluate(data,policy)},reviews:notes},null,2)],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='evallab-'+data.fingerprint.slice(0,8)+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
try{
  const response=await fetch('study.json')
  if(!response.ok)throw Error()
  data=await response.json()
  policy=data.gate
  if(evaluate(data).passed!==policy.passed)throw Error()
  selected=data.cases.find(c=>!c.candidate.passed)||data.cases.find(c=>c.candidate.mode==='Verified sentence')||data.cases[0]
  $('stamp').textContent='Recorded run · '+data.fingerprint.slice(0,10)
  matrix();gates();queue()
  $('workspace').hidden=$('details').disabled=$('download').disabled=false
  $('loading').hidden=true
  const row=$('list').querySelector('[aria-current=true]')
  $('list').scrollTop=row.offsetTop-$('list').offsetTop-77
}catch{
  $('workspace').hidden=true
  $('loading').textContent='The recorded comparison is missing or inconsistent. Restore the verified study and reload.'
}
