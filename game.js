(()=>{
const $=i=>document.getElementById(i),V3=THREE.Vector3,H=300,WN=['유리병','전기충격기','섬광탄','신호탄'];
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
let ws,my=0,role='c',L,G=null,seed=0,players={},keys={},yaw=0,pit=0,pos=new V3(),vy=0,stam=100,exh=false,locked=false,last=performance.now();
let resc=null,openT=0,openI=-1,atkCd=0,repT=0,sendT=0,exitT=0,lastSt='ok',msgTO=0,flash=0,swing=0,ended=false;
const colliders=[],grid=new Map(),genObjs=[],wepObjs=[],exitObjs=[];

/* ---------- 렌더러/유니폼/재질 ---------- */
const ren=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
ren.setPixelRatio(Math.min(devicePixelRatio,1.5));ren.setSize(innerWidth,innerHeight);document.body.prepend(ren.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.1,900);cam.rotation.order='YXZ';
addEventListener('resize',()=>{ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
const U={uTime:{value:0},uMoon:{value:new V3(-.35,.62,-.5).normalize()},uCamP:{value:new V3()},uLP:{value:new V3()},uLD:{value:new V3(0,0,-1)},
 uFl:{value:1},uSM:{value:null},uSMat:{value:new THREE.Matrix4()},uSMon:{value:1},uFogC:{value:new V3(.012,.02,.045)},uFogD:{value:.011},uAmb:{value:1},
 uGL:{value:[0,1,2,3,4].map(()=>new THREE.Vector4(0,-999,0,0))},uGC:{value:[0,1,2,3,4].map(()=>new V3(1,0,0))}};
const mat=(k,c,o={})=>new THREE.ShaderMaterial({uniforms:Object.assign({uCol:{value:new THREE.Color(c)}},U),defines:{KIND:k},vertexShader:VS,fragmentShader:FS,extensions:{derivatives:true},...o});
const mesh=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);return o};
const cyl=(a,b,h,s=8)=>new THREE.CylinderGeometry(a,b,h,s),box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);

/* ---------- 그림자 맵 (달빛, 플레이어 주변 140m 범위, 2048) ---------- */
const noShadow=[];
const shRT=new THREE.WebGLRenderTarget(2048,2048);shRT.depthTexture=new THREE.DepthTexture(2048,2048,THREE.UnsignedIntType);
shRT.texture.minFilter=shRT.texture.magFilter=THREE.NearestFilter;U.uSM.value=shRT.depthTexture;
const shCam=new THREE.OrthographicCamera(-70,70,70,-70,.5,260),depthMat=new THREE.MeshBasicMaterial({colorWrite:false});
function shadowPass(){
 const c=cam.position,mo=U.uMoon.value,lx=new V3(0,1,0).cross(mo).normalize(),ly=mo.clone().cross(lx),tx=140/2048;
 const dx=c.dot(lx),dy=c.dot(ly),ctr=c.clone().addScaledVector(lx,Math.round(dx/tx)*tx-dx).addScaledVector(ly,Math.round(dy/tx)*tx-dy); // 텍셀 스냅(떨림 방지)
 shCam.position.copy(ctr).addScaledVector(mo,120);shCam.up.set(0,1,0);shCam.lookAt(ctr);shCam.updateMatrixWorld();
 shCam.matrixWorldInverse.copy(shCam.matrixWorld).invert();
 U.uSMat.value.multiplyMatrices(shCam.projectionMatrix,shCam.matrixWorldInverse);
 noShadow.forEach(o=>o.visible=false);scene.overrideMaterial=depthMat;ren.setRenderTarget(shRT);ren.clear();ren.render(scene,shCam);
 ren.setRenderTarget(null);scene.overrideMaterial=null;noShadow.forEach(o=>o.visible=true)}

/* ---------- 사운드 (WebAudio 절차 생성: 바람/귀뚜라미/심장/발소리/효과음) ---------- */
const Snd=(()=>{let c,mg,nb,drone,droneG,hbT=0,stT=0,gwT=8;
 const noise=()=>{const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b};
 function init(){if(c)return;try{c=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  mg=c.createGain();mg.gain.value=.8;mg.connect(c.destination);nb=noise();
  const w=c.createBufferSource();w.buffer=nb;w.loop=true;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=380;f.Q.value=.6;
  const wg=c.createGain();wg.gain.value=.12;w.connect(f);f.connect(wg);wg.connect(mg);w.start();
  const l=c.createOscillator();l.frequency.value=.12;const lg=c.createGain();lg.gain.value=.08;l.connect(lg);lg.connect(wg.gain);l.start();
  const cr=c.createOscillator();cr.frequency.value=4300;const cg=c.createGain();cg.gain.value=.006;cr.connect(cg);cg.connect(mg);cr.start();
  const cl=c.createOscillator();cl.type='square';cl.frequency.value=13;const cl2=c.createGain();cl2.gain.value=.006;cl.connect(cl2);cl2.connect(cg.gain);cl.start();
  drone=c.createOscillator();drone.type='sawtooth';drone.frequency.value=48;const df=c.createBiquadFilter();df.type='lowpass';df.frequency.value=180;
  droneG=c.createGain();droneG.gain.value=0;drone.connect(df);df.connect(droneG);droneG.connect(mg);drone.start()}
 const tone=(f,d,type,v,f2,dest)=>{if(!c)return;const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);
  if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(dest||mg);o.start(t);o.stop(t+d+.05)};
 const burst=(d,v,fr,q,dest)=>{if(!c)return;const s=c.createBufferSource();s.buffer=nb;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=fr;f.Q.value=q;
  const g=c.createGain(),t=c.currentTime;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);g.connect(dest||mg);s.start(t,Math.random()*1.5);s.stop(t+d+.05)};
 const pan=(x,y,z)=>{const p=c.createPanner();p.panningModel='HRTF';p.refDistance=3;p.rolloffFactor=1.4;
  if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z);p.connect(mg);return p};
 const sfx=n=>{if(!c)return;
  if(n==='hook'){tone(900,.7,'sawtooth',.22,250);burst(.5,.3,1500,.8)}
  else if(n==='die'){tone(70,1.2,'sine',.6,30);burst(.8,.3,200,.5)}
  else if(n==='resc'){tone(660,.3,'sine',.2,990);setTimeout(()=>tone(990,.4,'sine',.2,1320),150)}
  else if(n==='esc'){[523,659,784].forEach((f,i)=>setTimeout(()=>tone(f,.5,'triangle',.2),i*140))}
  else if(n==='zap'){tone(1400,.3,'square',.15,90);burst(.3,.4,3000,.5)}
  else if(n==='boom'){tone(120,.7,'sine',.5,40);burst(.6,.5,800,.4)}
  else if(n==='gen'){[400,500,600,800].forEach((f,i)=>setTimeout(()=>tone(f,.25,'square',.08),i*90))}
  else if(n==='exit'){for(let i=0;i<4;i++)setTimeout(()=>tone(i%2?600:900,.35,'sawtooth',.1),i*380)}
  else if(n==='rep'){tone(95+Math.random()*20,.22,'sawtooth',.06);burst(.08,.08,2500,2)}
  else if(n==='creak'){tone(200,.5,'sawtooth',.06,110)}
  else if(n==='swing'){burst(.18,.25,1200,.7)}
  else if(n==='pick'){tone(1200,.08,'square',.08);tone(1800,.08,'square',.06)}
  else if(n==='growl'){tone(95,.9,'sawtooth',.2,55);burst(.7,.15,250,.6)}};
 const stepOther=(o,sp,dt,p,cp)=>{if(!c)return;o.stT=(o.stT||0)-dt;if(sp<1.5||o.stT>0)return;o.stT=sp>6?.3:.48;
  if(p.distanceTo(cp)<45)burst(.09,o.role==='k'?.5:.25,o.role==='k'?180:600,1,pan(p.x,.2,p.z))};
 const update=S=>{if(!c)return;const dt=S.dt,L2=c.listener,p=S.cam.position,d=S.dir;
  if(L2.positionX){L2.positionX.value=p.x;L2.positionY.value=p.y;L2.positionZ.value=p.z;L2.forwardX.value=d.x;L2.forwardY.value=d.y;L2.forwardZ.value=d.z;L2.upX.value=0;L2.upY.value=1;L2.upZ.value=0}
  else{L2.setPosition(p.x,p.y,p.z);L2.setOrientation(d.x,d.y,d.z,0,1,0)}
  droneG.gain.value=S.ter*.14;drone.frequency.value=48+S.ter*32;
  if(S.ter>.05){hbT-=dt;if(hbT<=0){hbT=1.1-S.ter*.72;const v=.25+S.ter*.5;tone(62,.14,'sine',v);setTimeout(()=>tone(55,.16,'sine',v*.8),170)}}
  if(S.moving>0){stT-=dt;if(stT<=0){stT=S.moving>5?.3:.48;burst(.07,S.moving>5?.16:.09,S.k?160:550,1)}}
  if(S.ter>.3){gwT-=dt;if(gwT<=0){gwT=6+Math.random()*7;sfx('growl')}}};
 return{init,sfx,update,stepOther}})();

