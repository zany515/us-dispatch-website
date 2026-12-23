import {getStore} from '@netlify/blobs'
export default async function(){
 const store=getStore('carrier-envelopes-v1')
 const cutoff=Date.now()-7*86400000
 for await(const {blobs} of store.list({paginate:true})){
  for(const {key} of blobs)if(Number(key.slice(0,13))<cutoff)await store.delete(key)
 }
 return new Response(null,{status:204})
}
export const config={schedule:'13 4 * * *'}
