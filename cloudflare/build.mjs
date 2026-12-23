import {readFileSync,writeFileSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('public',{recursive:true})
for(const file of readdirSync('.')){
  if(/^[\w-]+\.(html|css|webp|woff2)$/.test(file) ||
    /^(nexus\.js|sn\.svg|Stallion_Nexus_Weekly_Profit\.xlsx|robots\.txt|sitemap\.xml|[\w-]+-license\.txt)$/.test(file))
    copyFileSync(file,'public/'+file)
}
for(const name of ['desk.js','portal-submit.js']){
  const src=readFileSync(name,'utf8').replace(/^const (base|endpoint)=.*$/m,"const $1='/api/inbox'")
  if(src.includes('chatgpt.site')||!src.includes("='/api/inbox'")) throw Error('Review inbox endpoint')
  writeFileSync('public/'+name,src)
}
writeFileSync('public/_headers',`/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; connect-src 'self'
/admin*
  Cache-Control: no-store
  X-Robots-Tag: noindex
/desk.js
  Cache-Control: no-store
/portal-submit.js
  Cache-Control: no-store
`)
