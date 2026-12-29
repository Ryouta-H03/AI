// ===== 姿: 写真のアオミノウミウシを three.js で再現。window.moco.mode / mood を書き換えると動きが変わる =====
window.moco={mode:'idle',mood:'calm',level:0,pet(){}}; // level: 今鳴っている声の大きさ(0〜1)
try{
const M=window.moco,cv=document.getElementById('c'),T=THREE,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true});
const scene=new T.Scene(),cam=new T.PerspectiveCamera(26,1,.1,60);
scene.add(new T.HemisphereLight(0xffffff,0xa8c8ff,2.6));
const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(-2,3,5);scene.add(sun);
// 写真上の寸法(px)で形を書く。a=しっぽの先から頭への距離、p=体の中心から右への距離
const S=400,X=p=>p/S,Y=a=>(a-750)/S;let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// 束ごとの [前向きの角度(度), 長さ(px)]。写真の先端の位置を測ったもの
const CL=[
 {a:1072,p:-255,root:44,f:[[90,190],[76,228],[59,268],[42,305],[17,425],[-31,560],[-56,455],[-69,360],[-80,269],[-92,214],[-103,170]]},
 {a:1061,p:280,root:44,f:[[92,150],[75,198],[57,250],[39,310],[18,425],[-10,445],[-38,375],[-57,285],[-71,240],[-85,185],[-99,146]]},
 {a:653,p:-105,root:24,f:[[52,90],[28,143],[8,216],[-8,291],[-20,392],[-33,505],[-56,285],[-71,160]]},
 {a:639,p:130,root:24,f:[[45,100],[24,160],[6,228],[-11,329],[-23,430],[-36,565],[-58,315],[-73,165]]},
 {a:437,p:-62,root:12,f:[[35,65],[0,95],[-28,160],[-50,275],[-72,120]]},
 {a:422,p:66,root:12,f:[[40,74],[2,105],[-25,199],[-47,304],[-72,105]]}];
// --- 胴体と腕: 丸い形をなめらかに融合させて1つの面にする ---
const prim=[],cap=(a1,p1,r1,a2,p2,r2)=>prim.push([X(p1),Y(a1),r1/S,X(p2),Y(a2),r2/S]);
const TR=[[8,11],[60,21],[130,31],[220,42],[330,53],[550,66],[800,88],[1000,112],[1150,88],[1260,76],[1330,74]];
for(let i=1;i<TR.length;i++)cap(TR[i-1][0],0,TR[i-1][1],TR[i][0],0,TR[i][1]);prim.forEach(q=>q.t=1);
cap(1322,-66,42,1322,66,42);cap(1412,-10,62,1418,10,62);
CL.forEach((c,i)=>{const s=Math.sign(c.p),b=i<2?[1015,34,92,66]:i<4?[665,16,46,36]:[450,10,30,20];cap(b[0],s*b[1],b[2],c.a,c.p,b[3]);prim[prim.length-1].w=i<2?.42:i<4?.26:.16});
const FZ=1.3,K=.15;
function sdf(x,y,z){z*=FZ;let d=9;for(const q of prim){const bx=q[3]-q[0],by=q[4]-q[1],h=Math.min(1,Math.max(0,((x-q[0])*bx+(y-q[1])*by)/(bx*bx+by*by))),dx=x-q[0]-bx*h,dy=y-q[1]-by*h,e=Math.sqrt(dx*dx+dy*dy+z*z)-q[2]-(q[5]-q[2])*h;const kk=q.t?.02:q.w||K,k=Math.max(kk-Math.abs(d-e),0)/kk;d=Math.min(d,e)-k*k*kk*.25}return d}
const grad=(x,y,z)=>{const e=.006;return[sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)].map(v=>v/(2*e))};
const HX=1.02,HY=1.98,body=(()=>{const st=.034,nx=Math.ceil(2*HX/st),ny=Math.ceil(2*HY/st),nz=20,oz=-nz*st/2,at=(i,j,k)=>i+(nx+1)*(j+(ny+1)*k),f=new Float32Array((nx+1)*(ny+1)*(nz+1));
for(let k=0;k<=nz;k++)for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)f[at(i,j,k)]=sdf(-HX+i*st,-HY+j*st,oz+k*st);
const id=new Int32Array(f.length).fill(-1),pos=[],nor=[],uv=[],idx=[];
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let n=0,sx=0,sy=0,sz=0;const c=(a,b,e)=>f[at(i+a,j+b,k+e)],E=(a,b)=>{const u=c(...a),v=c(...b);if((u<0)!==(v<0)){const h=u/(u-v);n++;sx+=a[0]+(b[0]-a[0])*h;sy+=a[1]+(b[1]-a[1])*h;sz+=a[2]+(b[2]-a[2])*h}};
  for(const a of[0,1])for(const b of[0,1]){E([0,a,b],[1,a,b]);E([a,0,b],[a,1,b]);E([a,b,0],[a,b,1])}if(!n)continue;
  let q=[-HX+(i+sx/n)*st,-HY+(j+sy/n)*st,oz+(k+sz/n)*st],g;for(let t=0;t<3;t++){g=grad(...q);const l=g[0]**2+g[1]**2+g[2]**2||1,d=sdf(...q);q=q.map((v,m)=>v-g[m]*d/l)}g=grad(...q);const l=Math.hypot(...g)||1;
  id[at(i,j,k)]=pos.length/3;pos.push(...q);nor.push(g[0]/l,g[1]/l,g[2]/l);uv.push(q[0]/HX/2+.5,q[1]/HY/2+.5)}