/* ---------- 충돌 ---------- */
const cell=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);
function addCol(x,z,r){const c=[x,z,r],k=cell(x,z);colliders.push(c);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c)}
function collide(p,r){const cx=Math.floor(p.x/12),cz=Math.floor(p.z/12);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=grid.get((cx+i)+','+(cz+j));if(!a)continue;
  for(const c of a){const dx=p.x-c[0],dz=p.z-c[1],d=Math.hypot(dx,dz),m=c[2]+r;if(d<m&&d>1e-4){p.x=c[0]+dx/d*m;p.z=c[1]+dz/d*m}}}}

/* ---------- 월드 ---------- */
function buildWorld(){
 const gnd=mesh(new THREE.PlaneGeometry(1600,1600).rotateX(-Math.PI/2),mat(0,0x222222));scene.add(gnd);noShadow.push(gnd);
 sky=new THREE.Mesh(new THREE.SphereGeometry(700,32,16),new THREE.ShaderMaterial({uniforms:{uTime:U.uTime,uMoon:U.uMoon,uFogC:U.uFogC},vertexShader:SKY_VS,fragmentShader:SKY_FS,side:THREE.BackSide,depthWrite:false}));
 sky.renderOrder=-1;sky.frustumCulled=false;scene.add(sky);noShadow.push(sky);
 const r=rng(seed*7+1),objs=[...L.gens,...L.hooks,...L.cabs,...L.weps,...L.exits],pts=[];
 for(let i=0;i<3100;i++){let x,z;
  if(i>2600){const e=r()>.5?1:-1,t=(r()-.5)*600;x=r()>.5?e*(H-r()*14):t;z=x===t?e*(H-r()*14):t}else{x=(r()-.5)*(2*H-6);z=(r()-.5)*(2*H-6)}
  if(objs.some(o=>Math.hypot(o[0]-x,o[1]-z)<5)||Math.hypot(x,z)<10)continue;pts.push([x,z,.8+r()*.8,r()*6.28])}
 const defs=[[cyl(.32,.55,9,8).translate(0,4.5,0),mat(1,0x222222),0],[new THREE.ConeGeometry(3.4,5,9,4).translate(0,5.5,0),mat(2,0x222222),1],
  [new THREE.ConeGeometry(2.7,4.5,9,4).translate(0,8,0),mat(2,0x222222),1],[new THREE.ConeGeometry(1.9,4,9,3).translate(0,10.5,0),mat(2,0x222222),1]];
 const d=new THREE.Object3D();
 for(const[g,m]of defs){const im=new THREE.InstancedMesh(g,m,pts.length);im.frustumCulled=false;
  pts.forEach((p,i)=>{d.position.set(p[0],0,p[1]);d.rotation.set(0,p[3],0);d.scale.set(p[2],p[2]*(.9+(p[3]%1)*.3),p[2]);d.updateMatrix();im.setMatrixAt(i,d.matrix)});scene.add(im)}
 pts.forEach(p=>addCol(p[0],p[1],.5*p[2]+.1));
 // 풀 (플레이어 주변 70m 를 셰이더에서 감싸며 따라다님: 16000 인스턴스)
 {const gg=new THREE.PlaneGeometry(.1,.8,1,3).translate(0,.4,0),gr=new THREE.InstancedMesh(gg,mat(9,0x222222,{side:THREE.DoubleSide}),16000),gd=new THREE.Object3D();gr.frustumCulled=false;
  for(let i=0;i<16000;i++){gd.position.set((r()-.5)*70,0,(r()-.5)*70);gd.rotation.set(0,r()*6.28,0);gd.scale.set(1,.6+r()*.9,1);gd.updateMatrix();gr.setMatrixAt(i,gd.matrix)}
  scene.add(gr);noShadow.push(gr)}
 // 발전기
 L.gens.forEach((q,i)=>{const g=new THREE.Group(),m=mat(3,0x55603a),lm=mat(7,0xff2200);
  g.add(mesh(box(2,1.4,1.2),m,0,.7,0),mesh(box(1.4,.5,.9),m,0,1.65,0),mesh(cyl(.35,.35,1.1,12),mat(3,0x3a4a30),-.5,2.3,0),mesh(cyl(.12,.12,1.6,8),mat(3,0x333333),.7,2.2,.3),mesh(box(.5,.2,.05),lm,.5,1.1,.62));
  g.position.set(q[0],0,q[1]);scene.add(g);addCol(q[0],q[1],1.4);genObjs.push({lm,q});});
 // 캐비넷
 L.cabs.forEach(c=>{const g=new THREE.Group();g.add(mesh(box(.9,2.1,.75),mat(6,0x3a2a1c),0,1.05,0));
  for(let k=0;k<4;k++)g.add(mesh(box(.6,.04,.02),mat(3,0x111111),0,1.5+k*.12,.38));g.add(mesh(box(.04,.3,.04),mat(3,0x777777),.3,1.1,.4));
  g.rotation.y=c[2];g.position.set(c[0],0,c[1]);scene.add(g);addCol(c[0],c[1],.6)});
 // 거치대(고리)
 L.hooks.forEach(h=>{const g=new THREE.Group(),m=mat(3,0x3a3a3a);g.add(mesh(cyl(.08,.1,3.4,8),m,0,1.7,0),mesh(cyl(.05,.05,1.1,6).rotateX(Math.PI/2),m,0,3.3,.5),
  mesh(new THREE.ConeGeometry(.09,.5,8),mat(3,0x6a2a1a),0,3.5,1.0),mesh(cyl(.3,.4,.2,8),m,0,.1,0));g.position.set(h[0],0,h[1]);scene.add(g);addCol(h[0],h[1],.5)});
 // 무기
 const wc=[0x66ff99,0x66aaff,0xffffaa,0xff5533];
 L.weps.forEach(w=>{const g=new THREE.Group();g.add(mesh(box(.3,.3,.3),mat(3,0x555555),0,0,0),mesh(new THREE.SphereGeometry(.12,10,8),mat(7,wc[w[2]]),0,.25,0),mesh(cyl(.02,.02,3,5),mat(7,wc[w[2]]),0,1.5,0));
  g.position.set(w[0],.5,w[1]);scene.add(g);wepObjs.push(g)});
 // 탈출구
 L.exits.forEach(e=>{const g=new THREE.Group(),m=mat(3,0x333333),pm=mat(7,0xff1100);
  g.add(mesh(box(.8,6,.8),m,-3.5,3,0),mesh(box(.8,6,.8),m,3.5,3,0),mesh(box(8,.8,.8),m,0,6.2,0),mesh(box(6,.5,.15),pm,0,5.4,0));
  g.position.set(e[0],0,e[1]);g.lookAt(0,0,0);scene.add(g);exitObjs.push(pm);addCol(e[0]-3.5,e[1],.5);addCol(e[0]+3.5,e[1],.5)});
}
let sky;

