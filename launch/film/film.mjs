#!/usr/bin/env node
// Cuts the Flint trailer: 31 s, 1920x1080, or 1080x1920 with --tall. A struck flint, bright museum pieces inside the arrow on the beat, then the real
// app (this repo's app.html, filmed frame by frame by shoot.swift), three cards, and the icon. film.html draws everything that is not the app.
// Structure after Tocks' trailer. The ideas are real ones from the live feed (posts.json); art/ is named by Cleveland Museum of Art id (art.json).
// node film.mjs [--tall] [--fps 30] [--still s,s,s] [--gallery] [--out path] [--debug]   needs swiftc, ffmpeg, music.m4a (score.py)
import {spawn,execFileSync} from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'
const here=import.meta.dirname, app=path.resolve(here,'../..'), arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const V=process.argv.includes('--tall'),W=V?1080:1920,H=V?1920:1080,CW=V?432:960,CH=V?768:540   // the frame, and the page the app is laid out on
const FPS=+arg('fps',30),END=31,OUT=arg('out',V?path.join(here,'flint-trailer-tall.mp4'):path.join(app,'web/film/trailer.mp4'))
const ART=JSON.parse(fs.readFileSync(path.join(here,'art.json'),'utf8')).map(a=>a.id)
const posts=JSON.parse(fs.readFileSync(path.join(here,'posts.json'),'utf8')).posts
const log=(...a)=>process.argv.includes('--debug')&&console.error(((performance.now())/1000).toFixed(1),...a)

const io=t=>(t=Math.max(0,Math.min(1,t)),t<.5?4*t**3:1-(-2*t+2)**3/2), mix=(a,b,p)=>a+(b-a)*p
// camera: centre x, centre y and width of the piece of the page in frame
const clip=(a,b,p)=>{const x=mix(a[0],b[0],p),y=mix(a[1],b[1],p),w=mix(a[2],b[2],p);return{x:x-w/2,y:y-w*H/W/2,width:w,height:w*H/W}}
const pick=(wide,tall)=>V?tall:wide, FULL=pick([480,270,960],[216,384,432])
const up=i=>`document.querySelectorAll('.vote-btn')[${i*2}].click()`
const APP=[
 {t:8,e:11,theme:'light',reveal:.8,cam:p=>clip(pick([480,330,540],[216,420,350]),FULL,io((p-.3)/.65))},
 {t:14,e:16,theme:'light',at:[[.2,up(0)],[.45,up(1)],[.7,up(2)]],cam:p=>clip(pick([480,325,760],[216,400,432]),pick([480,450,720],[216,540,432]),io(p))},
 {t:16,e:18,theme:'dark',at:[[.2,"document.querySelector('.build-btn').click()"]],cam:p=>clip(pick([480,300,860],[216,384,432]),pick([480,340,700],[216,420,400]),io(p))},
 {t:18,e:20,theme:'dark',cam:p=>clip(pick([480,280,960],[216,384,432]),pick([480,760,960],[216,900,432]),io(p))},
 {t:20.5,e:21,theme:'light',init:"document.querySelectorAll('.sort-btn')[1].click()",cam:p=>clip(FULL,pick([480,300,840],[216,400,400]),p)},
 {t:21.5,e:22,theme:'dark',cam:p=>clip(pick([480,520,640],[216,620,380]),pick([480,560,720],[216,660,420]),p)}]

const MIME={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'}
let score={}
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]),root=app
 const json=o=>{r.writeHead(200,{'content-type':MIME['.json']});r.end(JSON.stringify(o))}
 if(p==='/api/posts')return json({posts:posts.map(x=>({...x,score:(x.score||0)+(score[x.id]||0)}))})
 const v=p.match(/^\/api\/posts\/([^/]+)\/vote$/);if(v){score[v[1]]=(score[v[1]]||0)+1;return json({ok:true})}
 if(p.startsWith('/api/ai'))return   // Build it stays on "Building it", as it does for its first minute
 if(p.startsWith('/api/'))return json({})
 if(p==='/film.html'){r.writeHead(200,{'content-type':'text/html'});return r.end(fs.readFileSync(path.join(here,'film.html'),'utf8').replace('__ART__',JSON.stringify(ART)).replace('__W__',W).replace('__H__',H))}
 if(p.startsWith('/art/'))root=here
 if(p==='/')p='/index.html'
 const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'flint-film-')),bin=path.join(os.tmpdir(),'flint-shoot')