const quad=(a,b,c,d,flip)=>flip?idx.push(a,c,b,a,d,c):idx.push(a,b,c,a,c,d);
for(let k=1;k<nz;k++)for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){const s=f[at(i,j,k)]<0;
  if(s!==(f[at(i+1,j,k)]<0))quad(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j,k)],id[at(i,j-1,k)],!s);
  if(s!==(f[at(i,j+1,k)]<0))quad(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k)],id[at(i,j,k-1)],!s);
  if(s!==(f[at(i,j,k+1)]<0))quad(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i,j,k)],id[at(i-1,j,k)],!s)}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g})();
// --- 模様: 濃紺の帯、銀色のまだら、白い束の付け根、細かな黒い筋 ---
const tc=document.createElement('canvas');tc.width=1024;tc.height=2048;{const x=tc.getContext('2d'),sx=1024/(2*HX*S),sy=2048/(2*HY*S);
x.fillStyle='#a9c5fa';x.fillRect(0,0,1024,2048);x.setTransform(sx,0,0,-sy,512,2048-(HY*S-750)*sy); // 以後は (p,a) で描く
const rad=(p,a,R,c,k)=>{const g=x.createRadialGradient(p,a,0,p,a,R);g.addColorStop(0,c);g.addColorStop(k,c);g.addColorStop(1,c.slice(0,7)+'00');x.fillStyle=g;x.fillRect(p-R,a-R,2*R,2*R)};
const dots=(n,fn)=>{for(let i=0;i<n;i++){const[p,a,q,c]=fn();x.fillStyle=c;x.beginPath();x.ellipse(p,a,q,q*(.6+rnd()),0,0,7);x.fill()}};const g2=()=>(rnd()+rnd()+rnd())/1.5-1;
CL.forEach((c,i)=>{const R=[120,120,62,62,34,34][i];rad(c.p*.72,c.a-(i<2?14:0),R*1.25,'#e3edffcc',.1);rad(c.p,c.a,R,'#fffaffff',.42)});
CL.slice(0,2).forEach(c=>{const s=Math.sign(c.p);x.strokeStyle='#1a1740';x.lineCap='round';for(let i=0;i<70;i++){const p=s*(95+rnd()*200),a=1060+g2()*70;x.lineWidth=.8+rnd()*1.8;x.globalAlpha=.35+rnd()*.5;x.beginPath();x.moveTo(p,a);x.lineTo(p+s*(3+rnd()*13),a+(rnd()-.5)*9);x.stroke()}x.globalAlpha=1});
CL.forEach((c,i)=>dots([170,170,60,60,15,15][i],()=>{const R=[70,70,38,38,20,20][i];return[c.p+g2()*R,c.a+g2()*R,.7+rnd()*1.3,rnd()<.5?'#5a3f6a99':'#c9a5bd99']}));
const W=[[-20,40],[100,44],[300,50],[500,56],[650,58],[800,63],[950,80],[1040,76],[1180,60],[1255,70],[1300,104],[1335,116],[1366,100],[1384,40],[1390,0]],w=a=>{let i=1;while(i<W.length-1&&W[i][0]<a)i++;const h=Math.min(1,Math.max(0,(a-W[i-1][0])/(W[i][0]-W[i-1][0])));return W[i-1][1]+(W[i][1]-W[i-1][1])*h*h*(3-2*h)};
const band=(ex,jag,c)=>{x.fillStyle=c;x.beginPath();for(const s of[-1,1])for(let i=0;i<=470;i++){const a=s<0?-20+i*3:1390-i*3;x.lineTo(s*(w(a)+ex+(rnd()-.5)*jag),a)}x.fill()};
band(11,0,'#eef5ff');band(5,2,'#8ea9ee');band(0,5,'#17132f');
dots(500,()=>{const a=rnd()*1380,s=rnd()<.5?-1:1;return[s*w(a)*(.45+rnd()*.5),a,1+rnd()*2,rnd()<.5?'#2a2145':'#0e0c22']});
const sw=a=>30*Math.min(1,Math.max(0,(a-250)/250))*Math.min(1,Math.max(0,(1270-a)/90));
dots(9000,()=>{const a=250+rnd()*1020,p=g2()*sw(a);return[p,a,.8+rnd()*2.1,['#a394a6','#8b7d93','#c3b5bf','#6d6079','#b3a49c'][rnd()*5|0]+(rnd()<.5?'cc':'77')]});
rad(0,1424,62,'#17132fff',.55)}
const tex=new T.CanvasTexture(tc);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
// --- 泳ぎ: 体とひれに同じうねりをかける ---
const U={time:{value:0},wave:{value:1},flap:{value:0},glow:{value:0},edge:{value:null}};
const bendX=(y,t)=>{const k=Math.max(0,.5-y);return .045*Math.sin(t*1.1+y*1.3)*k*k},bendZ=(x,y,t)=>.05*Math.sin(t*1.3+y*1.7)*(1+Math.max(0,-y)*.6)+U.flap.value*Math.max(0,Math.abs(x)-.2);
function skin(o,edge,sway){const m=new T.MeshPhysicalMaterial({roughness:.42,clearcoat:.6,clearcoatRoughness:.3,...o});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,{edge:{value:new T.Color(edge)}});
  if(sway)s.vertexShader='uniform float time,flap;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