/* ---------- 아바타 ---------- */
function limb(g,x,y,len,r,m){const p=new THREE.Group();p.add(mesh(cyl(r,r*.85,len,8),m,0,-len/2,0));p.position.set(x,y,0);g.add(p);return p}
function mkHuman(col){const g=new THREE.Group(),c=mat(5,col);
 g.add(mesh(cyl(.22,.2,.65,10),c,0,1.1,0),mesh(new THREE.SphereGeometry(.15,14,12),mat(8,0xd9b08c),0,1.62,0),mesh(box(.3,.4,.15),mat(5,0x2a2a2a),0,1.12,-.2));
 g.L=[limb(g,-.11,.78,.78,.09,mat(5,0x1c2230)),limb(g,.11,.78,.78,.09,mat(5,0x1c2230))];g.A=[limb(g,-.3,1.4,.62,.07,c),limb(g,.3,1.4,.62,.07,c)];return g}
function mkMonster(){const g=new THREE.Group(),sk=mat(4,0x8d8f86),bo=mat(8,0xcfc8b0),ey=mat(7,0xff1208);
 const t=mesh(cyl(.3,.22,.9,10),sk,0,1.55,0);t.rotation.x=.3;g.add(t);
 g.add(mesh(cyl(.34,.75,1.5,12).clone(),mat(5,0x09090c,{side:THREE.DoubleSide}),0,1.3,-.05));
 const hd=mesh(new THREE.SphereGeometry(.22,16,14),sk,0,2.3,.18);hd.scale.set(.9,1.35,1);g.add(hd);
 for(const s of[-1,1]){const hn=mesh(new THREE.ConeGeometry(.05,.5,6),bo,s*.16,2.62,.1);hn.rotation.z=-s*.35;g.add(hn);g.add(mesh(new THREE.SphereGeometry(.04,8,6),ey,s*.08,2.34,.38))}
 g.L=[limb(g,-.15,.95,1.0,.1,sk),limb(g,.15,.95,1.0,.1,sk)];
 g.A=[-1,1].map(s=>{const a=limb(g,s*.42,1.95,1.5,.07,sk);for(let k=-1;k<=1;k++)a.add(mesh(new THREE.ConeGeometry(.02,.3,5),bo,k*.04,-1.6,0));return a});
 g.scale.setScalar(1.1);return g}
