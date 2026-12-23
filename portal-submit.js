(()=>{
const form=document.querySelector('#contact')
if(!form)return
const endpoint=['stallionnexus.com','www.stallionnexus.com'].includes(location.hostname)?'https://stallion-nexus-dispatch.fernygull256.chatgpt.site/api/inbox':'/api/inbox'
const notify=form.querySelector('output'),submit=form.querySelector('button[type=submit]')
const encoder=new TextEncoder()
const files=[...form.querySelectorAll('[data-doc]')]
const limit=3000000
for(const el of files)el.onchange=()=>el.setCustomValidity(el.files[0]?.size>limit?'Choose a file up to 3 MB.':'')
async function pack(){
 const pub=await crypto.subtle.importKey('spki',Uint8Array.from(atob('MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAyDzQnsrvYdZfL4S5eduJ22TvwzEyMwjSPXGNh8ucJnz/K42rZDFjHk7EwuL6qslCNXzInTtUw+Bdv6RmZ9my+OB+hnuUM2xnBnJyK669uGO/hhvc8VQ6iQZE7MvXT9g6rwK3rUEO2ivUIHkvnZSHZCCwfne/YrnQcuCTjJnpNL6/vb65pfQ7G4tDLfaWEXP7mGP+1VNkrVUhU4pdpCDahT5ftT/Q0XG8/GmPvk+kIsT7hNAY9Ecc8fwpBJ9XTrLmcTpvr4qiKCRd5y4vE5IoGhiQr+yWcwNEoRiBDr8mSZArS+XvtHb2FvQdHHX4sj08EwHc/TztwmA5MFj0vuFbwvE2TFsce1DKMfX+J5KfW0XUDs88Wz8JZVVANiwJKp+wcBMqMUrCNned3Js1C8Etbrfqm9YiLmHaGv+VxSfjy6apm19SreEFDUbr2/tE4PhkHbOZkN2RiuAVCN9OKeOs3TOl+4tc81e2d1KIAAAQpunPMP1mp5/ZS16V3HTBniFrAgMBAAE='),c=>c.charCodeAt(0)),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt'])
 const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,await crypto.subtle.exportKey('raw',key))
 async function seal(data,label){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  return new Blob([iv,await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(label)},key,data)])
 }
 const fields=Object.fromEntries(new FormData(form))
 delete fields.botcheck;delete fields.from_name
 const docs=[],parts=[]
 for(const el of files){
  const f=el.files[0]
  if(!f)continue
  const buf=new Uint8Array(await f.arrayBuffer())
  const ext=buf[0]===255&&buf[1]===216&&buf[2]===255?'jpg':buf[0]===137&&buf[1]===80&&buf[2]===78&&buf[3]===71?'png':new TextDecoder().decode(buf.slice(0,5))==='%PDF-'?'pdf':''
  if(!ext||buf.length>limit)throw Error('Choose a valid PDF, JPG or PNG up to 3 MB for '+el.dataset.doc+'.')
  const label=el.dataset.doc
  const body=await seal(buf,label)
  docs.push({label,ext,size:body.size})
  parts.push(body)
 }
 const info=await seal(encoder.encode(JSON.stringify({fields,docs})),'record')
 const size=new ArrayBuffer(4)
 new DataView(size).setUint32(0,info.size+392)
 return new Blob(['SN07',size,wrapped,info,...parts],{type:'application/octet-stream'})
}
let pending,busy=false
form.addEventListener('input',()=>pending=null)
form.addEventListener('change',()=>pending=null)
function message(text,state=''){notify.dataset.state=state;notify.textContent=text}
form.onsubmit=async e=>{
 e.preventDefault()
 if(busy||form.elements.botcheck.checked)return
 if(!crypto.subtle||location.protocol!=='https:'){message('Open our secure website in a current browser to submit.','error');return}
 for(const el of form.querySelectorAll('[required]'))if(!el.value.trim()){el.focus();message('Complete the required fields.','error');return}
 const start=submit.textContent
 busy=true;submit.disabled=true;form.inert=true
 try{
  message('Encrypting your request…')
  pending=pending||await pack()
  message('Saving your encrypted request…')
  const res=await fetch(endpoint,{method:'POST',body:pending,credentials:'omit',signal:AbortSignal.timeout(90000)})
  if(res.status===429)throw Error('Please wait a minute before trying again.')
  const data=await res.json()
  if(!res.ok||!data.saved||!/^[a-f0-9]{64}$/.test(data.id))throw Error()
  pending=null;form.reset();form.querySelectorAll('details').forEach(el=>el.open=false)
  message('Received. Your reference is '+data.id.slice(0,10).toUpperCase()+'. Our team will follow up using the contact details you provided.','success')
 }catch(err){
  message(/^(Choose|Please wait)/.test(err.message)?err.message:'We could not confirm receipt. Your details are still here. Try again or call +1 (770) 609-3466.','error')
 }finally{busy=false;submit.disabled=false;form.inert=false;submit.textContent=start;notify.focus()}
}
submit.disabled=false
})()
