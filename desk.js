'use strict'
const by=id=>document.getElementById(id)
const base=['stallionnexus.com','www.stallionnexus.com'].includes(location.hostname)?'https://stallion-nexus-dispatch.fernygull256.chatgpt.site/api/inbox':'/api/inbox'
const stages=['New','Contacted','Trial','Active','Paused','Closed']
const names={W9:'W-9',Insurance:'Insurance certificate',Authority:'MC authority',Agreement:'Dispatch agreement'}
const decode=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
const text=new TextDecoder(),bytes=new TextEncoder()
let token='',secret=null,items=[],selected=null,idle,loading=false
function el(tag,str,cls=''){const node=document.createElement(tag);node.textContent=str;node.className=cls;return node}
const say=s=>by('message').textContent=s
function lock(){location.replace(location.pathname)}
function timer(){if(secret){clearTimeout(idle);idle=setTimeout(lock,900000)}}
for(const evt of ['keydown','pointerdown','wheel'])document.addEventListener(evt,timer,{passive:true})
by('lock').onclick=lock
window.addEventListener('pagehide',()=>{document.body.replaceChildren();secret=null;token='';items=[]})
window.addEventListener('pageshow',e=>{if(e.persisted)lock()})
async function api(query='',method='GET',body,headers={}){
 const r=await fetch(base+query,{method,headers:{'X-Inbox-Key':token,...headers},body,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(40000)})
 if(!r.ok)throw Error(r.status===401?'Key not accepted.':r.status===429?'Please wait a minute and try again.':'Request failed. Refresh and try again.')
 return r
}
async function openBytes(k,buf,label){
 return crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12),additionalData:bytes.encode(label)},k,buf.slice(12))
}
async function unpack(row){
 const data=decode(row.header)
 if(text.decode(data.slice(0,4))!=='SN07')throw Error()
 const raw=await crypto.subtle.decrypt({name:'RSA-OAEP'},secret,data.slice(8,392))
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 const {fields,docs}=JSON.parse(text.decode(await openBytes(key,data.slice(392),'record')))
 if(!fields||typeof fields!=='object'||!Object.values(fields).every(x=>typeof x==='string')||!Array.isArray(docs)||docs.length>4)throw Error()
 let offset=data.length
 for(const d of docs){
  if(!Object.hasOwn(names,d.label)||!['jpg','png','pdf'].includes(d.ext)||!Number.isInteger(d.size)||d.size<29||d.size>3000028)throw Error()
  d.offset=offset;offset+=d.size
 }
 if(offset!==row.size)throw Error()
 return {...row,key,fields,docs}
}
async function refresh(){
 if(loading)return
 loading=true;by('refresh').disabled=true;by('unlock').disabled=true
 try{
  let next='',all=[]
  do{
   const page=await (await api(next?'?cursor='+encodeURIComponent(next):'')).json()
   if(!Array.isArray(page.rows))throw Error('Unexpected server response.')
   for(const row of page.rows){
    try{all.push(await unpack(row))}catch{all.push({...row,fields:{subject:'Unreadable submission'},docs:[],bad:true})}
   }
   next=page.next
  }while(next)
  items=all.sort((a,b)=>b.time.localeCompare(a.time))
  by('login').hidden=true;by('lock').hidden=false;by('desk').hidden=false
  say('');render();timer()
 }catch(err){say(err.message);if(!by('login').hidden){secret=null;token=''}}
 finally{loading=false;by('refresh').disabled=false;by('unlock').disabled=false}
}
by('unlock').onclick=async()=>{
 const f=by('key').files[0]
 if(!f||f.size>12000)return say('Select your private admin JSON file.')
 by('key').value=''
 try{
  const k=JSON.parse(await f.text())
  if(k.site!=='stallionnexus.com'||!/^[0-9a-f]{64}$/.test(k.token))throw Error()
  secret=await crypto.subtle.importKey('pkcs8',decode(k.privateKey),{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt'])
  token=k.token;say('Opening inbox…');await refresh()
 }catch{say('Choose the original Stallion Nexus admin key file.')}
}
const label=r=>r.fields.Company||r.fields['Company name']||r.fields.name||r.fields.Name||'Submission'
const date=r=>new Date(r.time).toLocaleString()
const subject=r=>(r.fields.subject||'Enquiry').replace(/^Stallion Nexus \| /,'')
const filtered=()=>items.filter(r=>(!by('filter').value||r.state===by('filter').value)&&[r.id,...Object.values(r.fields)].join(' ').toLowerCase().includes(by('search').value.trim().toLowerCase()))
function render(){
 const rows=by('rows'),list=filtered()
 rows.replaceChildren()
 if(!list.some(r=>r.id===selected))selected=list[0]?.id
 by('count').textContent=list.length+' of '+items.length+' requests · '+items.filter(r=>r.state==='New').length+' new'
 for(const r of list){
  const b=el('button','','item'+(selected===r.id?' active':''))
  b.append(el('b',label(r)),el('span',subject(r)+' · '+r.state,'meta'),el('span',date(r)+' · '+r.docs.length+' files','date'))
  b.onclick=()=>{selected=r.id;render();if(innerWidth<761)by('detail').scrollIntoView({block:'start'})}
  rows.append(b)
 }
 show(list.find(r=>r.id===selected))
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function documentFile(r,d){
 const buf=await (await api('?id='+r.id)).arrayBuffer()
 const raw=await openBytes(r.key,buf.slice(d.offset,d.offset+d.size),d.label)
 download(new Blob([raw],{type:'application/octet-stream'}),r.id.slice(0,10)+'-'+d.label+'.'+d.ext)
}
function show(r){
 const panel=by('detail');panel.replaceChildren()
 if(!r){panel.append(el('h2',items.length?'No matching requests':'Your inbox is ready'),el('p',items.length?'Change your search or status filter.':'New submissions will appear here. Use Refresh to check for requests.'));return}
 const top=el('div','','label'),state=el('select','')
 state.setAttribute('aria-label','Change status')
 for(const s of stages)state.add(new Option(s,s,false,s===r.state))
 state.onchange=async()=>{state.disabled=true;try{await api('?id='+r.id,'PATCH',state.value);r.state=state.value;render();say('Status saved.')}catch(e){state.value=r.state;say(e.message)}finally{state.disabled=false}}
 top.append(el('span',subject(r),'tag'),state)
 panel.append(top,el('h2',label(r)),el('p',date(r)+' · '+r.id.slice(0,10).toUpperCase(),'date'))
 if(r.bad)panel.append(el('p','This record could not be decrypted. Check your key and refresh.'))
 const dl=el('dl','')
 for(const [k,v] of Object.entries(r.fields))if(v&&k!=='subject')dl.append(el('dt',k),el('dd',v))
 panel.append(dl,el('h3','Documents ('+r.docs.length+')'))
 if(!r.docs.length)panel.append(el('p','No documents attached.'))
 for(const d of r.docs){
  const b=el('button','Download '+names[d.label]+' · '+d.ext.toUpperCase())
  b.onclick=async()=>{b.disabled=true;try{await documentFile(r,d);say('Downloaded. Keep the decrypted copy secure.')}catch{say('Download failed. Refresh and try again.')}finally{b.disabled=false}}
  panel.append(b)
 }
 const del=el('button','Delete request','danger')
 del.onclick=()=>{by('confirm').showModal();by('remove').onclick=async()=>{
  by('confirm').close()
  try{await api('?id='+r.id,'DELETE',undefined,{'X-Confirm-Delete':r.id});items=items.filter(x=>x!==r);render();say('Request deleted.')}catch(e){say(e.message)}
 }}
 panel.append(el('hr',''),del)
}
by('cancel').onclick=()=>by('confirm').close()
for(const s of stages)by('filter').add(new Option(s,s))
by('filter').onchange=by('search').oninput=render
by('refresh').onclick=refresh
by('export').onclick=()=>{
 const data=filtered();if(!data.length)return
 if(!confirm('Save unencrypted contact details for the filtered requests as a CSV file? Keep it private.'))return
 const cols=[...new Set(data.flatMap(x=>Object.keys(x.fields)))]
 const rows=[['Reference','Received','Status','Files',...cols],...data.map(r=>[r.id.slice(0,10),r.time,r.state,r.docs.length,...cols.map(k=>Object.hasOwn(r.fields,k)?r.fields[k]:'')])]
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 download(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),'Stallion-Nexus-requests.csv')
}
