const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s))
const menu=$('#menu'),nav=$('nav')
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}
menu.onclick=()=>menu.setAttribute('aria-expanded',nav.classList.toggle('open'))
for(const drop of all('.drop'))drop.ontoggle=()=>{if(drop.open)all('.drop').forEach(d=>{if(d!==drop)d.open=false})}
document.addEventListener('click',e=>{if(!e.target.closest('header'))closeMenu();if(!e.target.closest('.drop'))all('.drop').forEach(d=>d.open=false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){all('.drop').forEach(d=>d.open=false);closeMenu();menu.focus()}})
if($('#filter'))$('#filter').oninput=e=>{
 let n=0
 for(const item of all('.card,.faq')){item.hidden=!item.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());if(!item.hidden)n++}
 $('#count').textContent=n?n+' results':'No matches. Try a shorter search.'
}
const cash=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD'})
const num=x=>Number(x.toFixed(2)).toLocaleString('en-US')
const out=$('output')
function show(lines){out.replaceChildren();for(const [label,val] of Object.entries(lines)){
 const line=document.createElement('div'),b=document.createElement('strong')
 line.textContent=label;b.textContent=val;line.append(b);out.append(line)
}}
const calc=$('#calc')
if(calc){
 calc.oninput=calc.onreset=()=>out.replaceChildren()
 calc.onsubmit=e=>{
 e.preventDefault()
 const [a,b,c,d,f,g,h]=all('#calc input').map(x=>x.type==='number'?x.valueAsNumber:x.value)
 function requirePositive(...v){if(v.some(x=>!(x>0)))throw Error('Enter a value above zero for mileage, speed, truck count or MPG where required.')}
 try{
 switch(calc.dataset.id){
 case 'rpm':requirePositive(b);show({'Total miles':num(b+c),'Loaded RPM':cash(a/b),'All-mile RPM':cash(a/(b+c))});break
 case 'deadhead':requirePositive(a+b,c);show({'Empty share':num(100*a/(a+b))+'%','Empty fuel cost':cash(a/c*d)});break
 case 'fuel':requirePositive(b);show({'Gallons':num(a/b),'Fuel cost':cash(a/b*c)});break
 case 'profit':requirePositive(c);let cost=b/c*d+b*f+g+h;show({'Estimated costs':cash(cost),'Estimated profit':cash(a-cost)});break
 case 'dispatch-fee':requirePositive(c);if(!Number.isInteger(c)||b>100)throw Error('Use a whole truck count and a percentage up to 100.')
 let fee=c*(c===1?175:c<=3?150:135),pct=a*b/100
 show({'Percentage fee':cash(pct),...(c>5?{'Flat plan':'Request a fleet quote'}:{'Flat weekly fee':cash(fee),'Percentage fee minus flat fee':cash(pct-fee)})});break
 case 'home-time':requirePositive(c);let duration=b/c+d+f,time=new Date(Date.parse(a+'Z')-duration*3600000)
 if(!Number.isFinite(time.getTime()))throw Error('Check the deadline and driving time.')
 show({'Hours to allow':num(duration),'Leave by (same time zone)':time.toISOString().slice(0,16).replace('T',' ')});break
 case 'cost-per-mile':requirePositive(c);show({'Total costs':cash(a+b),'Cost per mile':cash((a+b)/c)});break
 case 'target-rate':show({'Total miles':num(a+b),'Target gross':cash((a+b)*c+d)});break
 case 'detention':let mins=Math.max(0,a-b);show({'Minutes over allowance':num(mins),'Estimated request':cash(mins/60*c)});break
 case 'load-compare':requirePositive(b+c,f+g);show({'A • All-mile RPM':cash(a/(b+c)),'B • All-mile RPM':cash(d/(f+g)),'A • Estimated profit':cash(a-(b+c)*h),'B • Estimated profit':cash(d-(f+g)*h)});break
 case 'break-even':if(b<=c)throw Error('Revenue per mile must exceed variable cost to cover fixed expenses.')
 show({'Contribution per mile':cash(b-c),'Miles needed':Math.ceil(a/(b-c))});break
 }
 }catch(err){out.textContent=err.message}
 }
}
const weekly=$('#weekly')
if(weekly){
 const trs=all('tbody tr'),date=weekly.elements.date
 function render(){trs.forEach((row,i)=>{row.cells[0].textContent=date.value?new Date(date.valueAsNumber+i*86400000).toISOString().slice(0,10):i+1})}
 weekly.oninput=()=>{out.replaceChildren();render()}
 weekly.onreset=()=>{out.replaceChildren();setTimeout(render)}
 function review(){
 let empty=0,loaded=0,gross=0,end='',base=weekly.elements.base.value.trim()
 const data=trs.map(row=>{
 const values=Array.from(row.querySelectorAll('input'),x=>x.value.trim())
 const [from,to,d,m,p]=values
 empty+=+d;loaded+=+m;gross+=+p
 if(from||to||+d||+m)end=to
 return [weekly.elements.truck.value,base,row.cells[0].textContent,...values]
 })
 show({'Empty / loaded miles':num(empty)+' / '+num(loaded),'Weekly gross':cash(gross),'All-mile RPM':empty+loaded?cash(gross/(empty+loaded)):'Add miles','Final destination':end&&end.toLowerCase()===base.toLowerCase()?'Matches home entry':'Check return to home base'})
 return data
 }
 weekly.onsubmit=e=>{e.preventDefault();review()}
 $('#csv').onclick=()=>{
 if(!weekly.reportValidity())return
 const table=[['Truck','Home','Date','From','To','Empty miles','Loaded miles','Gross USD','Notes'],...review()]
 const content=table.map(r=>r.map(v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\uFEFF'+content],{type:'text/csv;charset=utf-8'}));link.download='Stallion-Nexus-week.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
}
if($('#contact'))$('#contact').onsubmit=e=>{
 e.preventDefault()
 const data=new FormData(e.target),body=encodeURIComponent(Array.from(data,([k,v])=>k+': '+v).join('\n'))
 out.textContent='Send the draft in your app. If it does not open, contact support@stallionnexus.com directly.'
 if(e.submitter?.value==='wa')window.open('https://wa.me/17706093466?text='+body,'_blank','noopener')
 else location.href='mailto:support@stallionnexus.com?subject='+encodeURIComponent(data.get('Service'))+'&body='+body
}
if($('.carousel')){
 const area=$('.carousel'),dots=all('.dot'),slides=all('.slide'),toggle=$('#toggle')
 let current=0,stopped=matchMedia('(prefers-reduced-motion: reduce)').matches,timer,start
 setTimeout(()=>area.classList.add("ready"),2300)
 function play(){
  clearInterval(timer)
  toggle.setAttribute('aria-label',stopped?'Play slideshow':'Pause slideshow')
  area.classList.toggle('stopped',stopped)
  if(!stopped)timer=setInterval(()=>{
   if(!area.isConnected){clearInterval(timer);return}
   if(!document.hidden&&!area.querySelector('.slide:focus-within'))showSlide(current+1)
  },7000)
 }
 function showSlide(n){
  area.classList.add("ready")
  current=(n+slides.length)%slides.length
  slides.forEach((s,i)=>{
   s.classList.toggle('current',i===current);s.inert=i!==current;s.setAttribute('aria-hidden',i!==current)
   dots[i].setAttribute('aria-pressed',i===current)
  })
 }
 dots.forEach((d,i)=>d.onclick=()=>{showSlide(i);stopped=true;play()})
 toggle.onclick=()=>{stopped=!stopped;play()}
 area.addEventListener('touchstart',e=>start=e.touches[0].clientX,{passive:true})
 area.addEventListener('touchend',e=>{const diff=start-e.changedTouches[0].clientX;if(Math.abs(diff)>60){showSlide(current+Math.sign(diff));stopped=true;play()}},{passive:true})
 play()
}

if($('#savings')){
 const gross=$('#gross'), rate=$('#rate'), units=$('#units'), table=$('#results'), mine=$('#myfee')
 const money=c=> (c/100).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})
 const valid=x=>x.value!==''&&x.validity.valid
 function refresh(){
  const count=+units.value,one=count===1?175:count<=3?150:135,flat=one*100*count
  const custom=count===6
  const cost=pct=>Math.round(Math.round(gross.valueAsNumber*100)*Math.round(pct*100)/10000)
  const message=n=>n>flat?'Save '+money(n-flat)+' / week':n===flat?'Same weekly fee':'Flat fee costs '+money(flat-n)+' more / week'
  mine.textContent=''
  if(!valid(gross)){table.textContent='Enter weekly gross from $0 to $100,000,000, with up to two decimals.';return}
  const mx=Math.max(1,cost(8),custom?0:flat)
  function row(label,n,main){
   return '<div class="fee '+(main?'ours':'')+'"><span>'+label+'</span><b>'+money(n)+'</b><div class="track"><i style="width:'+100*n/mx+'%"></i></div>'+(!main&&!custom?'<strong class="'+(n>flat?'gain':'')+'">'+message(n)+'</strong>':'')+'</div>'
  }
  table.innerHTML=(custom?'<p>6+ trucks require a fleet quote. Savings depend on your agreed price.</p>':row('Stallion Nexus'+(count>1?' · '+count+' × $'+one:''),flat,true))+row('6% dispatcher',cost(6))+row('8% dispatcher',cost(8))
  if(!valid(rate)){mine.textContent='Enter a percentage from 0 to 100 with up to two decimals.';return}
  let fee=cost(rate.valueAsNumber)
  mine.textContent='Your fee at '+rate.valueAsNumber+'% is '+money(fee)+'.'+(custom?'':' '+message(fee)+'.')
 }
 for(const x of [gross,rate,units])x.oninput=refresh
 $('#restore').onclick=()=>{gross.value=4600;rate.value=6;units.value=1;refresh()}
 refresh()
}