if(!fs.existsSync(bin)||fs.statSync(bin).mtimeMs<fs.statSync(path.join(here,'shoot.swift')).mtimeMs){log('compiling shoot');execFileSync('swiftc',['-O',path.join(here,'shoot.swift'),'-o',bin],{stdio:'inherit'})}
const sh=spawn(bin,[],{stdio:['pipe','pipe','inherit']})
process.on('exit',()=>sh.kill('SIGKILL'));for(const g of ['SIGINT','SIGTERM'])process.on(g,()=>process.exit(1))
let n=0,buf='';const w=new Map();sh.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);const [a,b]=w.get(m.n);w.delete(m.n);m.error?b(new Error(m.error)):a()}})
sh.on('exit',c=>{for(const [,b] of w.values())b(new Error('shoot stopped, code '+c))})
const send=cmd=>new Promise((a,b)=>{const id=++n,k=setTimeout(()=>b(new Error(cmd.op+': no answer in 2 minutes')),120000);w.set(id,[()=>{clearTimeout(k);a()},e=>{clearTimeout(k);b(e)}]);sh.stdin.write(JSON.stringify({n:id,...cmd})+'\n')})
const SIGNED_IN=theme=>`localStorage.setItem('spark_theme','${theme}');localStorage.setItem('spark_token','film');localStorage.setItem('spark_user','{"username":"you"}');localStorage.setItem('spark_onboarded','1')`
let tabs=0
// a page is w x h CSS pixels, drawn out to the frame's width
async function page(url,{theme,signedIn=true,w:pw,h:ph,out=W}){
 const id=++tabs,zoom=out/pw,file=path.join(tmp,id+'.jpg')
 // no outside calls from the film: the App Store lookup stays on "Checking"
 const script=theme?`{${signedIn?SIGNED_IN(theme):`localStorage.setItem('spark_theme','${theme}')`};const f=window.fetch;window.fetch=(u,o)=>String(u).includes('itunes.apple.com')?new Promise(()=>{}):f(u,o)}`:''
 await send({op:'open',page:id,url:`http://127.0.0.1:${srv.address().port}/${url}`,w:out,h:Math.round(ph*zoom),zoom,script});log('loaded',url)
 const ev=js=>send({op:'eval',page:id,js})
 const until=cond=>ev(`new Promise(r=>{const f=()=>{try{if(${cond})return r(1)}catch{}setTimeout(f,100)};f()})`)
 const shot=async(v,to=file)=>{if(v){const k=pw/v.width;await ev(`(document.documentElement.style.transformOrigin='0 0',document.documentElement.style.transform='scale(${k}) translate(${-v.x}px,${-v.y}px)',new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))`)}
  await send({op:'shot',page:id,out:to});return fs.readFileSync(to)}
 return {ev,until,shot,close:()=>send({op:'close',page:id})}}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
let film,cur,pg
async function appFrame(a,p){
 if(cur!==a){await pg?.close();cur=a;score={};pg=await page('app.html',{theme:a.theme,w:CW,h:CH});await pg.until("document.querySelector('.idea')");a.done=0;if(a.init)await pg.ev(a.init);await wait(900)}
 for(const [when,js] of (a.at||[]).slice(a.done))if(p>=when){await pg.ev(js);a.done++;await wait(600)}
 return pg.shot(a.cam(p))}
async function frame(t){
 const a=APP.find(x=>t>=x.t-1e-6&&t<x.e-1e-6);if(!a){await film.ev(`draw(${t})`);return film.shot()}
 const shot=await appFrame(a,(t-a.t)/(a.e-a.t))
 if(!a.reveal||t>=a.t+a.reveal)return shot
 await film.ev(`reveal('data:image/jpeg;base64,${shot.toString('base64')}',${(t-a.t)/a.reveal})`);return film.shot()}
try{
 if(process.argv.includes('--gallery')){   // the share picture and launch/gallery: the landing page and the feed as they are now
  for(const [to,url,theme,gw,gh] of [['og.png','','light',1200,630],['launch/gallery/01-hero.png','','light',1270,760],['launch/gallery/02-feed.png','app.html','light',1270,760],['launch/gallery/03-feed-dark.png','app.html','dark',1270,760]]){
   const g=await page(url,{theme,signedIn:false,w:gw,h:gh,out:gw});await g.until(url?"document.querySelector('.idea')":"document.querySelector('iframe').contentDocument.querySelector('.idea')");await wait(2500)
   await g.shot(null,path.join(app,to));execFileSync('sips',['-z',String(gh),String(gw),path.join(app,to)],{stdio:'ignore'});console.log(to);await g.close()}
 }else{
  film=await page('film.html',{w:W,h:H});await film.ev('window.ready.then(()=>1)')
  const st=arg('still')
  if(st){for(const t of st.split(',').map(Number)){fs.writeFileSync(path.join(arg('out'),(V?'tall-':'')+t.toFixed(3).padStart(6,'0')+'.jpg'),await frame(t));log('frame',t)}}
  else{fs.mkdirSync(path.dirname(OUT),{recursive:true})
   const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-i',path.join(here,'music.m4a'),'-map','0:v','-map','1:a','-vf',`scale=${W}:${H}:out_color_matrix=bt709:out_range=tv,format=yuv420p`,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf','20','-c:a','aac','-b:a','160k','-t',END,'-movflags','+faststart',OUT],{stdio:['pipe','inherit','inherit']}),done=new Promise(r=>enc.on('close',r))
   const T=Date.now();for(let i=0;i<END*FPS;i++){if(!enc.stdin.write(await frame(i/FPS)))await new Promise(r=>enc.stdin.once('drain',r));if(i%(FPS*2)===0)console.log(`${i/FPS} s of film, ${Math.round((Date.now()-T)/1000)} s taken`)}
   enc.stdin.end();if(await done)throw new Error('ffmpeg failed');console.log('film ->',OUT)}}
}finally{sh.kill('SIGKILL');srv.closeAllConnections();srv.close();fs.rmSync(tmp,{recursive:true,force:true})}
