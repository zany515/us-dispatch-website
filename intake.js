const intake=$('#contact')
if(intake){
 const status=intake.querySelector('output'), submit=intake.querySelector('button[type=submit]')
 const uploads=Array.from(intake.querySelectorAll('input[type=file]'))
 const stored=new WeakMap()
 let active=false
 const notify=(msg,state='')=>{status.textContent=msg;status.dataset.state=state}
 const endpoint='/.netlify/functions/carrier-files'
 async function upload(el){
  const file=el.files[0]
  if(stored.has(file))return stored.get(file)
  if(!crypto.subtle||!location.protocol.startsWith('https'))throw Error('Open the live HTTPS website to upload documents.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  let ext=bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'jpg':bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71?'png':new TextDecoder().decode(bytes.slice(0,5))==='%PDF-'?'pdf':''
  if(!ext)throw Error('Choose a PDF, PNG or JPG file for '+el.dataset.doc+'.')
  const pub=await crypto.subtle.importKey('spki',Uint8Array.from(atob('MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAyDzQnsrvYdZfL4S5eduJ22TvwzEyMwjSPXGNh8ucJnz/K42rZDFjHk7EwuL6qslCNXzInTtUw+Bdv6RmZ9my+OB+hnuUM2xnBnJyK669uGO/hhvc8VQ6iQZE7MvXT9g6rwK3rUEO2ivUIHkvnZSHZCCwfne/YrnQcuCTjJnpNL6/vb65pfQ7G4tDLfaWEXP7mGP+1VNkrVUhU4pdpCDahT5ftT/Q0XG8/GmPvk+kIsT7hNAY9Ecc8fwpBJ9XTrLmcTpvr4qiKCRd5y4vE5IoGhiQr+yWcwNEoRiBDr8mSZArS+XvtHb2FvQdHHX4sj08EwHc/TztwmA5MFj0vuFbwvE2TFsce1DKMfX+J5KfW0XUDs88Wz8JZVVANiwJKp+wcBMqMUrCNned3Js1C8Etbrfqm9YiLmHaGv+VxSfjy6apm19SreEFDUbr2/tE4PhkHbOZkN2RiuAVCN9OKeOs3TOl+4tc81e2d1KIAAAQpunPMP1mp5/ZS16V3HTBniFrAgMBAAE='),c=>c.charCodeAt(0)),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt'])
  const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,await crypto.subtle.exportKey('raw',key))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const header=(el.dataset.doc+'-'+crypto.randomUUID().slice(0,8)+'.'+ext).padEnd(64,' ')
  const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await new Blob([header,bytes]).arrayBuffer())
  const res=await fetch(endpoint,{method:'POST',body:new Blob(['SN01',wrapped,iv,sealed],{type:'application/octet-stream'}),signal:AbortSignal.timeout(40000)})
  if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error('Document upload is unavailable. Retry or remove the attachments and submit your details for a secure follow-up.')
  const {id}=await res.json()
  if(!/^\d{13}-[a-f0-9]{64}$/.test(id))throw Error('Upload could not be confirmed. Please retry.')
  const url=location.origin+endpoint+'?id='+id
  stored.set(file,url);return url
 }
 for(const el of uploads)el.onchange=()=>el.setCustomValidity(el.files[0]?.size>3000000?'Maximum size is 3 MB per document.':'')
 intake.onsubmit=async e=>{
  e.preventDefault()
  if(active)return
  if(!['stallionnexus.com','www.stallionnexus.com'].includes(location.hostname)){notify('Use the live website to submit this form.');return}
  if(intake.querySelector('[name=botcheck]').checked)return
  const data=new FormData(intake)
  for(const el of intake.querySelectorAll('input[required],textarea[required]')){
   if(!el.value.trim()){el.focus();notify('Please complete all required fields.','error');return}
  }
  const original=submit.textContent
  active=true;submit.disabled=true;submit.textContent='Submitting…'
  const fields=Array.from(intake.querySelectorAll('input,select,textarea'))
  fields.forEach(x=>x.disabled=true)
  let sent=false
  try{
   const attached=uploads.filter(el=>el.files.length)
   for(const [i,el] of attached.entries()){
    notify('Encrypting and uploading document '+(i+1)+' of '+attached.length+'…')
    data.set(el.dataset.doc+' (encrypted, download within 7 days)',await upload(el))
   }
   notify('Sending your request…')
   data.delete('botcheck')
   const result=await fetch(intake.action,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(data.entries())),signal:AbortSignal.timeout(35000)})
   const response=await result.json()
   if(!result.ok||response.success!==true)throw Error('We could not submit your request. Check your details and try again, or contact support@stallionnexus.com.')
   sent=true;intake.reset()
   notify('Request submitted. Our team will follow up using the contact details you provided.','success')
  }catch(err){
   notify(/^(Document|Choose|Upload|Open|We could)/.test(err.message)?err.message:'Submission could not be confirmed. Your entries are still here. Check your connection or call +1 (770) 609-3466.','error')
  }finally{
   fields.forEach(x=>x.disabled=false);submit.disabled=false;active=false;submit.textContent=original
   if(sent)intake.querySelectorAll('details').forEach(d=>d.open=false)
   status.focus()
  }
 }
}