const cols=[0x7a2b2b,0x2b5a7a,0x3a6a3a,0x8a7a2a];
function anim(a,sp,t){const w=Math.min(sp,8)/8,s=Math.sin(t*9)*w*.8;a.L[0].rotation.x=s;a.L[1].rotation.x=-s;a.A[0].rotation.x=-s*.7;a.A[1].rotation.x=s*.7}

/* ---------- 네트워크 ---------- */
const send=o=>ws&&ws.readyState===1&&ws.send(JSON.stringify(o));
$('btn').onclick=()=>{Snd.init();$('btn').style.display='none';$('cx').style.display='inline-block';$('qtxt').textContent='서버에 연결 중... (무료 서버는 깨어나는 데 30초쯤 걸릴 수 있어요)';
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host);
 ws.onopen=()=>send({t:'join'});ws.onmessage=e=>on(JSON.parse(e.data));ws.onclose=()=>{if(G&&!ended)toast('연결이 끊겼습니다',99999);else if(!G){$('btn').style.display='';$('cx').style.display='none';$('qtxt').textContent='연결이 끊겼습니다. 다시 시도하세요.'}}};
$('cx').onclick=()=>{send({t:'cancel'});if(ws)ws.close();$('qtxt').textContent='매칭을 취소했습니다.'};
function toast(t,ms=2500){const m=$('msg');m.textContent=t;m.style.opacity=1;clearTimeout(msgTO);msgTO=setTimeout(()=>m.style.opacity=0,ms)}
function on(d){
 if(d.t==='q')$('qtxt').textContent=d.left<0?`매칭 대기 중... ${d.n}/4명 (최소 2명이 모이면 시작해요. 친구에게 주소를 공유하세요!)`:`${d.n}/4명 매칭됨 · ${d.left}초 뒤 시작 (4명이 되면 즉시 시작)`;
 else if(d.t==='start'){my=d.id;role=d.role;L=d.L;seed=d.seed;pos.set(d.sp[0],0,d.sp[2]);G={T:0,gens:[0,0,0,0,0],eo:false,w:[],c:[],pl:{}};
  $('menu').style.display='none';$('cx').style.display='none';buildWorld();
  d.pl.forEach((p,i)=>{if(p.id===my)return;const m=p.role==='k'?mkMonster():mkHuman(cols[i%4]);scene.add(m);players[p.id]={m,role:p.role,tp:new V3(),ry:0,st:'ok',prev:new V3()}});
  U.uAmb.value=role==='k'?2.2:1;U.uFl.value=role==='k'?0:1;
  toast(role==='k'?'당신은 괴물입니다. 35초 뒤 사냥이 시작됩니다':'당신은 시민입니다. 숨거나 발전기를 찾으세요!',5000);
  document.body.addEventListener('click',()=>{if(!locked)ren.domElement.requestPointerLock()});}
 else if(d.t==='s'&&G){d.g.forEach((v,i)=>{if(v>=1&&G.gens[i]<1)Snd.sfx('gen')});if(d.eo&&!G.eo)Snd.sfx('exit');G.T=d.T;G.gens=d.g;G.eo=d.eo;G.w=d.w;G.c=d.c;
  d.pl.forEach(p=>{G.pl[p.id]=p;const o=players[p.id];if(o){o.tp.set(p.x,p.y,p.z);o.ry=p.ry;o.st=p.st}});}
 else if(d.t==='fx'){
  if(['hook','die','resc','esc'].includes(d.k))Snd.sfx(d.k);
  if(d.k==='hook')toast(d.id===my?'거치대에 걸렸다!':'누군가 거치대에 걸렸다!');
  if(d.k==='die')toast(d.id===my?'당신은 죽었습니다 ('+d.why+')':'시민 한 명이 죽었다');
  if(d.k==='resc')toast(d.id===my?'구출되었다!':'팀원이 구출되었다');
  if(d.k==='esc')toast(d.id===my?'탈출 성공!':'시민이 탈출했다');
  if(d.k==='use'){Snd.sfx(d.w===2?'boom':d.w===1?'zap':'pick');toast(d.ok?`${d.nm} 명중! 괴물이 ${d.dur}초 기절`:`${d.nm} 빗나감`);if(d.w===2&&d.ok&&role==='k')flash=1.5}}
 else if(d.t==='end'){ended=true;document.exitPointerLock();$('end').style.display='flex';
  $('etxt').innerHTML=(d.win?'🌕 승리!':'💀 패배')+`<br><small>탈출 ${d.esc}명 · 사망 ${d.dead}명</small>`}}

