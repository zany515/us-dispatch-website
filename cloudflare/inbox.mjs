// SN07: encrypted metadata and attachments. Only the admin browser decrypts them.
const verifier='136b4f3ed0b697f58ead134b011d3baa41ad885099c380b473a675fae658c1f0'
const stages=['New','Contacted','Trial','Active','Paused','Closed']
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}
const reply=(data,status=200)=>Response.json(data,{status,headers})
const fail=status=>reply({error:status},status)
const valid=id=>/^[a-f0-9]{64}$/.test(id||'')
async function hash(bytes){
  return new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)).reduce((s,b)=>s+b.toString(16).padStart(2,'0'),'')
}
let initialized
async function setup(db){
  if(!initialized) initialized=db.prepare(`CREATE TABLE IF NOT EXISTS inbox(
    seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
    time TEXT NOT NULL, size INTEGER NOT NULL, state TEXT DEFAULT 'New',
    header TEXT NOT NULL, ready INTEGER DEFAULT 0)`).run().catch(e=>{initialized=null;throw e})
  await initialized
}
async function receive(req,env){
  if(req.headers.get('Content-Type')!=='application/octet-stream')return fail(415)
  const len=Number(req.headers.get('Content-Length'))
  if(!Number.isInteger(len)||len<450||len>12100000)return fail(413)
  const {success}=await env.SUBMISSIONS.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})
  if(!success)return fail(429)
  const data=await req.arrayBuffer()
  if(data.byteLength!==len||new DataView(data).getUint32(0)!==0x534e3037)return fail(400)
  const head=new DataView(data).getUint32(4)
  if(head<450||head>50000||head>len)return fail(400)
  const id=await hash(data)
  const header=btoa(String.fromCharCode(...new Uint8Array(data,0,head)))
  await setup(env.DB)
  // Reserve space before uploading. Failed writes stay retryable under the same id.
  const reserved=await env.DB.prepare(`INSERT OR IGNORE INTO inbox(id,time,size,header)
    SELECT ?,?,?,? WHERE (SELECT coalesce(sum(size),0) FROM inbox)+?<=8000000000
    AND (SELECT count(*) FROM inbox)<5000`).bind(id,new Date().toISOString(),len,header,len).run()
  if(!reserved.meta.changes){
    const row=await env.DB.prepare('SELECT ready FROM inbox WHERE id=?').bind(id).first()
    if(!row)return fail(507)
    if(row.ready===1)return reply({id,saved:true})
    if(row.ready!==0)return fail(409)
  }
  await env.DOCUMENTS.put('records/'+id,data,{onlyIf:{etagDoesNotMatch:'*'}})
  const update=await env.DB.prepare('UPDATE inbox SET ready=1 WHERE id=? AND ready=0').bind(id).run()
  if(!update.meta.changes && !(await env.DB.prepare('SELECT id FROM inbox WHERE id=? AND ready=1').bind(id).first()))return fail(409)
  return reply({id,saved:true},201)
}
async function route(req,env){
  const url=new URL(req.url)
  if(url.pathname!=='/api/inbox')return fail(404)
  const origin=req.headers.get('Origin')
  if((origin||req.method==='POST')&&origin!==url.origin)return fail(403)
  if(req.method==='POST')return receive(req,env)
  const token=req.headers.get('X-Inbox-Key')
  if(!valid(token)||await hash(new TextEncoder().encode(token))!==verifier)return fail(401)
  const id=url.searchParams.get('id')
  const db=env.DB
  await setup(db)
  if(!id&&req.method==='GET'){
    const cursor=Number(url.searchParams.get('cursor')||Number.MAX_SAFE_INTEGER)
    if(!Number.isSafeInteger(cursor)||cursor<1)return fail(400)
    const {results:rows}=await db.prepare('SELECT seq,id,time,size,state,header FROM inbox WHERE ready=1 AND seq<? ORDER BY seq DESC LIMIT 21').bind(cursor).all()
    const next=rows.length>20?String(rows[19].seq):null
    return reply({rows:rows.slice(0,20),next})
  }
  if(!valid(id))return fail(400)
  if(req.method==='GET'){
    if(!await db.prepare('SELECT id FROM inbox WHERE id=? AND ready=1').bind(id).first())return fail(404)
    const obj=await env.DOCUMENTS.get('records/'+id)
    return obj?new Response(obj.body,{headers:{...headers,'Content-Type':'application/octet-stream'}}):fail(404)
  }
  if(req.method==='PATCH'){
    if(Number(req.headers.get('Content-Length')||999)>20)return fail(400)
    const state=await req.text()
    if(!stages.includes(state))return fail(400)
    const result=await db.prepare('UPDATE inbox SET state=? WHERE id=? AND ready=1').bind(state,id).run()
    return result.meta.changes?reply({saved:true}):fail(404)
  }
  if(req.method==='DELETE'&&req.headers.get('X-Confirm-Delete')===id){
    const result=await db.prepare('UPDATE inbox SET ready=2 WHERE id=? AND ready IN (1,2)').bind(id).run()
    if(!result.meta.changes)return fail(404)
    try{await env.DOCUMENTS.delete('records/'+id)}
    catch(e){await db.prepare('UPDATE inbox SET ready=1 WHERE id=? AND ready=2').bind(id).run();throw e}
    await db.prepare('DELETE FROM inbox WHERE id=? AND ready=2').bind(id).run()
    return reply({deleted:true})
  }
  return fail(405)
}
export default {async fetch(req,env){
  try{return await route(req,env)}catch{return fail(503)}
}}
