const express=require('express'),http=require('http'),{WebSocketServer}=require('ws');
const fs=require('fs'),path=require('path'),app=express();
// public 폴더가 있으면 거기서, 없으면(파일이 루트에 올라간 경우) 루트에서 index.html/game.js/shaders.js 를 찾아 제공
const pub=path.join(__dirname,'public'),root=fs.existsSync(path.join(pub,'index.html'))?pub:__dirname;
if(root===pub)app.use(express.static(pub));
else['game.js','shaders.js'].forEach(f=>app.get('/'+f,(q,r)=>r.sendFile(path.join(root,f))));
app.get('/',(q,r)=>{const f=path.join(root,'index.html');
  if(fs.existsSync(f))r.sendFile(f);
  else r.status(500).send('index.html 을 찾을 수 없습니다. GitHub 저장소에 public 폴더(index.html, game.js, shaders.js)가 올라갔는지 확인하세요. 서버가 본 파일: '+fs.readdirSync(__dirname).join(', '))});
const srv=http.createServer(app),wss=new WebSocketServer({server:srv});
const S=600,H=300,WN=[['유리병',3,10],['전기충격기',5,5],['섬광탄',4,18],['신호탄',4,22]];
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ld=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);          // layout-layout
const pd=(q,p)=>Math.hypot(q[0]-p[0],q[1]-p[2]);           // layout-player
const pp=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);           // player-player

function layout(seed){
  const r=rng(seed),L={gens:[],hooks:[],cabs:[],weps:[],exits:[]};
  const pick=(list,min,m=60)=>{for(let k=0;k<400;k++){const p=[Math.round((r()-.5)*(S-2*m)),Math.round((r()-.5)*(S-2*m))];if(list.every(q=>ld(q,p)>min))return p}return[Math.round((r()-.5)*400),Math.round((r()-.5)*400)]};
  for(let i=0;i<5;i++)L.gens.push(pick(L.gens,150));            // 발전기는 서로 150m 이상 떨어짐
  for(let i=0;i<3;i++)L.hooks.push(pick(L.hooks,130,80));
  for(let i=0;i<48;i++){const p=pick([],0,30);L.cabs.push([p[0],p[1],+(r()*6.28).toFixed(2)])}
  for(let i=0;i<16;i++){const p=pick([],0,30);L.weps.push([p[0],p[1],i%4])}
  L.exits=[[-H+22,Math.round((r()-.5)*300)],[H-22,Math.round((r()-.5)*300)]];
  return L;
}
let queue=[],qStart=0,nid=1;const games=new Set();
const send=(ws,o)=>{if(ws.readyState===1)ws.send(JSON.stringify(o))};
const bcast=(g,o)=>g.pl.forEach(v=>send(v.ws,o));

wss.on('connection',ws=>{ws.id=nid++;
  ws.on('message',m=>{let d;try{d=JSON.parse(m)}catch{return}try{handle(ws,d)}catch(e){console.error(e)}});
  ws.on('close',()=>leave(ws));});

