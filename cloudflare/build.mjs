import {readFileSync,writeFileSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('public',{recursive:true})
for(const file of readdirSync('.')){
  if(/^[\w-]+\.(html|css|webp|woff2)$/.test(file) || /^(favicon\.(png|ico)|knowledge\.js)$/.test(file) ||
    /^(nexus\.js|sn\.svg|Stallion_Nexus_Weekly_Profit\.xlsx|robots\.txt|sitemap\.xml|[\w-]+-license\.txt)$/.test(file))
    copyFileSync(file,'public/'+file)
}
// Normalize public page URLs to match Workers static HTML routing.
for(const file of readdirSync('public').filter(f=>f.endsWith('.html') && f!=='admin.html')){
  let html=readFileSync('public/'+file,'utf8')
  html=html.replace(/href="(?:index\.html)"/g,'href="/"')
  html=html.replace(/href="([\w-]+)\.html([#?][^"]*)?"/g,(_,name,part='')=>'href="/'+name+part+'"')
  html=html.replace(/https:\/\/stallionnexus\.com\/([\w-]+)\.html/g,(_,name)=>'https://stallionnexus.com/'+name)
  html=html.replace(/<link rel="icon" href="mark\.webp">/g,'<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">')
  html=html.replace('</head>','<link rel="stylesheet" href="/knowledge.css?v=1"><script defer src="/knowledge.js?v=1"></script></head>')
  // Add short, useful navigation entries without restructuring the header.
  html=html.replace('<a href="/guides">Carrier Guides</a>','<a href="/guides">Carrier Guides</a><a href="/carrier-lookup">Carrier &amp; VIN Lookup</a><a href="/driver-training">CDL &amp; Driver Training</a><a href="/truck-reference">Vehicle Reference</a>')
  html=html.replace('>2027 trucking news<','>Trucking News &amp; Updates<')
  html=html.replace(/href="https:\/\/li-public\.fmcsa\.dot\.gov\/"([^>]*>)(?:FMCSA )?Licensing(?: &amp; | & )Insurance(?: system)?/gi,'href="https://motus.dot.gov/public/search"$1Motus public company search')
  writeFileSync('public/'+file,html)
}
const oldPages=readdirSync('public').filter(f=>f.endsWith('.html')&&f!=='404.html'&&f!=='admin.html')
writeFileSync('public/_redirects',oldPages.map(f=>'/'+f+' '+(f==='index.html'?'/':'/'+f.slice(0,-5))+' 301').join('\n')+'\n')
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
  Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; connect-src 'self' https://vpic.nhtsa.dot.gov
/admin*
  Cache-Control: no-store
  X-Robots-Tag: noindex
/desk.js
  Cache-Control: no-store
/portal-submit.js
  Cache-Control: no-store
`)
