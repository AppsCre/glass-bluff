// Inline Vite's self-contained client, preserving the licenses and using one
// shared cover for the title, portraits and results. No service worker needed.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('../dist/client/',import.meta.url)
const read=file=>readFileSync(new URL(file,dir))
const data=(name,type)=>'data:'+type+';base64,'+read(name).toString('base64')
let html=read('index.html').toString().replace('<html ','<html data-offline ')
const jsTag=html.match(/<script type="module"[^>]*src="([^"]+)"><\/script>/)
const cssTag=html.match(/<link rel="stylesheet"[^>]*href="([^"]+)">/)
assert(jsTag&&cssTag,'Expected a single Vite entry and stylesheet')
const css=read(cssTag[1]).toString().replace(/url\(\.\/([^()]+\.(woff2?))\)/g,
 (_,file,ext)=>'url('+data('assets/'+file,'font/'+ext)+')')
const js=read(jsTag[1]).toString().replaceAll('"./salon.webp"','document.getElementById("cover-art").href')
// Carry the same recorded score in the double-click edition, without a file:// fetch.
 .replace(/"\.\/(audio\/music\/[a-z0-9-]+\.m4a)"/g,(_,file)=>JSON.stringify(data(file,'audio/mp4')))
assert(js.includes('data:audio/mp4;base64,')&&!js.includes('./audio/music/'),'Unresolved music asset')
assert(!js.includes('salon.webp'),'Check reference to the cover art')
html=html.replace(cssTag[0],()=>'<style>'+css+'</style>')
 .replace(/url\(['"]?(?:\.\.\/)?salon\.webp['"]?\)/g,'var(--cover-art)')
 .replace('src="./title-loop.mp4"','src="'+data('title-loop.mp4','video/mp4')+'"')
 .replace('href="./seal.svg"','href="'+data('seal.svg','image/svg+xml')+'"')
 .replace('href="./salon.webp"','id="cover-art" href="'+data('salon.webp','image/webp')+'"')
 .replace('</head>','<script>document.documentElement.style.setProperty("--cover-art","url("+document.getElementById("cover-art").href+")")</script></head>')
 .replace(jsTag[0],()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
 .replace('</body>',()=>'<script type="text/plain" id="licenses">'+read('THIRD-PARTY-LICENSES.txt')+'</script></body>')
assert(!html.includes('./assets/')&&!html.includes('salon.webp')&&!html.includes('./title-loop.mp4'),'Unresolved file reference')
writeFileSync(new URL('../Glass Bluff.html',import.meta.url),html)
console.log('Glass Bluff.html — '+Buffer.byteLength(html)+' bytes')