/* ---------- 입력 ---------- */
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===ren.domElement);
document.addEventListener('mousemove',e=>{if(!locked)return;yaw-=e.movementX*.0022;pit=Math.max(-1.4,Math.min(1.4,pit-e.movementY*.0022))});
addEventListener('keydown',e=>{if(e.repeat)return;keys[e.code]=true;if(!G)return;
 if(e.code==='KeyF'&&role==='c')U.uFl.value=U.uFl.value?0:1;
 if(e.code==='KeyG'){U.uSMon.value=U.uSMon.value?0:1;toast('그림자 '+(U.uSMon.value?'켜짐':'꺼짐 (성능 모드)'),1200)}
 if(resc&&(e.code==='Space'||e.code==='KeyE')){rescHit();return}
 if(e.code==='KeyE')tapAct()});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('mousedown',()=>{if(!G||!locked||ended)return;if(resc){rescHit();return}
 const me=G.pl[my]||{};if(me.st!=='ok')return;
 if(role==='k'){if(atkCd>0||G.T<35||me.stun>0)return;atkCd=1.4;swing=.25;Snd.sfx('swing');let b=null,bd=3.4;
  for(const id in players){const o=players[id];if(o.role==='k'||o.st!=='ok')continue;const dx=o.tp.x-pos.x,dz=o.tp.z-pos.z,d=Math.hypot(dx,dz);
   if(d<bd&&(dx*-Math.sin(yaw)+dz*-Math.cos(yaw))/d>.2){bd=d;b=+id}}
  if(b)send({t:'hit',id:b})}
 else if(me.w>=0)send({t:'use'})});

