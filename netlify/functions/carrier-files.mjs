import {getStore} from '@netlify/blobs'
import {randomBytes} from 'node:crypto'
const lifetime=7*86400000
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const reply=(status,message)=>new Response(message,{status,headers})
export default async function(request){
 const url=new URL(request.url)
 if(request.method==='GET' && !url.searchParams.has('id'))return reply(200,'Carrier file service')
 try{
  const store=getStore({name:'carrier-envelopes-v1',consistency:'strong'})
  if(request.method==='POST'){
   if(!['https://stallionnexus.com','https://www.stallionnexus.com'].includes(request.headers.get('origin'))) return reply(403,'Origin required')
   if(request.headers.get('content-type')!=='application/octet-stream')return reply(415,'Encrypted files only')
   const data=await request.arrayBuffer()
   if(data.byteLength>3200000||data.byteLength<420)return reply(413,'Invalid size')
   if(new TextDecoder().decode(data.slice(0,4))!=='SN01')return reply(400,'Invalid envelope')
   const id=Date.now()+'-'+randomBytes(32).toString('hex')
   await store.set(id,data,{onlyIfNew:true})
   return Response.json({id},{headers})
  }
  if(request.method!=='GET')return reply(405,'Invalid method')
  const id=url.searchParams.get('id')
  if(!/^\d{13}-[a-f0-9]{64}$/.test(id)||Date.now()-Number(id.slice(0,13))>=lifetime)return reply(404,'Missing or expired file')
  const data=await store.get(id,{type:'arrayBuffer'})
  if(!data)return reply(404,'Missing or expired file')
  return new Response(data,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="carrier-'+id.slice(14,24)+'.snx"'}})
 }catch{return reply(503,'Document service unavailable')}
}
export const config={rateLimit:{windowSize:60,windowLimit:30,aggregateBy:['ip','domain']}}