function start(list){
  const seed=(Math.random()*1e9)|0,L=layout(seed),ki=Math.floor(Math.random()*list.length);
  const g={L,t0:Date.now(),gens:[0,0,0,0,0],ho:[0,0,0],cab:Array(48).fill(0),wt:Array(16).fill(0),eo:false,over:false,pl:[]};
  const ka=Math.random()*6.28;
  list.forEach((ws,i)=>{
    const k=i===ki,a=i*1.57+Math.random();
    const v={ws,id:ws.id,role:k?'k':'c',p:k?[Math.cos(ka)*190,0,Math.sin(ka)*190]:[Math.cos(a)*18,0,Math.sin(a)*18],ry:0,st:'ok',hc:0,hT:0,hi:-1,w:-1,stun:0,ci:-1,openI:-1,openS:0,rep:0,alive:true};
    ws.g=g;ws.pl=v;g.pl.push(v);
  });
  games.add(g);
  g.pl.forEach(v=>send(v.ws,{t:'start',id:v.id,seed,L,role:v.role,pl:g.pl.map(x=>({id:x.id,role:x.role})),sp:v.p}));
}
function free(g,v){if(v.st==='hook'&&v.hi>=0)g.ho[v.hi]--;if(v.st==='cab'&&v.ci>=0)g.cab[v.ci]=0;v.hi=-1;}
function hook(g,v){
  free(g,v);v.hc++;
  if(v.hc>=2){v.st='dead';bcast(g,{t:'fx',k:'die',id:v.id,why:'두 번째 거치대'});return}
  let b=0,bs=1e9;g.L.hooks.forEach((h,i)=>{const s=g.ho[i]*1e4+pd(h,v.p);if(s<bs){bs=s;b=i}});
  g.ho[b]++;v.st='hook';v.hi=b;v.hT=0;v.p=[g.L.hooks[b][0],0,g.L.hooks[b][1]+.6];
  bcast(g,{t:'fx',k:'hook',id:v.id});
}
function handle(ws,d){
  if(d.t==='join'){if((!ws.g||ws.g.over)&&!queue.includes(ws)){ws.g=null;ws.pl=null;queue.push(ws)}return}
  if(d.t==='cancel'){queue=queue.filter(w=>w!==ws);return}
  const g=ws.g,p=ws.pl;if(!g||g.over||!p)return;
  const now=Date.now(),T=(now-g.t0)/1000,L=g.L,K=p.role==='k';
  switch(d.t){
    case'p':if(p.st==='ok'&&Array.isArray(d.p)&&d.p.length===3&&d.p.every(Number.isFinite)){
      p.p=[Math.max(-H,Math.min(H,d.p[0])),Math.max(0,Math.min(5,d.p[1])),Math.max(-H,Math.min(H,d.p[2]))];p.ry=+d.ry||0}break;
    case'rep':{if(K||p.st!=='ok')break;const i=d.i|0,q=L.gens[i];if(!q||g.gens[i]>=1||pd(q,p.p)>4.5)break;
      const dt=Math.min(.35,(now-p.rep)/1000);p.rep=now;g.gens[i]=Math.min(1,g.gens[i]+dt/25);break}   // 1명 기준 25초
    case'hit':{if(!K||T<35||p.stun>now)break;const v=g.pl.find(x=>x.id===d.id);
      if(!v||v.role==='k'||v.st!=='ok'||pp(v.p,p.p)>4.2)break;hook(g,v);break}
    case'openS':p.openI=d.i|0;p.openS=now;break;
    case'open':{const i=d.i|0;if(!K||T<35||p.stun>now||p.openI!==i||now-p.openS<1800)break;
      const c=L.cabs[i];if(!c||pd(c,p.p)>3.6)break;const oc=g.cab[i];
      if(oc>0){const v=g.pl.find(x=>x.id===oc);if(v&&v.st==='cab')hook(g,v)}p.openI=-1;break}
    case'cab':{if(K)break;const i=d.i|0,c=L.cabs[i];if(!c)break;
      if(d.on){if(p.st==='ok'&&!g.cab[i]&&pd(c,p.p)<3.3){g.cab[i]=p.id;p.st='cab';p.ci=i}}
      else if(p.st==='cab'&&p.ci===i){g.cab[i]=0;p.st='ok';p.p=[c[0]+Math.sin(c[2])*1.4,0,c[1]+Math.cos(c[2])*1.4]}break}
    case'resc':{if(K||p.st!=='ok')break;const v=g.pl.find(x=>x.id===d.id);if(!v||v.st!=='hook')break;
      const h=L.hooks[v.hi];if(pd(h,p.p)>4.2)break;free(g,v);v.st='ok';v.p=[h[0]+1.8,0,h[1]];
      bcast(g,{t:'fx',k:'resc',id:v.id,by:p.id});break}
    case'pick':{if(K||p.st!=='ok'||p.w>=0)break;const i=d.i|0,w=L.weps[i];if(!w||g.wt[i]||pd(w,p.p)>3.6)break;g.wt[i]=1;p.w=w[2];break}
    case'use':{if(K||p.st!=='ok'||p.w<0)break;const k=g.pl.find(x=>x.role==='k');if(!k)break;
      const[nm,dur,rg]=WN[p.w];p.w=-1;
      const dx=k.p[0]-p.p[0],dz=k.p[2]-p.p[2],dd=Math.hypot(dx,dz),fx=-Math.sin(p.ry),fz=-Math.cos(p.ry);let ok=false;
      if(k.st==='ok'&&T>=35&&dd<rg&&k.stun+3000<now&&(dd<2||(dx*fx+dz*fz)/dd>.85)){k.stun=now+dur*1000;ok=true}
      bcast(g,{t:'fx',k:'use',who:p.id,nm,ok,dur,w:WN.findIndex(x=>x[0]===nm)});break}
    case'exit':{if(K||p.st!=='ok'||!g.eo)break;if(L.exits.some(e=>pd(e,p.p)<7)){p.st='esc';bcast(g,{t:'fx',k:'esc',id:p.id})}break}
  }
}
function end(g){
  if(g.over)return;g.over=true;
  const cs=g.pl.filter(x=>x.role==='c'),esc=cs.filter(x=>x.st==='esc').length;
  g.pl.forEach(v=>send(v.ws,{t:'end',esc,dead:cs.filter(x=>x.st==='dead').length,
    win:v.role==='k'?esc===0:v.st==='esc'}));
  setTimeout(()=>{games.delete(g);g.pl.forEach(v=>{v.ws.g=null;v.ws.pl=null})},15000);
}
function leave(ws){
  queue=queue.filter(w=>w!==ws);const g=ws.g,v=ws.pl;if(!g||!v)return;
  free(g,v);v.alive=false;if(v.role==='c'&&v.st!=='esc')v.st='dead';
  if(!g.pl.some(x=>x.ws.readyState===1))g.over=true;
}
setInterval(()=>{
  for(const g of games){if(g.over)continue;
    const now=Date.now(),T=(now-g.t0)/1000;
    for(const v of g.pl)if(v.st==='hook'){v.hT+=.05;if(v.hT>=120){free(g,v);v.st='dead';bcast(g,{t:'fx',k:'die',id:v.id,why:'2분이 지났다'})}}
    g.eo=g.gens.every(x=>x>=1);
    const live=g.pl.filter(x=>x.role==='c'&&['ok','hook','cab'].includes(x.st));
    const k=g.pl.find(x=>x.role==='k');
    if(T>=300||!live.length||!k||!k.alive){end(g);continue}
    bcast(g,{t:'s',T,g:g.gens.map(x=>+x.toFixed(3)),eo:g.eo,w:g.wt,c:g.cab,
      pl:g.pl.map(v=>({id:v.id,x:v.p[0],y:v.p[1],z:v.p[2],ry:v.ry,st:v.st,hc:v.hc,hT:v.hT,hi:v.hi,ci:v.ci,w:v.w,stun:Math.max(0,(v.stun-now)/1000)}))});
  }
},50);
// 매칭: 4명이 모이면 즉시 시작. 2~3명이면 2명이 모인 시점부터 15초 카운트다운 후 시작. (1명은 시작 불가: 술래/시민이 필요)
const MIN=2,WAIT=15;
setInterval(()=>{
  queue=queue.filter(w=>w.readyState===1);
  if(queue.length<MIN)qStart=0;else if(!qStart)qStart=Date.now();
  const left=qStart?Math.max(0,WAIT-Math.floor((Date.now()-qStart)/1000)):-1;
  queue.forEach(w=>send(w,{t:'q',n:queue.length,left}));
  if(queue.length>=4||(qStart&&Date.now()-qStart>=WAIT*1000)){start(queue.splice(0,4));qStart=queue.length>=MIN?Date.now():0}
},1000);
setInterval(()=>wss.clients.forEach(w=>{if(w.readyState===1)w.ping()}),25000); // Render 유휴 연결 끊김 방지
srv.listen(process.env.PORT||3000,()=>console.log('listening'));