/* ---------- 상호작용 ---------- */
const near=(arr,r)=>{let b=-1,bd=r;arr.forEach((a,i)=>{if(!a)return;const d=Math.hypot(a[0]-pos.x,a[1]-pos.z);if(d<bd){bd=d;b=i}});return b};
function findInt(me){
 if(me.st==='cab')return{k:'uncab',t:'E: 캐비넷에서 나가기'};if(me.st!=='ok'||resc)return null;
 if(role==='k'){const c=near(L.cabs,2.8);return c>=0?{k:'kcab',i:c,t:'E 꾹: 캐비넷 열기 (2초)'}:null}
 for(const id in G.pl){const o=G.pl[id];if(+id!==my&&o.st==='hook'){const h=L.hooks[o.hi];if(h&&Math.hypot(h[0]-pos.x,h[1]-pos.z)<3.4)return{k:'resc',id:+id,t:'E: 팀원 구출'}}}
 const w=near(L.weps.map((w,i)=>G.w[i]?null:w),2.8);if(w>=0&&me.w<0)return{k:'pick',i:w,t:`E: ${WN[L.weps[w][2]]} 줍기`};
 const c=near(L.cabs.map((c,i)=>G.c[i]?null:c),2.5);if(c>=0)return{k:'cab',i:c,t:'E: 캐비넷에 숨기'};
 const g=near(L.gens.map((q,i)=>G.gens[i]>=1?null:q),4);if(g>=0)return{k:'gen',i:g,t:`E 꾹: 발전기 수리 (${Math.round(G.gens[g]*100)}%)`};
 return null}
function tapAct(){const me=G.pl[my]||{};const it=findInt(me);if(!it)return;
 if(it.k==='uncab')send({t:'cab',i:me.ci,on:false});
 else if(it.k==='cab'){Snd.sfx('creak');send({t:'cab',i:it.i,on:true})}
 else if(it.k==='pick'){Snd.sfx('pick');send({t:'pick',i:it.i})}
 else if(it.k==='resc'){resc={id:it.id,x:0,d:1,cool:0};$('rg').style.display='block'}}
function rescHit(){if(resc.cool>0)return;if(Math.abs(resc.x-.5)<.12+.0){send({t:'resc',id:resc.id});endResc()}else{resc.cool=.8;toast('타이밍이 맞지 않았다!',700)}}
function endResc(){resc=null;$('rg').style.display='none'}