float bk=max(0.,.5-position.y);transformed.x+=.045*sin(time*1.1+position.y*1.3)*bk*bk;transformed.z+=.05*sin(time*1.3+position.y*1.7)*(1.+max(0.,-position.y)*.6)+flap*max(0.,abs(position.x)-.2);`);
  s.fragmentShader='uniform vec3 edge;uniform float glow;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float fr=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*edge,smoothstep(.22,.8,fr));`).replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*diffuseColor.b*glow;\n#include <opaque_fragment>')};return m}
const root=new T.Group(),slug=new T.Group();scene.add(root);root.add(slug);
const trunk=new T.Mesh(body,skin({map:tex},'#7f9cf0',true));trunk.frustumCulled=false;slug.add(trunk);
// --- ひれ(ミノ): 根元は暗い筋、中ほどは青白く光り、先は黒に近い濃紺 ---
const C=h=>new T.Color(h),big=[[0,'#1b2350'],[.12,'#2a3f80'],[.27,'#4a6fae'],[.4,'#9dbde6'],[.48,'#4a6db0'],[.57,'#161b47'],[1,'#0b0c22']].map(q=>[q[0],C(q[1])]),small=[[0,'#23295c'],[.14,'#7391d6'],[.35,'#eef4ff'],[.6,'#c4d6fb'],[.76,'#3d549c'],[.86,'#191c4a'],[1,'#0e0f2c']].map(q=>[q[0],C(q[1])]);
const mix=(t,v)=>{let i=1;while(i<t.length-1&&t[i][0]<v)i++;return t[i-1][1].clone().lerp(t[i][1],(v-t[i-1][0])/(t[i][0]-t[i-1][0]))};
const ceraMat=skin({vertexColors:true,roughness:.6,clearcoat:.12},'#141a4a');
function cera(len,k,bend,lift){const L=len/S,wd=(6+len*.074)/S,N=26,Q=16,pos=[],col=[],idx=[],pale=Math.min(1,Math.max(0,(330-len)/150));
  for(let i=0;i<=N;i++){const v=i/N,e=v**.92,R=wd*(.5+.5*Math.sin(Math.min(1,e/.36)*Math.PI/2))*(e<.36?1:(1-((e-.36)/.64)**1.5*.8))*(v<.07?Math.sqrt(1-(1-v/.07)**2):1)*(v>.95?Math.sqrt(Math.max(0,1-((v-.95)/.05)**2)):1),c=mix(big,v).lerp(mix(small,v),pale),cx=k*bend*L*(v*v-v*.35),dx=k*bend*(2*v-.35),n=Math.hypot(1,dx),cz=L*(lift*v-.16*v*v);
    for(let j=0;j<=Q;j++){const a=j/Q*2*Math.PI,ca=Math.cos(a),sa=Math.sin(a);pos.push(cx+ca*R/n,v*L-ca*R*dx/n,cz+sa*R*.72);const st=1-.4*Math.max(0,1-v*2.6)*(.5+.5*Math.cos(a*5+len))-(rnd()*.1);col.push(c.r*st,c.g*st,c.b*st);
      if(i<N&&j<Q){const o=i*(Q+1)+j;idx.push(o,o+Q+1,o+1,o+1,o+Q+1,o+Q+2)}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return new T.Mesh(g,ceraMat)}
const fans=CL.map((c,i)=>{const k=Math.sign(c.p),g=new T.Group();g.userData={x:X(c.p),y:Y(c.a),k,i};slug.add(g);
  g.userData.f=c.f.map(([deg,len],j)=>{const a=deg*Math.PI/180,dir=Math.atan2(Math.sin(a),k*Math.cos(a))-Math.PI/2,m=cera(len,k,(deg<0?-1:1)*(.16+.2*rnd())*(j%3==1?-.7:1),(j%2?.3:.02)+rnd()*.1),R=c.root/S;
    m.position.set(k*Math.cos(a)*R,Math.sin(a)*R,(j%2?.035:-.02)*(i<2?1:.6));m.rotation.z=dir;m.userData={dir,a,ph:rnd()*6};g.add(m);return m});return g});
// 頭の触角: 口もとの2本と、その後ろの短い2本
const dk=new T.MeshPhysicalMaterial({color:0x17132f,roughness:.45,clearcoat:.5});
const feel=[[1424,60,95,38],[1352,98,55,8]].flatMap(([a,p,len,deg])=>[-1,1].map(k=>{const m=cera(len,k,.2,.35);m.scale.set(1.35,1,1.35);m.position.set(X(k*p),Y(a),.03);m.material=dk;m.userData={k,dir:-k*(Math.PI/2-deg*Math.PI/180),x:X(k*p),y:Y(a)};slug.add(m);return m}));

const MOOD={calm:[1,0,0],happy:[1.9,.12,.1],curious:[1.2,.08,.05],sad:[.5,-.22,-.22],surprised:[1.6,.26,.2],sleepy:[.4,-.14,-.12]}; // [速さ, ひれの開き, 腕の上げ]
const s={sp:1,open:0,arm:0,glow:0,head:0,rx:0,ry:0};let clock=0,pet=0,last=0,drag=null,vx=0,vy=0,moved=0;
// 指やマウスでなぞると向きが変わる
cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];moved=0;try{cv.setPointerCapture(e.pointerId)}catch{}});
cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];moved+=Math.abs(dx)+Math.abs(dy);vx=Math.max(-1.1,Math.min(1.1,vx+dx*.007));vy=Math.max(-.7,Math.min(1.1,vy+dy*.007));drag=[e.clientX,e.clientY]});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>{drag=null});
M.pet=()=>{if(moved>=8)return false;pet=1;return true};
function size(){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(w,h,false);cam.aspect=w/h;const need=Math.max(3.75,4.35/cam.aspect);cam.position.set(0,0,need/2/Math.tan(13*Math.PI/180)+.3);cam.lookAt(0,0,0);cam.updateProjectionMatrix();r.render(scene,cam)}
const sizer=new ResizeObserver(size);sizer.observe(cv);size();
function frame(ms){requestAnimationFrame(frame);const now=ms/1000,dt=Math.min(.05,now-last);last=now;
  const m=M.mode,q=MOOD[M.mood]||MOOD.calm,e=1-Math.exp(-dt*4),to=(n,v)=>s[n]+=(v-s[n])*e,mv=calm?.12:1,talk=m==='speaking';
  to('sp',m==='listening'?.6:talk?q[0]*1.35:q[0]);to('open',m==='listening'?.12+M.level*.25:m==='thinking'?-.05:q[1]);to('arm',m==='listening'?.14:q[2]);to('head',m==='listening'?.16:0);to('rx',vy);to('ry',vx);
  clock+=dt*s.sp;const t=clock*mv;U.time.value=t;pet=Math.max(0,pet-dt*.9);
  const voice=talk?M.level:0;s.glow+=((talk?voice*.5:m==='thinking'?.18+.16*Math.sin(now*3):0)-s.glow)*(1-Math.exp(-dt*14));U.glow.value=s.glow;
  U.flap.value=s.arm+Math.sin(t*1.3)*.13*mv+pet*Math.sin(now*9)*.2*mv;
  slug.position.x=-.06;root.position.x=-.12;root.position.y=-.08+Math.sin(now*.7)*.03*mv;root.rotation.set(-.42+s.rx+Math.sin(now*.43)*.07*mv,s.ry+Math.sin(now*.31)*.16*mv,-.42+Math.sin(now*.23)*.05*mv);
  fans.forEach(g=>{const d=g.userData;g.position.set(d.x+bendX(d.y,t),d.y,bendZ(d.x,d.y,t));g.rotation.y=-d.k*Math.atan(U.flap.value)*(d.i<2?1.2:1.8);
    d.f.forEach((c,j)=>{const u=c.userData;c.rotation.z=u.dir+d.k*u.a*(s.open*.55-pet*.3)+Math.sin(t*1.5+u.ph*.35-d.i*.5)*.045*mv;c.rotation.x=Math.sin(t*1.7+j*.55-d.i*.7)*.12*mv+voice*.05*Math.sin(j*2)});});
  feel.forEach((c,i)=>{const d=c.userData;c.position.set(d.x+bendX(d.y,t),d.y,.03+bendZ(0,d.y,t));c.rotation.z=d.dir+d.k*(s.head*1.6+Math.sin(t*1.9+i)*.12*mv+voice*.18)});
  r.render(scene,cam)}
requestAnimationFrame(frame);
}catch(e){console.error('3D unavailable',e);document.getElementById('note').textContent='この端末では3D表示を使えませんでした。会話はできます。'}