/* ---------- 미니맵 ---------- */
const mc=$('mini').getContext('2d');
function mini(me){const R=85,sc=R/110;mc.clearRect(0,0,170,170);mc.save();mc.beginPath();mc.arc(R,R,R-2,0,7);mc.clip();mc.fillStyle='rgba(5,10,20,.85)';mc.fillRect(0,0,170,170);
 const f=[-Math.sin(yaw),-Math.cos(yaw)],r=[Math.cos(yaw),-Math.sin(yaw)];
 const pt=(x,z)=>{const dx=x-pos.x,dz=z-pos.z;let sx=dx*r[0]+dz*r[1],sy=-(dx*f[0]+dz*f[1]);const d=Math.hypot(sx,sy),m=(R-8)/sc;let o=false;if(d>m){sx*=m/d;sy*=m/d;o=true}return[R+sx*sc,R+sy*sc,o]};
 const dot=(x,z,c,s,edge)=>{const p=pt(x,z);if(p[2]&&!edge)return;mc.fillStyle=c;mc.beginPath();mc.arc(p[0],p[1],s,0,7);mc.fill()};
 L.hooks.forEach(h=>dot(h[0],h[1],'#e33',4));
 L.gens.forEach((q,i)=>dot(q[0],q[1],G.gens[i]>=1?'#4f8':G.gens[i]>0?'#fc3':'#f94',5,true));
 L.exits.forEach(e=>dot(e[0],e[1],G.eo?'#4ff':'#668',5,true));
 if(role==='c')for(const id in players){const o=players[id];if(o.role==='c'&&o.st!=='dead'&&o.st!=='esc')dot(o.tp.x,o.tp.z,'#9cf',3)}
 mc.fillStyle='#fff';mc.beginPath();mc.moveTo(R,R-7);mc.lineTo(R-5,R+5);mc.lineTo(R+5,R+5);mc.fill();mc.restore()}

/* ---------- 메인 루프 ---------- */
function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;if(!G)return;
 const t=now/1000;U.uTime.value=t;const me=G.pl[my]||{st:'ok',stun:0,w:-1},k=role==='k';
 if(me.st==='ok'&&lastSt==='hook'){pos.x+=1.8}lastSt=me.st;
 atkCd-=dt;swing-=dt;flash=Math.max(0,flash-dt);
 const canMove=me.st==='ok'&&!resc&&!(k&&(G.T<35||me.stun>0))&&!ended;let moving=0;
 if(canMove){const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  if(f||s){let dx=-Math.sin(yaw)*f+Math.cos(yaw)*s,dz=-Math.cos(yaw)*f-Math.sin(yaw)*s;const l=Math.hypot(dx,dz);dx/=l;dz/=l;
   const run=!k&&keys.ShiftLeft&&!exh&&stam>0;let sp=k?6.6:(run?7.2:4.2);if(run)stam=Math.max(0,stam-22*dt);if(stam<=0)exh=true;
   pos.x+=dx*sp*dt;pos.z+=dz*sp*dt;moving=sp;collide(pos,.45)}
  if(!keys.ShiftLeft||!(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD)){stam=Math.min(100,stam+12*dt);if(stam>30)exh=false}
  if(!k&&keys.Space&&pos.y<=.001)vy=7.5;
  pos.x=Math.max(-H+1,Math.min(H-1,pos.x));pos.z=Math.max(-H+1,Math.min(H-1,pos.z))}
 vy-=22*dt;pos.y+=vy*dt;if(pos.y<0){pos.y=0;vy=0}
 // 카메라
 let eye=k?2.2:1.65,cx=pos.x,cy=pos.y,cz=pos.z;
 if(me.st==='hook'){const h=L.hooks[me.hi];if(h){cx=h[0];cz=h[1]+.6;cy=0;eye=2.3}}
 if(me.st==='cab'){const c=L.cabs[me.ci];if(c){cx=c[0];cz=c[1];cy=0;eye=1.6}}
 const dead=me.st==='dead'||me.st==='esc';
 if(dead){const o=Object.values(players).find(o=>o.st!=='dead'&&o.st!=='esc'&&o.role==='c')||Object.values(players)[0];if(o){cx=o.tp.x;cz=o.tp.z-2;cy=o.tp.y+.5;eye=1.7}}
 cam.position.set(cx,cy+eye+(moving?Math.sin(t*(moving>5?12:8))*.035:0),cz);cam.rotation.set(pit,yaw,0);
 // 공포 반경
 let ter=0;const ko=Object.values(players).find(o=>o.role==='k');
 if(!k&&ko&&G.T>35){const d=cam.position.distanceTo(ko.tp);ter=Math.max(0,1-d/38);cam.position.x+=(Math.random()-.5)*ter*.06;cam.position.y+=(Math.random()-.5)*ter*.06}
 $('terror').style.opacity=ter*.8+(me.st==='hook'?.35:0);$('flash').style.opacity=Math.min(1,flash);
 cam.updateMatrixWorld();sky.position.copy(cam.position);
 const dir=new V3();cam.getWorldDirection(dir);U.uCamP.value.copy(cam.position);U.uLP.value.copy(cam.position).add(new V3(0,-.2,0));U.uLD.value.copy(dir);Snd.update({dt,ter,moving,k,cam,dir});
 // 아바타
 for(const id in players){const o=players[id],s=o.m;const hide=o.st==='dead'||o.st==='esc'||o.st==='cab';s.visible=!hide;if(hide)continue;
  const tgt=o.st==='hook'?L.hooks[G.pl[id]?.hi]:null;
  if(tgt){s.position.set(tgt[0],.9,tgt[1]+.6);s.rotation.set(0,Math.PI,0);s.L.forEach(l=>l.rotation.x=.1);s.A.forEach(a=>a.rotation.x=Math.PI-.3)}
  else{o.prev.copy(s.position);s.position.lerp(o.tp,.35);const sp=s.position.distanceTo(o.prev)/dt;s.rotation.y=o.ry;anim(s,sp,t);Snd.stepOther(o,sp,dt,s.position,cam.position);
   if(o.role==='k'&&(G.pl[id]?.stun>0)){s.rotation.z=Math.sin(t*20)*.1}else s.rotation.z=0}}
 // 상호작용
 const it=findInt(me);let pr=it?it.t:'';
 if(!dead&&keys.KeyE&&it){
  if(it.k==='gen'){repT-=dt;if(repT<=0){repT=.2;Snd.sfx('rep');send({t:'rep',i:it.i})}pr='발전기 수리 중... '+Math.round(G.gens[it.i]*100)+'%'}
  if(it.k==='kcab'){if(openI!==it.i){openI=it.i;openT=0;send({t:'openS',i:it.i});Snd.sfx('creak')}openT+=dt;pr=`캐비넷 여는 중... ${openT.toFixed(1)}s`;if(openT>=2){send({t:'open',i:it.i});openI=-1;openT=0;keys.KeyE=false}}
 }else{openI=-1;openT=0}
 if(me.st==='hook')pr=`거치대에 매달림! 남은 시간 ${Math.max(0,Math.ceil(120-me.hT))}초`;
 if(me.stun>0)pr=`기절! ${me.stun.toFixed(1)}s`;
 $('prompt').textContent=pr;
 if(resc){resc.cool-=dt;resc.x+=resc.d*dt*.9;if(resc.x>1){resc.x=1;resc.d=-1}if(resc.x<0){resc.x=0;resc.d=1}$('rm').style.left=resc.x*100+'%';
  const o=G.pl[resc.id],h=o&&L.hooks[o.hi];if(!o||o.st!=='hook'||Math.hypot(h[0]-pos.x,h[1]-pos.z)>4)endResc()}
 // 탈출구 자동 탈출
 if(!k&&G.eo&&me.st==='ok'){exitT-=dt;if(exitT<=0){exitT=.5;send({t:'exit'})}}
 // 위치 전송
 sendT-=dt;if(sendT<=0){sendT=.05;send({t:'p',p:[pos.x,pos.y,pos.z],ry:yaw})}
 // 오브젝트 연출
 genObjs.forEach((g,i)=>{const p=G.gens[i],done=p>=1;g.lm.uniforms.uCol.value.setHex(done?0x22ff55:p>0?(Math.sin(t*8)>0?0xffcc22:0x553300):0xff2200);
  U.uGL.value[i].set(g.q[0],2.5,g.q[1],done?1.2:p>0?.6:.35);U.uGC.value[i].set(done?.1:1,done?1:p>0?.7:.1,done?.3:.05)});
 wepObjs.forEach((w,i)=>{w.visible=!G.w[i];w.position.y=.6+Math.sin(t*2+i)*.12;w.rotation.y=t})
 exitObjs.forEach(m=>m.uniforms.uCol.value.setHex(G.eo?0x22ff88:0xff1100));
 // HUD
 const rem=Math.max(0,300-G.T);$('time').textContent=`${Math.floor(rem/60)}:${String(Math.floor(rem%60)).padStart(2,'0')}`;
 const n=G.gens.filter(x=>x>=1).length,pct=Math.round(G.gens.reduce((a,b)=>a+b,0)/5*100);
 $('prog').textContent=`진행도 ${pct}% · 발전기 ${n}/5`+(G.eo?' · 탈출구 개방!':'');$('bar').style.width=pct+'%';
 $('stam').style.display=k?'none':'block';$('stam').firstChild.style.width=stam+'%';$('stam').firstChild.style.background=exh?'#c55':'#7fd';
 $('wep').textContent=!k&&me.w>=0?`무기: ${WN[me.w]} (클릭으로 사용)`:'';
 $('info').textContent=!k&&me.hc>0?'⚠ 한 번 거치대에 걸렸습니다. 다시 걸리면 즉사!':'';
 if(G.T<35){$('info').textContent=(k?'출발까지 ':'괴물 출발까지 ')+Math.ceil(35-G.T)+'초'+(k?'':' — 숨으세요!')}
 mini(me);
 if(U.uSMon.value)shadowPass();
 ren.render(scene,cam)}
requestAnimationFrame(loop);
})();
