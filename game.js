const T=THREE,R=new T.WebGLRenderer({antialias:true});
const MOB=matchMedia('(pointer:coarse)').matches;R.setPixelRatio(Math.min(devicePixelRatio,MOB?1.25:1.75));document.body.prepend(R.domElement);
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.ACESFilmicToneMapping;R.outputEncoding=T.sRGBEncoding;
const S=new T.Scene();S.fog=new T.FogExp2('#dbe8f2',.004);
const C=new T.PerspectiveCamera(65,1,.1,1000);
onresize=()=>{R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()};onresize();
const V=(x,y,z)=>new T.Vector3(x,y,z);
const $=id=>document.getElementById(id);

// Sky & Lighting
const sunDir=V(-.6,.65,.45).normalize();
const sky=new T.Mesh(new T.SphereGeometry(600,32,16),new T.ShaderMaterial({side:T.BackSide,fog:false,depthWrite:false,
uniforms:{s:{value:sunDir},hz:{value:new T.Color()},tc:{value:new T.Color()},gc:{value:new T.Color()}},
vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:'uniform vec3 s,hz,tc,gc;varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.),g=max(dot(n,s),0.);vec3 c=mix(hz,tc,pow(h,.45));c+=gc*(pow(g,8.)*.5+pow(g,600.)*4.);gl_FragColor=vec4(c,1.);}'}));
const es=new T.Scene();es.add(sky.clone());S.add(sky);
const pmrem=new T.PMREMGenerator(R);let envRT=null;
function applySky(env){const u=sky.material.uniforms;u.hz.value.setRGB(...env.hz);u.tc.value.setRGB(...env.tc);u.gc.value.setRGB(...env.gc);
  if(envRT)envRT.dispose();envRT=pmrem.fromScene(es);S.environment=envRT.texture}
const hemi=new T.HemisphereLight('#dceaff','#8a8f99',.65);S.add(hemi);
const sun=new T.DirectionalLight('#fff4e0',1.15);sun.castShadow=true;sun.shadow.mapSize.setScalar(MOB?1024:2048);sun.shadow.radius=4;sun.shadow.bias=-.0005;
Object.assign(sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,far:300});S.add(sun,sun.target);

// Procedural helpers
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b};
function tex(fn,n=256,rx=1,ry=1){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n);
for(let y=0;y<n;y++)for(let x=0;x<n;x++)d.data.set([...fn(x/n,y/n),255],(y*n+x)*4);g.putImageData(d,0,0);
const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t}
const normalFrom=(h,k,rx,ry)=>tex((u,v)=>{const e=1/256,n=V((h(u-e,v)-h(u+e,v))*k,(h(u,v-e)-h(u,v+e))*k,1).normalize();return[n.x*127+128,n.y*127+128,n.z*127+128]},256,rx,ry);
const aoT=tex((u,v)=>{const a=Math.max(0,1-Math.hypot(u-.5,v-.5)*2)*255;return[a,a,a]},64);
const aoM=new T.MeshBasicMaterial({color:0,alphaMap:aoT,transparent:true,opacity:.65,depthWrite:false});
function ao(w,d,x,y,z,p=S){const m=new T.Mesh(new T.PlaneGeometry(w,d),aoM);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);p.add(m);return m}

// 4 Environments & 3 Unique Routes Each (12 Tracks)
const ENVS=[
  {id:'desert',name:'Desert',hz:[.98,.68,.38],tc:[.35,.42,.72],gc:[1,.55,.15],fog:'#e3a870',sky:'#ffd9a8',gnd:'#8a5a38',sun:'#ffc885',land:'#e59a50',leaf:'#7a7a35',lump:'#b9754a',dust:'#d9a066',w:9},
  {id:'snow',name:'Snow',hz:[.78,.86,.93],tc:[.25,.5,.82],gc:[1,.55,.2],fog:'#dbe8f2',sky:'#dceaff',gnd:'#8a8f99',sun:'#fff4e0',land:'#ffffff',leaf:'#1f4434',lump:'#eef3fa',dust:'#eef4ff',w:8.5},
  {id:'f1',name:'F1 Race Track',hz:[.72,.84,.96],tc:[.12,.38,.78],gc:[1,.85,.6],fog:'#b9cbd8',sky:'#cfe4ff',gnd:'#3c5c30',sun:'#ffffff',land:'#4d7a36',leaf:'#256122',lump:'#cc2222',dust:'#bbbbbb',w:10.5},
  {id:'hill',name:'Hill Station',hz:[.72,.88,.84],tc:[.15,.48,.68],gc:[1,.9,.65],fog:'#9ec5be',sky:'#d9f5ee',gnd:'#2f4a28',sun:'#fff3d6',land:'#3f6b32',leaf:'#194d26',lump:'#7d8580',dust:'#a89f8d',w:8.2}
];

const ROUTES=[
  // Desert (0)
  [
    {name:'Easy Dunes',pts:[[0,0,0],[0,0,100],[70,0,145],[145,0,90],[135,0,-10],[100,0,-110],[25,0,-95],[0,0,-55]]},
    {name:'Medium Canyon',pts:[[0,0,0],[0,0,85],[55,0,130],[120,0,105],[95,0,35],[165,0,-20],[125,0,-115],[45,0,-85],[0,0,-50]]},
    {name:'Hard Sandstorm',pts:[[0,0,0],[0,0,70],[45,0,115],[15,0,165],[110,0,155],[155,0,85],[95,0,35],[175,0,-25],[140,0,-120],[65,0,-75],[15,0,-110],[-20,0,-55]]}
  ],
  // Snow (1)
  [
    {name:'Easy Frost',pts:[[0,0,0],[0,0,95],[65,0,140],[140,0,95],[130,0,-15],[90,0,-105],[20,0,-90],[0,0,-50]]},
    {name:'Medium Glacier',pts:[[0,0,0],[0,0,90],[50,0,140],[120,0,110],[100,0,40],[160,0,-20],[130,0,-110],[40,0,-90],[0,0,-60]]},
    {name:'Hard Blizzard',pts:[[0,0,0],[0,0,65],[50,0,105],[115,0,85],[85,0,150],[155,0,140],[185,0,50],[120,0,15],[170,0,-65],[105,0,-125],[35,0,-75],[-15,0,-50]]}
  ],
  // F1 Race Track (2)
  [
    {name:'Easy Circuit',pts:[[0,0,0],[0,0,120],[40,0,170],[140,0,160],[165,0,60],[155,0,-60],[105,0,-120],[25,0,-110],[0,0,-60]]},
    {name:'Medium GP',pts:[[0,0,0],[0,0,110],[60,0,155],[115,0,115],[175,0,130],[195,0,35],[130,0,-15],[165,0,-95],[85,0,-130],[15,0,-90],[0,0,-50]]},
    {name:'Hard Chicane',pts:[[0,0,0],[0,0,90],[35,0,130],[85,0,105],[110,0,165],[180,0,145],[195,0,70],[135,0,40],[185,0,-30],[145,0,-115],[80,0,-85],[40,0,-135],[-15,0,-80]]}
  ],
  // Hill Station (3) - Snake bends & Elevation U-turns
  [
    {name:'Easy Valley',pts:[[0,0,0],[0,2,85],[55,6,130],[125,8,100],[135,5,10],[105,2,-85],[35,1,-95],[0,0,-50]]},
    {name:'Medium Hairpins',pts:[[0,0,0],[0,3,80],[65,8,110],[15,12,155],[95,15,180],[155,10,120],[115,6,45],[165,3,-35],[95,1,-110],[25,0,-85],[0,0,-45]]},
    {name:'Hard Snake Pass',pts:[[0,0,0],[0,4,65],[60,9,85],[10,14,125],[80,19,160],[160,15,150],[125,11,85],[190,8,55],[145,4,-20],[185,2,-85],[105,1,-125],[40,0,-75],[-15,0,-50]]}
  ]
];

// 5 SUVs with individual Idle & Drive audio
const SUV=(()=>{
const std=(color,m=0,r=.7,x={})=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,...x});
const black=std(0x151515,0,.75),rubber=std(0x0d0d0d,0,.88),chrome=std(0xdddddd,1,.15),silver=std(0xaab0b5,.9,.3),
glass=std(0x0b1620,.6,.05),gloss=std(0x050505,.3,.12),led=std(0xffffff,0,.3,{emissive:0xdfefff}),red=std(0xaa0000,0,.4);
function add(g,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m}
const box=(g,w,h,d,mat,x,y,z)=>add(g,new T.BoxGeometry(w,h,d),mat,x,y,z);
function side(g,pts,w,mat,rad=0){const s=new T.Shape(),n=pts.length,b=Math.min(rad,.18),dp=rad?w-2*b:w-.1;
pts.forEach((p,i)=>{if(!rad){i?s.lineTo(...p):s.moveTo(...p);return}
const cut=q=>{const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),k=Math.min(rad,len*.45)/len;return[p[0]+dx*k,p[1]+dy*k]};
const a=cut(pts[(i+n-1)%n]),e=cut(pts[(i+1)%n]);i?s.lineTo(...a):s.moveTo(...a);s.quadraticCurveTo(p[0],p[1],...e)});
const geo=new T.ExtrudeGeometry(s,rad?{depth:dp,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:6}:{depth:dp,bevelThickness:.05,bevelSize:.04,bevelSegments:2});
geo.rotateY(-Math.PI/2);geo.translate(dp/2,0,0);return add(g,geo,mat)}
const cyl=(g,r,h,mat,x,y,z,n=28)=>{const m=add(g,new T.CylinderGeometry(r,r,h,n),mat,x,y,z);m.rotation.z=Math.PI/2;return m};

const CARS=[
{n:'Thar',L:3.985,W:1.82,H:1.844,wb:2.45,gc:.226,col:0xb3121b,r:.41,belt:1.2,cowl:.55,rake:.1,back:0,sp:5,max:42,acc:15,idle:'thar_idle.mp3',drive:'thar_drive.mp3'},
{n:'Fortuner',L:4.795,W:1.855,H:1.835,wb:2.745,gc:.225,col:0xeeeeea,r:.40,belt:1.18,cowl:.95,rake:.6,back:.3,sp:6,max:46,acc:16,idle:'fortuner_idle.mp3',drive:'fortuner_drive.mp3'},
{n:'Endeavour',L:4.903,W:1.869,H:1.837,wb:2.85,gc:.225,col:0x9aa3ad,r:.40,belt:1.19,cowl:1,rake:.55,back:.12,sp:10,max:47,acc:16,idle:'endeavour_idle.mp3',drive:'endeavour_drive.mp3'},
{n:'XUV700',L:4.695,W:1.89,H:1.755,wb:2.75,gc:.2,col:0x1253c4,r:.38,belt:1.1,cowl:1.05,rake:.8,back:.55,sp:8,max:50,acc:18,idle:'xuv700_idle.mp3',drive:'xuv700_drive.mp3'},
{n:'Harrier',L:4.605,W:1.922,H:1.718,wb:2.741,gc:.205,col:0xf0b400,r:.38,belt:1.08,cowl:.95,rake:.82,back:.55,sp:6,max:49,acc:17.5,idle:'harrier_idle.mp3',drive:'harrier_drive.mp3'}];

function build(c){
const car=new T.Group(),body=new T.Group();car.add(body);
const {L,W,H,gc,belt,cowl,n}=c,F=L/2,B=-L/2,W2=W/2,thar=n=='Thar',cv=['Fortuner','Endeavour','Harrier'].includes(n);
const paint=new T.MeshPhysicalMaterial({color:c.col,metalness:.6,roughness:.2,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.4});
const bw=W-.12,low=gc+.12,hood=thar?belt:belt-.12;
side(body,[[B,low],[F,low],[F,hood-.14],[F-.14,hood],[cowl,belt],[B,belt]],bw,paint,cv?.2:0);
const rear=B+.08,top=H-.08,rt=rear+c.back,ft=cowl-c.rake;
side(body,[[rear,belt],[cowl,belt],[ft,top],[rt,top]],bw-.14,glass,cv?.18:0);
side(body,[[rt-.05,top-(cv?.1:.02)],[ft+.04,top-(cv?.1:.02)],[ft-.08,H],[rt+.05,H]],bw-(cv?.18:.08),thar?black:n=='Harrier'||n=='XUV700'?gloss:paint,cv?.07:0);
const mid=(rt+ft)/2,h=top-belt;
for(const x of[-1,1]){const X=x*(bw/2-.06);
 const a=box(body,.08,Math.hypot(h,c.rake),.1,thar||n=='Harrier'?black:paint,X,belt+h/2,cowl-c.rake/2);a.rotation.x=-Math.atan(c.rake/h);
 for(const z of[mid+.35,mid-.6])box(body,.05,h,.11,gloss,X,belt+h/2,z);
 const d=box(body,.07,Math.hypot(h,c.back),n=='Endeavour'?.3:.18,paint,cv?x*(bw/2-.14):X,belt+h/2,rear+c.back/2+.08);d.rotation.x=Math.atan(c.back/h);
 box(body,.2,.14,.24,n=='Endeavour'?chrome:black,x*(W2+.04),belt+.1,cowl-.15);
}
if(cv){for(const e of[F,B])side(body,[[e-.11,low],[e+.11,low],[e+.11,low+.3],[e-.11,low+.3]],W-.1,black,.11)}else{box(body,W-.1,.28,.22,black,0,low+.14,F);box(body,W-.1,.3,.2,black,0,low+.15,B)}
const gy=hood-.33,fz=F+.06;
box(body,1,.34,.04,gloss,0,gy,fz);
for(const x of[-1,1])box(body,.3,.1,.06,led,x*.68,gy+.12,fz);
const brake=std(0x770000,0,.3,{emissive:0x550000});
for(const x of[-1,1])box(body,.26,.14,.06,brake,x*.68,belt-.12,B-.06);
const wheels=[],fronts=[];
for(const z of[c.wb/2,-c.wb/2])for(const x of[-1,1]){
 const hub=new T.Group();hub.position.set(x*(W2-.13),c.r,z);car.add(hub);
 const spin=new T.Group();hub.add(spin);
 cyl(spin,c.r,.28,rubber,0,0,0);cyl(spin,c.r*.66,.29,silver,0,0,0);cyl(spin,c.r*.54,.295,black,0,0,0);
 for(let i=0;i<c.sp;i++){const a=i/c.sp*Math.PI*2,s=box(spin,.31,c.r*.56,.05,silver,0,Math.cos(a)*c.r*.3,Math.sin(a)*c.r*.3);s.rotation.x=a}
 wheels.push(spin);if(z>0)fronts.push(hub)}
return{car,body,wheels,fronts,brake}}
return{CARS,build}})();

// World state
const world=new T.Group();S.add(world);
let curve,P=[],N=320,W=8.5,len=500,crowds=[],trees=[];
let myCarIdx=0,myEnvIdx=0,myRouteIdx=0;
let me,car,body,wheels=[],foes=[];

function near(x,z){let b=1e9,k=0;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<b){b=d;k=i}}return[Math.sqrt(b),k]}
function roadY(x,z){if(!P.length)return 0;const[,k]=near(x,z);let best=1e9,y=P[k].y;
  for(const j of[k-1,k]){const a=P[(j+N)%N],b=P[(j+N+1)%N],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);if(d<best){best=d;y=a.y+(b.y-a.y)*t}}
  return y+.04}
function groundY(x,z){const[d,k]=near(x,z);let y=P[k].y;
  if(d<W+12)for(let i=0;i<N;i++)if(Math.hypot(P[i].x-x,P[i].z-z)<W+10)y=Math.min(y,P[i].y);
  const f=Math.max(0,Math.min(1,(d-W-10)/22));return y-.35+noise(x*.025,z*.025)*(myEnvIdx==3?14:6)*f}
function clearWorld(o){o.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material&&m.material!==aoM){if(m.material.map)m.material.map.dispose();m.material.dispose()}})}

// ---- Graphics upgrade: people, pines, scenery, particles ----
const std2=(color,r=.8,x={})=>new T.MeshStandardMaterial({color,roughness:r,...x});
const pick=(a,n)=>a[Math.floor(hash(n,7.3)*a.length)];
function part(p,geo,mat,x,y,z){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m}
const limbG=(a,b,l)=>new T.CylinderGeometry(a,b,l,8).translate(0,-l/2,0);
function makeHuman(n){
  const skin=pick(['#f1c9a5','#d9a066','#b9774a','#8d5524','#c68642'],n),hairC=pick(['#111','#2b1b10','#5a3a22','#999'],n+1);
  const shirt=std2(pick(['#c0392b','#2471a3','#f4d03f','#1e8449','#8e44ad','#ecf0f1','#e67e22','#222831'],n+2));
  const pant=std2(pick(['#1f2a44','#333','#6b5b45','#3a5f8a'],n+3)),sk=std2(skin,.65),hm=std2(hairC,.9);
  const c=document.createElement('canvas');c.width=128;c.height=64;const g2=c.getContext('2d');g2.fillStyle=skin;g2.fillRect(0,0,128,64);
  for(const x of[26,38]){g2.fillStyle='#fff';g2.fillRect(x-3,28,6,3);g2.fillStyle='#1a0f08';g2.fillRect(x-1,28,3,3);g2.fillRect(x-4,24,8,2)}
  g2.fillStyle='#8a3b34';g2.fillRect(28,43,9,2);const ft=new T.CanvasTexture(c);ft.encoding=T.sRGBEncoding;
  const g=new T.Group(),hips=new T.Group();g.add(hips);hips.position.y=.92;
  const torso=part(hips,new T.CylinderGeometry(.23,.16,.62,10),shirt,0,.32,0);torso.scale.z=.65;torso.castShadow=true;
  part(hips,new T.CylinderGeometry(.06,.07,.1,8),sk,0,.66,0);
  const head=new T.Group();head.position.y=.84;hips.add(head);
  part(head,new T.SphereGeometry(.15,16,12),std2('#fff',.65,{map:ft}),0,0,0).scale.set(.92,1.12,.95);
  part(head,new T.ConeGeometry(.025,.06,6),sk,0,-.01,.15).rotation.x=1.3;
  const style=Math.floor(hash(n,3)*4);
  if(style<3){const h=part(head,new T.SphereGeometry(.16,14,8,0,6.29,0,1.25),hm,0,.025,-.012);h.rotation.x=-.25;
    if(style==1)part(head,new T.BoxGeometry(.27,.3,.09),hm,0,-.08,-.11);
    if(style==2)part(head,new T.SphereGeometry(.08,8,8),hm,0,.1,-.14)}
  const limb=(x,y,r,l,m1,m2,end,em)=>{const a=new T.Group();a.position.set(x,y,0);hips.add(a);part(a,limbG(r,r*.75,l),m1,0,0,0);
    const b=new T.Group();b.position.y=-l;a.add(b);part(b,limbG(r*.75,r*.55,l),m2,0,0,0);part(b,end,em,0,-l,end.type=='BoxGeometry'?.05:0);return[a,b]};
  const legs=[-1,1].map(s=>limb(s*.1,0,.095,.45,pant,pant,new T.BoxGeometry(.12,.08,.24),std2('#181818',.5)));
  const arms=[-1,1].map(s=>limb(s*.27,.57,.065,.31,shirt,sk,new T.SphereGeometry(.045,8,6),sk));
  g.scale.setScalar(1.05+hash(n,9)*.22);return{g,legs,arms,head,hips};
}
function animHuman(h,t){
  const w=h.role=='walk',s=Math.sin(t*(w?5:1.4)+h.phase);
  h.legs.forEach(([a,b],i)=>{const d=i?1:-1;a.rotation.x=w?s*d*.5:0;b.rotation.x=w?Math.max(0,-Math.cos(t*5+h.phase)*d)*.8:0});
  h.arms.forEach(([a,b],i)=>{const d=i?1:-1;a.rotation.set(w?-s*d*.4:s*.04*d,0,d*.08);b.rotation.x=w?-.25:-.1;
    if(h.role=='cheer'){a.rotation.z=d*(2.5+Math.sin(t*6+h.phase)*.25);b.rotation.x=-.4}
    if(h.role=='talk'&&i){a.rotation.x=-.5+Math.sin(t*3+h.phase)*.25;b.rotation.x=-1+Math.sin(t*4.3+h.phase)*.4}});
  h.head.rotation.y=Math.sin(t*.7+h.phase)*.35;h.hips.position.y=.92+(w?Math.abs(Math.cos(t*5+h.phase))*.04:s*.008);
}
function instanced(geo,mat,list,shadow){const m=new T.InstancedMesh(geo,mat,list.length),o=new T.Object3D(),col=new T.Color();
  list.forEach((e,i)=>{o.position.set(e[0],e[1],e[2]);o.scale.set(e[3],e[4],e[3]);o.rotation.y=e[5]||0;o.updateMatrix();m.setMatrixAt(i,o.matrix);if(e[6])m.setColorAt(i,col.set(e[6]))});
  m.castShadow=shadow;m.frustumCulled=false;world.add(m);return m}
function pineGeo(){const g=new T.ConeGeometry(1,1,18,2,true),p=g.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<.4){const k=.72+hash(i%19,p.getY(i)*9)*.5;p.setXYZ(i,p.getX(i)*k,p.getY(i)-(k-1)*.22,p.getZ(i)*k)}
  g.computeVertexNormals();return g}
function scenery(env){
  const gt=tex((u,v)=>{const k=175+noise(u*64,v*64)*55+noise(u*9,v*9)*30;return[k,k,k]},256,110,110);
  // distant mountains
  const rock=new T.Color(env.lump).lerp(new T.Color(env.fog),.45);
  if(myEnvIdx!=2)for(let i=0;i<34;i++){const a=i/34*6.283,h=55+hash(i,4)*80,g=new T.ConeGeometry(70+hash(i,5)*40,h,12,6),p=g.attributes.position,cols=[];
    for(let j=0;j<p.count;j++){const y=p.getY(j),k=noise(p.getX(j)*.07+i,p.getZ(j)*.07+y*.09);if(y<h/2-1){p.setX(j,p.getX(j)*(.75+k*.5));p.setZ(j,p.getZ(j)*(.75+k*.5))}
      const c=y>h*.22+k*8&&myEnvIdx!=0?new T.Color('#eef4fa'):rock.clone().multiplyScalar(.8+k*.35);cols.push(c.r,c.g,c.b)}
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    part(world,g,new T.MeshBasicMaterial({vertexColors:true,fog:false}),75+Math.cos(a)*390,h/2-14,20+Math.sin(a)*390)}
  // grass and stones
  const grass=[],stones=[],posts=[];
  for(let i=0;i<(MOB?5000:11000);i++){const k=i%N,t=curve.getTangentAt(k/N),o=(W+1+hash(i,11)*11)*(hash(i,12)<.5?-1:1),
    x=P[k].x+t.z*o+(hash(i,13)-.5)*3,z=P[k].z-t.x*o+(hash(i,14)-.5)*3;if(near(x,z)[0]<W+.8)continue;
    const y=Math.abs(o)<W+4.5?P[k].y:groundY(x,z),r=.6+hash(i,15);
    if(i%14==0)stones.push([x,y,z,r*.35,r*.25,i]);else if(myEnvIdx!=1)grass.push([x,y+.2*r,z,r*.14,r*.4,i])}
  if(grass.length)instanced(new T.ConeGeometry(1,1,5,1,true),std2(env.leaf,1,{side:T.DoubleSide}),grass,false);
  instanced(new T.DodecahedronGeometry(1),std2(myEnvIdx==1?'#dfe6ee':'#77736b',.95,{flatShading:true}),stones,true);
  for(let i=0;i<N;i+=3){const t=curve.getTangentAt(i/N);for(const q of[-1,1]){const x=P[i].x+t.z*(W+.65)*q,z=P[i].z-t.x*(W+.65)*q;if(near(x,z)[0]>W)posts.push([x,P[i].y+.5,z,.09,1,0])}}
  instanced(new T.CylinderGeometry(1,1,1,8),std2('#8a929c',.4,{metalness:.8}),posts,true);
  // bushes, flowers and creepers on the guardrail
  if(myEnvIdx!=1){const bush=[],fl=[];
    for(let i=0;i<(MOB?500:1100);i++){const k=i%N,t=curve.getTangentAt(k/N),o=(W+4.6+hash(i,41)*9)*(hash(i,42)<.5?-1:1),x=P[k].x+t.z*o+hash(i,43)*3,z=P[k].z-t.x*o+hash(i,44)*3;
      if(near(x,z)[0]<W+4)continue;const y=groundY(x,z),r=.35+hash(i,45)*.7;bush.push([x,y+r*.4,z,r,r*.75,i,env.leaf]);
      if(i%4==0)fl.push([x,y+r*1.15,z,.14,.14,i,['#ff5fa2','#ffd23f','#ffffff','#e63946'][i%16/4]])}
    for(let j=2;j<posts.length;j+=3){const e=posts[j];for(let m=0;m<3;m++)bush.push([e[0]+hash(j,m)*.4-.2,e[1]-.2+m*.3,e[2]+hash(m,j)*.4-.2,.24,.2,j+m,env.leaf])}
    instanced(new T.IcosahedronGeometry(1,1),std2('#ffffff',.9,{flatShading:true}),bush,false);
    instanced(new T.IcosahedronGeometry(1,0),std2('#ffffff',.6),fl,false)}
  // traffic signs
  const sign=(draw)=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');draw(g);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t};
  const chev=d=>sign(g=>{g.fillStyle='#ffcc00';g.fillRect(0,0,128,128);g.strokeStyle='#111';g.lineWidth=22;g.beginPath();g.moveTo(64-d*22,18);g.lineTo(64+d*24,64);g.lineTo(64-d*22,110);g.stroke()});
  const speed=sign(g=>{g.fillStyle='#fff';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.strokeStyle='#d21';g.lineWidth=13;g.stroke();g.fillStyle='#111';g.font='bold 54px sans-serif';g.textAlign='center';g.fillText('80',64,83)});
  const signs=[chev(1),chev(-1),speed];
  for(let i=8;i<N;i+=10){const a=curve.getTangentAt(i/N),b=curve.getTangentAt((i+8)%N/N),turnV=a.z*b.x-a.x*b.z;
    const kind=Math.abs(turnV)>.3?(turnV>0?1:0):i%80==8?2:-1;if(kind<0)continue;
    const x=P[i].x-a.z*(W+1.4),z=P[i].z+a.x*(W+1.4);if(near(x,z)[0]<W+.8)continue;
    const g=new T.Group();g.position.set(x,P[i].y,z);g.rotation.y=Math.atan2(-a.x,-a.z);world.add(g);
    part(g,new T.CylinderGeometry(.06,.06,2.2,8),std2('#999',.4,{metalness:.8}),0,1.1,0);
    part(g,new T.PlaneGeometry(1.3,1.3),std2('#fff',.5,{map:signs[kind],transparent:true,alphaTest:.5,side:T.DoubleSide}),0,2.6,0).castShadow=true}
  return gt;
}
// particles: tyre smoke / dust and falling snow
const dot=tex((u,v)=>[255,255,255],8);
const puffC=document.createElement('canvas');puffC.width=puffC.height=64;{const g=puffC.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}
const puffT=new T.CanvasTexture(puffC),puffs=[];let puffI=0;
for(let i=0;i<50;i++){const m=new T.Sprite(new T.SpriteMaterial({map:puffT,transparent:true,depthWrite:false,opacity:0}));m.visible=false;S.add(m);puffs.push({m,life:0})}
const snowG=new T.BufferGeometry();snowG.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:2100},(_,i)=>(hash(i,21)-.5)*(i%3==1?24:70)+(i%3==1?12:0)),3));
const snow=new T.Points(snowG,new T.PointsMaterial({map:puffT,size:.35,transparent:true,depthWrite:false}));snow.frustumCulled=false;S.add(snow);
let bob=0,bobV=0,lastA=0;
function effects(dt,now,a,s,inp,off,f){
  const p=car.position,t=now/1000,sp=Math.abs(a);
  for(const h of crowds){const dx=h.g.position.x-p.x,dz=h.g.position.z-p.z;h.g.visible=dx*dx+dz*dz<16900;
    if(h.role=='walk'){h.u=(h.u+h.dir*1.2*dt/len+1)%1;const c=curve.getPointAt(h.u),v=curve.getTangentAt(h.u);
      h.g.position.set(c.x+v.z*h.off,c.y,c.z-v.x*h.off);h.g.rotation.y=Math.atan2(v.x*h.dir,v.z*h.dir);if(near(h.g.position.x,h.g.position.z)[0]<W+1)h.g.visible=false}
    if(h.g.visible)animHuman(h,t)}
  // suspension
  bobV+=(-bob*120-bobV*11-(a-lastA)*.5)*dt+(sp>3?(Math.random()-.5)*(off?.9:.12):0);bob=Math.max(-.08,Math.min(.08,bob+bobV*dt));lastA=a;body.position.y=bob;
  if((inp.d&&sp>8)||Math.abs(s)>3||(inp.u&&sp<6&&sp>.3)||(off&&sp>8))for(const q of[-1,1]){const o=puffs[puffI++%50];o.life=1;
    o.m.position.set(p.x-f.x*2.2+f.z*q*.9,p.y+.3,p.z-f.z*2.2-f.x*q*.9);o.m.material.color.set(off||myEnvIdx<2?ENVS[myEnvIdx].dust:'#cccccc')}
  for(const o of puffs){o.life-=dt*1.3;o.m.visible=o.life>0;if(o.m.visible){o.m.position.y+=dt*.8;o.m.scale.setScalar(.6+(1-o.life)*2.8);o.m.material.opacity=o.life*.55}}
  snow.visible=myEnvIdx==1;if(snow.visible){snow.position.set(p.x,p.y,p.z);const q=snowG.attributes.position;
    for(let i=0;i<q.count;i++){let y=q.getY(i)-dt*3;if(y<0)y+=24;q.setY(i,y)}q.needsUpdate=true}
  const fast=clamp01((sp-14)/32),fov=65+fast*12;C.fov+=(fov-C.fov)*Math.min(1,dt*4);C.updateProjectionMatrix();
  C.position.y+=(Math.random()-.5)*fast*.05;$('speedfx').style.opacity=fast;
}

const bnC=document.createElement('canvas');bnC.width=1024;bnC.height=576;
const bnT=new T.CanvasTexture(bnC);bnT.encoding=T.sRGBEncoding;
{const x=bnC.getContext('2d');x.fillStyle='#101a33';x.fillRect(0,0,1024,576);x.fillStyle='#ffb347';x.font='italic bold 110px sans-serif';x.textAlign='center';x.fillText('RALLY RACE 3D',512,325);
 if(location.protocol!='file:'){const im=new Image();im.onload=()=>{const k=Math.max(1024/im.width,576/im.height);x.drawImage(im,(1024-im.width*k)/2,(576-im.height*k)/2,im.width*k,im.height*k);bnT.needsUpdate=true};im.src=window.BG||'bg.jpg'}}
function banners(){[.1,.35,.6,.85].forEach((u,n)=>{const c=curve.getPointAt(u),t=curve.getTangentAt(u);let q=n%2?1:-1;
  const at=s=>[c.x+t.z*(W+5.4)*s,c.z-t.x*(W+5.4)*s];if(near(...at(q))[0]<W+4)q=-q;const[x,z]=at(q);
  const b=new T.Group();b.position.set(x,c.y,z);b.rotation.y=Math.atan2(-t.x,-t.z);world.add(b);
  part(b,new T.BoxGeometry(8.4,4.9,.2),std2('#15171c',.5),0,4.4,-.12).castShadow=true;
  part(b,new T.PlaneGeometry(8,4.5),new T.MeshBasicMaterial({map:bnT,toneMapped:false}),0,4.4,0);
  for(const s of[-3,3])part(b,new T.CylinderGeometry(.14,.14,4,8),std2('#888',.4,{metalness:.8}),s,0,-.15).position.y=1})}

function buildTrack(){
  clearWorld(world);while(world.children.length)world.remove(world.children[0]);
  crowds=[];trees=[];
  const env=ENVS[myEnvIdx],rt=ROUTES[myEnvIdx][myRouteIdx];
  W=env.w;
  applySky(env);
  S.fog.color.set(env.fog);S.fog.density=[.0038,.0055,.0028,.0062][myEnvIdx];hemi.color.set(env.sky);hemi.groundColor.set(env.gnd);sun.color.set(env.sun);

  curve=new T.CatmullRomCurve3(rt.pts.map(p=>V(p[0],p[1],p[2])),true);
  P=curve.getSpacedPoints(N);len=curve.getLength();

  const groundT=scenery(env);
  // Ground plane
  const tg=new T.PlaneGeometry(750,750,120,120);tg.rotateX(-Math.PI/2);tg.translate(75,-0.15,20);
  const tp=tg.attributes.position;
  for(let i=0;i<tp.count;i++)tp.setY(i,groundY(tp.getX(i),tp.getZ(i)));
  tg.computeVertexNormals();
  const gMesh=new T.Mesh(tg,new T.MeshStandardMaterial({color:env.land,map:groundT,roughness:.95}));
  gMesh.receiveShadow=true;world.add(gMesh);

  // Road mesh
  const rv=[],uv=[],ix=[];
  for(let i=0;i<=N;i++){const pt=P[i%N],t=curve.getTangentAt(i/N%1);
    for(const s of[-1,1]){rv.push(pt.x+t.z*W*s,pt.y+0.04,pt.z-t.x*W*s);uv.push((s+1)/2,i/N*len/14)}
    if(i<N){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rv,3));rg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));rg.setIndex(ix);rg.computeVertexNormals();

  const roadTex=tex((u,v)=>{
    const g=(hash(u*512,v*512)-.5)*26+(noise(u*12,v*12)-.5)*18,rut=Math.exp(-(((Math.abs(u-.5)-.22)/.07)**2));
    if(myEnvIdx==2&&(u<.07||u>.93))return Math.floor(v*12)%2?[210,25,25]:[240,240,240];
    if(myEnvIdx==0){const k=88+g-rut*14;return[k+8,k+2,k-4]}
    if(myEnvIdx==1){const k=150+g-rut*60;return[k,k+6,k+16]}
    if(Math.abs(u-.5)<.009&&Math.floor(v*6)%2)return myEnvIdx==3?[235,190,40]:[235,235,235];
    if(Math.abs(Math.abs(u-.5)-.41)<.008)return[225,225,225];
    const k=62+g-rut*12;return[k,k,k+3];
  },512);
  roadTex.anisotropy=R.capabilities.getMaxAnisotropy();
  const roadN=normalFrom((u,v)=>noise(u*180,v*180),.6,4,1);
  roadTex.encoding=T.sRGBEncoding;
  const road=new T.Mesh(rg,new T.MeshStandardMaterial({map:roadTex,normalMap:roadN,side:T.DoubleSide,roughness:myEnvIdx==1?.45:.85}));
  road.receiveShadow=true;world.add(road);

  // Start / Finish Checkered Line & Overhead Arch
  const p0=P[0],t0=curve.getTangentAt(0),yaw0=Math.atan2(t0.x,t0.z);
  const archGroup=new T.Group();archGroup.position.set(p0.x,p0.y,p0.z);archGroup.rotation.y=yaw0;
  const checkTex=tex((u,v)=>(Math.floor(u*16)+Math.floor(v*4))%2?[255,255,255]:[18,18,18],128);
  const lineMesh=new T.Mesh(new T.PlaneGeometry(W*2,2.6),new T.MeshBasicMaterial({map:checkTex,side:T.DoubleSide}));
  lineMesh.rotation.x=-Math.PI/2;lineMesh.position.y=0.09;archGroup.add(lineMesh);

  const pillarMat=new T.MeshStandardMaterial({color:'#e63946',metalness:.3,roughness:.5});
  for(const s of[-1,1]){const pil=new T.Mesh(new T.BoxGeometry(0.9,8.2,0.9),pillarMat);pil.position.set(s*(W+0.5),4.1,0);pil.castShadow=true;archGroup.add(pil)}
  const banner=new T.Mesh(new T.BoxGeometry(W*2+2,1.9,0.5),new T.MeshBasicMaterial({map:checkTex}));
  banner.position.set(0,7.5,0);banner.castShadow=true;archGroup.add(banner);
  world.add(archGroup);

  // Verge + guardrails (segments that would fold onto the road are skipped)
  const strip=(off1,dy1,off2,dy2,mat)=>{const v=[],id=[];
    for(const q of[-1,1])for(let i=0;i<N;i++){const e=[i,(i+1)%N].map(j=>{const c=P[j],t=curve.getTangentAt(j/N);
        return[[off1,dy1],[off2,dy2]].map(([o,dy])=>[c.x+t.z*o*q,c.y+dy,c.z-t.x*o*q])});
      if(e.some(p=>near(p[0][0],p[0][2])[0]<W-.3))continue;
      const n=v.length/3;v.push(...e[0][0],...e[0][1],...e[1][0],...e[1][1]);id.push(n,n+1,n+2,n+1,n+3,n+2)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(id);g.computeVertexNormals();
    mat.side=T.DoubleSide;const m=new T.Mesh(g,mat);m.receiveShadow=true;world.add(m)};
  const verge=new T.MeshStandardMaterial({color:env.land,roughness:.9});
  strip(W,0,W+4.5,-.02,verge);strip(W+4.5,-.02,W+7,-7,verge);
  strip(W+.6,.35,W+.6,.95,new T.MeshStandardMaterial({color:myEnvIdx==2?'#e63946':'#c5ccd6',roughness:.4,metalness:.5}));

  banners();
  // Trees & Props
  const trunks=[],leaves=[],cacti=[];
  for(let i=0;i<2600&&trees.length<(MOB?300:520);i++){const x=hash(i,1)*380-110,z=hash(i,2)*380-170,[d]=near(x,z);
    if(d<W+7)continue;const y=groundY(x,z),k=.75+hash(i,8)*.7;trees.push([x,z]);
    if(myEnvIdx==0){cacti.push([x,y+3*k,z,.6*k,6*k,0]);for(const q of[-1,1])cacti.push([x+q*1.2*k,y+(3.6+q*.5)*k,z,.32*k,2.4*k,0])}
    else{trunks.push([x,y+1.6*k,z,.3*k,3.2*k,0]);
      for(let j=0;j<6;j++)leaves.push([x,y+(2.6+j*1.15)*k,z,(2.7-j*.38)*k,2.3*k,i+j*2.4,myEnvIdx==1&&j>2?'#dce8ee':env.leaf])}
  }
  if(cacti.length)instanced(new T.CylinderGeometry(1,1,1,12),std2(env.leaf,.85),cacti,true);
  else{instanced(new T.CylinderGeometry(.6,1,1,8),std2('#4a2f1e',1),trunks,true);instanced(pineGeo(),std2('#ffffff',.9,{side:T.DoubleSide}),leaves,true)}

  // People: cheering, standing, walking, chatting
  const add=(u,off,role,n)=>{const c=curve.getPointAt(u),t=curve.getTangentAt(u),x=c.x+t.z*off,z=c.z-t.x*off;if(near(x,z)[0]<W+1)return;
    const h=makeHuman(n);Object.assign(h,{role,u,off,dir:off>0?1:-1,phase:hash(n,5)*6.28});h.g.position.set(x,c.y,z);h.g.lookAt(c.x,c.y,c.z);world.add(h.g);crowds.push(h);return h};
  for(let i=0;i<26;i++){const q=i%2?1:-1;add(((i>>1)*2.4/len-8/len+1)%1,q*(W+1.8+(i%3)*.8),i%3?'cheer':'stand',i)}
  for(let i=0;i<(MOB?18:32);i++)add((i+.5)/(MOB?18:32),(i%2?1:-1)*(W+2.2+hash(i,31)),'walk',i+40);
  for(let i=0;i<10;i++){const u=(i+.3)/10,q=i%2?1:-1,a=add(u,q*(W+2.6),'talk',i+80),b=add((u+1.2/len)%1,q*(W+2.6),'talk',i+90);
    if(a&&b){a.g.lookAt(b.g.position);b.g.lookAt(a.g.position)}}
}

// --- CUSTOM IDLE + DRIVE AUDIO SYSTEM ---
const idleAud=new Audio(),driveAud=new Audio(),aiAud=new Audio();
idleAud.loop=driveAud.loop=aiAud.loop=true;
let audioReady=false;
function setupCarAudio(){
  if(!audioReady)return;
  const c=SUV.CARS[myCarIdx];
  if(!idleAud.src.endsWith(c.idle)){idleAud.src=c.idle;idleAud.volume=0.6;idleAud.play().catch(()=>{})}
  if(!driveAud.src.endsWith(c.drive)){driveAud.src=c.drive;driveAud.volume=0.0;driveAud.play().catch(()=>{})}
  const other=SUV.CARS.find((x,i)=>i!==myCarIdx);
  if(other && !aiAud.src.endsWith(other.drive)){aiAud.src=other.drive;aiAud.volume=0.06;aiAud.play().catch(()=>{})}
}
const clamp01=v=>Math.max(0,Math.min(1,v));
function sound(rpm,gas,kmh,dt){
  if(!audioReady)return;
  if(idleAud.paused)idleAud.play().catch(()=>{});
  if(driveAud.paused)driveAud.play().catch(()=>{});
  if(aiAud.paused)aiAud.play().catch(()=>{});
  const driveTarget=Math.min(1,(gas?0.45:0.05)+(kmh/120)*0.55);
  const idleTarget=Math.max(0,0.65-driveTarget*0.65);
  idleAud.volume=clamp01(idleAud.volume+(idleTarget-idleAud.volume)*Math.min(1,dt*6));
  driveAud.volume=clamp01(driveAud.volume+(driveTarget-driveAud.volume)*Math.min(1,dt*6));
  driveAud.playbackRate+=(0.75+rpm*0.85-driveAud.playbackRate)*Math.min(1,dt*6);
  aiAud.volume=go?0.06:0.02;
}

// Controls
const K={},keys={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',Space:'h'};
onkeydown=e=>{if(e.target.tagName=='INPUT')return;if(keys[e.code]){K[keys[e.code]]=1;e.preventDefault()}if(e.code=='KeyR'&&!mp&&document.body.classList.contains('play'))reset()};onkeyup=e=>{K[keys[e.code]]=0};
document.querySelectorAll('[data-k]').forEach(b=>{b.onpointerdown=()=>K[b.dataset.k]=1;b.onpointerup=b.onpointercancel=b.onpointerleave=()=>K[b.dataset.k]=0;b.oncontextmenu=e=>e.preventDefault()});
let gear='D',wa=0,pa=null;
const wheelEl=$('wheel'),turn=d=>{wa=Math.max(-1080,Math.min(1080,d));wheelEl.style.transform=`rotate(${wa}deg)`};
const ang=e=>{const r=wheelEl.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI};
wheelEl.onpointerdown=e=>{e.preventDefault();pa=ang(e);wheelEl.setPointerCapture(e.pointerId)};
wheelEl.onpointermove=e=>{if(pa===null)return;const n=ang(e);turn(wa+((n-pa+540)%360-180));pa=n};
wheelEl.onpointerup=wheelEl.onpointercancel=()=>{pa=null};
const gears=[...document.querySelectorAll('.g')];
function setGear(g){gear=g;gears.forEach(b=>b.classList.toggle('on',b.textContent==g))}
gears.forEach(b=>b.onclick=()=>{const g=b.textContent;if((g=='R'||gear=='R')&&vl.length()>1.5)return;setGear(g)});

function chooseCars(){
  for(const o of[car,...foes.map(f=>f.g)])if(o){o.traverse(m=>m.geometry&&m.geometry.dispose());S.remove(o)}
  me=SUV.build(SUV.CARS[myCarIdx]);car=me.car;body=me.body;car.scale.setScalar(1.1);ao(3.6,5.6,0,.1,0,car);S.add(car);
  wheels=me.wheels.map((w,i)=>({w,p:me.fronts[i],front:i<2}));
  const slots=[[-4,23.5,-4.2],[-8,25.0,4.2],[-12,26.2,-2.2],[-16,24.5,2.8]];
  foes=SUV.CARS.map((_,i)=>i).filter(i=>i!=myCarIdx).map((i,j)=>{
    const[at,baseV,lane]=slots[j],c=SUV.build(SUV.CARS[i]),g=c.car;g.scale.setScalar(1.1);ao(3.6,5.6,0,.1,0,g);S.add(g);
    return{g,at,baseV,v:baseV,d:(len+at)%len,wh:c.wheels,lane,x:lane,targetX:lane,lap:1};
  });
}

const vl=V(0,0,0),msg=$('msg');
let head=0,steer=0,time=0,lap=1,half=false,go=false,done=false;
let playerDist=0;
function reset(){
  buildTrack();chooseCars();
  const p0=P[0],t0=curve.getTangentAt(0);
  car.position.set(p0.x,p0.y+.04,p0.z);car.rotation.order='YXZ';car.rotation.set(0,Math.atan2(t0.x,t0.z),0);body.rotation.set(0,0,0);for(const k in K)K[k]=0;pa=null;vl.set(0,0,0);head=Math.atan2(t0.x,t0.z);
  steer=time=0;setGear('D');turn(0);lap=1;half=go=done=false;playerDist=0;
  foes.forEach(o=>{o.d=(len+o.at)%len;o.x=o.lane;o.v=o.baseV});
  C.position.set(p0.x-t0.x*10.5,p0.y+4.6,p0.z-t0.z*10.5);last=performance.now();
  msg.textContent='Press GAS to start the race!';
}
let mp=false,paused=false,quick=false,muted=false;
let camMode=0;const CAMS=['3rd Person','1st Person','2nd Person','Top View','360° View'];
function nextCam(){camMode=(camMode+1)%5;$('cam').textContent='📷 '+CAMS[camMode];
  if(car){const p=car.position,h=head;C.position.set(p.x-Math.sin(h)*10.5,p.y+4.6,p.z-Math.cos(h)*10.5)}}
$('cam').onclick=nextCam;addEventListener('keydown',e=>{if(e.code=='KeyC'&&e.target.tagName!='INPUT')nextCam()});
const auds=[idleAud,driveAud,aiAud];
function openMenu(o){paused=o&&!mp;$('pm').hidden=!o;$('set').hidden=true;for(const k in K)K[k]=0;if(paused)auds.forEach(a=>a.pause());last=performance.now()}
function leave(q){netStop();openMenu(false);auds.forEach(a=>a.pause());quick=q;document.body.classList.remove('play');q?showCarMenu():showMode()}
$('mb').onclick=()=>openMenu(!paused);
$('mHome').onclick=()=>leave(false);
$('mCar').onclick=()=>leave(true);
$('mSet').onclick=()=>{$('set').hidden=!$('set').hidden};
$('mSnd').onclick=()=>{muted=!muted;auds.forEach(a=>a.muted=muted);$('mSnd').textContent='Sound: '+(muted?'Off':'On')};
$('re').onclick=()=>{openMenu(false);if(!mp)reset();else if(isHost){send({t:'start',players,env,route});race()}};
msg.onclick=()=>{if(done&&!mp)reset()};

// --- 3-STEP MENU: CAR -> ENVIRONMENT -> ROUTE ---
const menu=$('menu');
const shots=[];
function carShots(){
  if(shots.length)return;applySky(ENVS[1]);
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(32,1.6,.1,100),dl=new T.DirectionalLight('#fff',1.2);
  sc.environment=S.environment;dl.position.set(4,6,5);sc.add(dl,new T.HemisphereLight('#fff','#556',.7));
  cam.position.set(6.2,2.9,6.8);cam.lookAt(0,.8,0);R.setSize(240,150,false);
  SUV.CARS.forEach(c=>{const m=SUV.build(c).car;sc.add(m);R.render(sc,cam);shots.push(R.domElement.toDataURL());sc.remove(m);m.traverse(o=>o.geometry&&o.geometry.dispose())});
  onresize();
}
function trackShot(e,r){
  const c=document.createElement('canvas');c.width=200;c.height=120;const g=c.getContext('2d'),env=ENVS[e];
  const rgb=a=>`rgb(${a.map(v=>v*255|0)})`,sk=g.createLinearGradient(0,0,0,34);sk.addColorStop(0,rgb(env.tc));sk.addColorStop(1,rgb(env.hz));
  g.fillStyle=sk;g.fillRect(0,0,200,34);g.fillStyle=env.land;g.fillRect(0,34,200,86);
  g.fillStyle=e==3?'#2c5324':e==1?'#b8c8da':env.lump;g.beginPath();g.moveTo(0,34);
  for(let x=0;x<=200;x+=25)g.lineTo(x,34-(e==2?3:8+hash(x,e)*(e==3?24:14)));g.lineTo(200,34);g.fill();
  g.fillStyle=env.leaf;for(let i=0;i<40;i++){const x=hash(i,e)*200,y=40+hash(e+7,i)*76;
    if(e==0)g.fillRect(x,y,2,7);else{g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+8);g.lineTo(x-4,y+8);g.fill()}}
  const pts=new T.CatmullRomCurve3(ROUTES[e][r].pts.map(p=>V(...p)),true).getSpacedPoints(120);
  const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(...xs)-x0,h=Math.max(...zs)-z0,s=Math.min(170/w,72/h);
  g.lineJoin='round';g.beginPath();pts.forEach(p=>g.lineTo(100+(p.x-x0-w/2)*s,78-(p.z-z0-h/2)*s));g.closePath();
  const line=(col,wd,dash=[])=>{g.strokeStyle=col;g.lineWidth=wd;g.setLineDash(dash);g.stroke()};
  line(e==2?'#fff':'#0007',10);if(e==2)line('#d71920',10,[5,5]);line(['#a9693c','#dfe8f5','#333','#444'][e],6);
  g.fillStyle='#ff0';g.fillRect(100+(-x0-w/2)*s-4,78-(-z0-h/2)*s-4,8,8);
  return c.toDataURL();
}
function card(box,img,label,on,click){const b=document.createElement('button');b.className='card'+(on?' sel':'');
  b.innerHTML=`<img src="${img}" alt=""><span>${label}</span>`;b.onclick=()=>click(b);box.appendChild(b);return b}
async function startRace(){
  quick=false;menu.style.display='none';document.body.classList.add('play');
  audioReady=true;reset();setupCarAudio();
  try{await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}catch(err){}
}
const screen_=html=>{menu.style.display='block';menu.scrollTop=0;menu.innerHTML=`<div class="scr">${html}</div>`};
const ORDER=[3,1,0,2];
function showStart(){screen_('<button id="start">START</button>');
  $('start').onclick=()=>new URLSearchParams(location.search).get('room')?showLobby():showMode()}
function showMode(){screen_('<h2>Select Mode</h2><button class="big" id="sp">Single Player</button><button class="big" id="mu">Multiplayer</button><button class="back" id="bk">‹ Back</button>');
  $('sp').onclick=()=>showEnvs();$('mu').onclick=()=>showLobby();$('bk').onclick=showStart}
function envPicker(box,e,onEnv,onRoute,sel){
  box.innerHTML='<div class="grid"></div>';const grid=box.firstChild;
  if(e===null)ORDER.forEach(i=>card(grid,trackShot(i,0),ENVS[i].name,false,()=>onEnv(i)));
  else ROUTES[e].forEach((r,i)=>card(grid,trackShot(e,i),r.name,sel&&sel[0]==e&&sel[1]==i,()=>onRoute(e,i)))}
function showEnvs(e=null){screen_(`<h2>${e===null?'Choose Environment':ENVS[e].name}</h2><div id="tr"></div><button class="back" id="bk">‹ Back</button>`);
  envPicker($('tr'),e,showEnvs,(a,i)=>{myEnvIdx=a;myRouteIdx=i;showCarMenu()});
  $('bk').onclick=()=>e===null?showMode():showEnvs()}
function showCarMenu(){
  carShots();screen_('<h2>Choose Your Car</h2><div class="grid" id="mg"></div><button class="card go" id="nx">Start Race</button><br><button class="back" id="bk">‹ Back</button>');
  SUV.CARS.forEach((c,i)=>card($('mg'),shots[i],`${c.n}<small>Top ${c.max} · Pickup ${c.acc}</small>`,i==myCarIdx,b=>{
    myCarIdx=i;$('mg').querySelectorAll('.card').forEach(x=>x.classList.toggle('sel',x==b))}));
  $('nx').onclick=startRace;$('bk').onclick=()=>quick?showMode():showEnvs(myEnvIdx);
}
showStart();

// UI drawing
const mc=$('map').getContext('2d'),tc=$('tach').getContext('2d');
function drawUI(kmh,rpm){
  mc.clearRect(0,0,110,110);
  if(!P.length)return;
  let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  for(const p of P){if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.z<minZ)minZ=p.z;if(p.z>maxZ)maxZ=p.z}
  const sc=90/Math.max(1,maxX-minX,maxZ-minZ),ox=(110-(maxX-minX)*sc)/2,oz=(110-(maxZ-minZ)*sc)/2;
  const mp=(x,z)=>[ox+(x-minX)*sc,110-(oz+(z-minZ)*sc)];
  mc.strokeStyle='#fff';mc.lineWidth=3.5;mc.beginPath();P.forEach((p,i)=>mc[i?'lineTo':'moveTo'](...mp(p.x,p.z)));mc.stroke();
  foes.forEach(o=>{mc.fillStyle='#4af';mc.beginPath();mc.arc(...mp(o.g.position.x,o.g.position.z),3,0,7);mc.fill()});
  mc.fillStyle='#f80';mc.beginPath();mc.arc(...mp(car.position.x,car.position.z),4.8,0,7);mc.fill();

  tc.setTransform(2,0,0,2,0,0);tc.clearRect(0,0,182,83);
  tc.fillStyle='rgba(10,16,28,.65)';tc.fillRect(0,0,182,83);tc.strokeStyle='#fff';tc.lineWidth=2;tc.strokeRect(1,1,180,81);
  for(let i=0;i<10;i++){const bh=10+i*3.4;tc.fillStyle=i<Math.round(rpm*10)?(i>7?'#ff5a47':'#ffb347'):'#6b7688';tc.fillRect(14+i*16,50-bh,9,bh)}
  const n=Math.min(4,kmh/20|0);
  tc.textAlign='left';tc.fillStyle='#fff';tc.font='22px sans-serif';tc.fillText(kmh+' km/h',14,74);
  tc.textAlign='right';tc.fillStyle='#ffb347';tc.font='bold 16px sans-serif';tc.fillText(gear=='R'?'R':['1st','2nd','3rd','4th','5th'][n],168,74);
}

// ---- Cockpit (1st person), mirrors and 360° camera ----
const cockpit=new T.Group();cockpit.visible=false;C.add(cockpit);S.add(C);
const mirrorRT=new T.WebGLRenderTarget(320,160);mirrorRT.texture.encoding=T.sRGBEncoding;mirrorRT.texture.repeat.x=-1;mirrorRT.texture.offset.x=1;
const rearCam=new T.PerspectiveCamera(50,2,.5,400);let wheel3d;
{const dark=std2('#17181b',.7),trim=std2('#2b2e34',.5),hoodM=std2('#b3121b',.25,{metalness:.6});
 const box=(w,h,d,m,x,y,z,rz=0)=>{const o=part(cockpit,new T.BoxGeometry(w,h,d),m,x,y,z);o.rotation.z=rz;return o};
 box(2,.1,1.3,hoodM,.2,-.62,-2.1);box(3.6,.3,.3,dark,0,-.6,-1.05);box(3.6,.03,.34,trim,0,-.44,-1.05);
 box(.1,1.4,.06,dark,-1.33,.1,-1.05,-.35);box(.1,1.4,.06,dark,1.33,.1,-1.05,.35);box(3,.14,.06,dark,0,.66,-1.05);
 wheel3d=new T.Group();wheel3d.position.set(0,-.47,-.82);cockpit.add(wheel3d);
 part(wheel3d,new T.TorusGeometry(.25,.03,10,40),std2('#0c0c0d',.6),0,0,0);
 for(const a of[0,Math.PI,-Math.PI/2]){const s=part(wheel3d,new T.BoxGeometry(.24,.04,.025),trim,Math.cos(a)*.12,Math.sin(a)*.12,0);s.rotation.z=a}
 part(wheel3d,new T.CylinderGeometry(.06,.06,.04,20),dark,0,0,0).rotation.x=1.57;
 const mm=new T.MeshBasicMaterial({map:mirrorRT.texture,toneMapped:false});
 const mirror=(w,h,x,y)=>{box(w+.04,h+.04,.02,dark,x,y,-1.01);part(cockpit,new T.PlaneGeometry(w,h),mm,x,y,-.995)};
 mirror(.4,.22,-1.08,-.2);mirror(.4,.22,1.08,-.2);mirror(.44,.15,.25,.48)}
let orbA=.8,orbH=5,drag=null;
R.domElement.onpointerdown=e=>{drag=[e.clientX,e.clientY];R.domElement.setPointerCapture(e.pointerId)};
R.domElement.onpointermove=e=>{if(!drag||camMode!=4)return;orbA-=(e.clientX-drag[0])*.012;orbH=Math.max(1.5,Math.min(14,orbH+(e.clientY-drag[1])*.04));drag=[e.clientX,e.clientY]};
R.domElement.onpointerup=R.domElement.onpointercancel=()=>{drag=null};
function renderMirror(){
  cockpit.visible=camMode==1&&document.body.classList.contains('play');
  if(car)car.visible=!cockpit.visible;
  if(!cockpit.visible)return;
  const p=car.position;rearCam.position.set(p.x-Math.sin(head)*1.6,p.y+2,p.z-Math.cos(head)*1.6);
  rearCam.lookAt(p.x-Math.sin(head)*20,p.y+1,p.z-Math.cos(head)*20);wheel3d.rotation.z=-wa*Math.PI/180;
  cockpit.visible=false;R.shadowMap.autoUpdate=false;R.setRenderTarget(mirrorRT);R.render(S,rearCam);R.setRenderTarget(null);R.shadowMap.autoUpdate=true;cockpit.visible=true;
}

let last=performance.now();
function step(dt,now){
  if(!P.length||!car)return;
  const p=car.position,[d,k]=near(p.x,p.z),off=d>W;
  const f=V(Math.sin(head),0,Math.cos(head)),side=V(f.z,0,-f.x);
  let a=vl.dot(f),s=vl.dot(side);
  const inp=done||(mp&&performance.now()<goAt)?{d:1}:K,low=gear=='L',dir=gear=='R'?-1:1,mu=myEnvIdx==1&&!off?0.9:off?(low?1.2:0.85):1.25;
  if(inp.u){go=true;if(!done)msg.textContent='';a+=dir*(low?15:SUV.CARS[myCarIdx].acc)*dt*Math.max(0,1-Math.abs(a)/(low?19:dir<0?10:SUV.CARS[myCarIdx].max))}
  if(inp.d)a-=Math.sign(a)*Math.min(Math.abs(a),mu*30*dt);
  a-=a*(off&&!low?0.95:0.08)*dt+a*Math.abs(a)*.0025*dt;
  s-=Math.sign(s)*Math.min(Math.abs(s),(inp.h?.25:1)*mu*42*dt);
  vl.copy(f).multiplyScalar(a).addScaledVector(side,s);

  if(pa===null&&wa)turn(Math.abs(wa)<.5?0:wa*Math.exp(-6*dt));
  const lock=K.l?-1:K.r?1:wa/1080;
  steer+=(-lock*.52/(1+Math.abs(a)*.02)-steer)*Math.min(1,8*dt);
  const yaw=Math.max(-2.6,Math.min(2.6,a*Math.tan(steer)/2.8));
  head+=yaw*(inp.h?1.5:1)*dt;
  p.addScaledVector(vl,dt);
  p.y+=(roadY(p.x,p.z)-p.y)*Math.min(1,dt*10);

  // Guardrail soft bounce
  const tn=curve.getTangentAt(k/N),nx=-tn.z,nz=tn.x,lat=(p.x-P[k].x)*nx+(p.z-P[k].z)*nz,lim=W-.4;
  if(Math.abs(lat)>lim){const q=Math.sign(lat),ex=lat-q*lim;p.x-=nx*ex;p.z-=nz*ex;const vn=(vl.x*nx+vl.z*nz)*q;if(vn>0){vl.x-=nx*q*vn*0.8;vl.z-=nz*q*vn*0.8}}

  body.rotation.z+=(yaw*a*.004-body.rotation.z)*.1;
  body.rotation.x+=((inp.d&&a>2?.04:inp.u?-.025:0)-body.rotation.x)*.1;
  car.rotation.y=head;car.rotation.x=-Math.atan((roadY(p.x+f.x*2,p.z+f.z*2)-roadY(p.x-f.x*2,p.z-f.z*2))/4);
  for(const w of wheels){w.w.rotation.x+=a*dt/.52;if(w.front)w.p.rotation.y=-lock*.52}

  // Competitive AI Racers with rubber-banding & lane overtaking
  playerDist=(lap-1)*len+(k/N)*len;
  for(const o of foes){
    if(o.net){const m=o.tg,u=Math.min(1,dt*10),old=o.g.position.clone();o.g.position.lerp(V(m.x,m.y,m.z),u);
      o.g.rotation.y+=Math.atan2(Math.sin(m.h-o.g.rotation.y),Math.cos(m.h-o.g.rotation.y))*u;
      for(const w of o.wh)w.rotation.x+=old.distanceTo(o.g.position)/.5;
      const dx=p.x-o.g.position.x,dz=p.z-o.g.position.z,r=Math.hypot(dx,dz);if(r<3.1&&r>0){p.x+=dx/r*(3.1-r)*.35;p.z+=dz/r*(3.1-r)*.35}continue}
    if(go){
      const gap=playerDist-o.d;
      const targetV=o.baseV+(gap>25?5.5:gap<-25?-4:0);
      o.v+=(targetV-o.v)*Math.min(1,dt*1.5);
      o.d+=o.v*dt;
      for(const w of o.wh)w.rotation.x+=o.v*dt/.5;
    }
    const q=((o.d%len)+len)%len/len,c=curve.getPointAt(q),t=curve.getTangentAt(q);
    o.g.position.set(c.x+t.z*o.x,c.y+.04,c.z-t.x*o.x);
    o.g.rotation.y=Math.atan2(t.x,t.z);
    // Smooth collision
    const dx=p.x-o.g.position.x,dz=p.z-o.g.position.z,r=Math.hypot(dx,dz);
    if(r<3.1&&r>0){const cx=dx/r,cz=dz/r,ov=3.1-r;p.x+=cx*ov*.35;p.z+=cz*ov*.35;o.x=Math.max(-W+2,Math.min(W-2,o.x-(cx*t.z-cz*t.x)*ov*.6))}
  }


  const kmh=Math.abs(a*3.6)|0,rpm=Math.min(1,.12+(Math.abs(a)%(low?17:13))/(low?17:13)*.6+(inp.u?.25:0));
  sound(rpm,inp.u,kmh,dt);
  const prog=playerDist-(!half&&k>N*.7&&lap==1?len:0);if(mp)netTick(now,prog);me.brake.emissive.setHex(inp.d?0xff1500:0x550000);me.brake.emissiveIntensity=inp.d?2.5:1;
  drawUI(kmh,rpm);
  $('lap').textContent=`Lap ${lap}/3 · ${time.toFixed(1)}s · ${mp?'Position '+(1+foes.filter(o=>o.prog>prog).length)+'/'+(foes.length+1):ENVS[myEnvIdx].name}`;

  if(go&&!done){time+=dt;if(k>N*.45&&k<N*.55)half=true;
    if(half&&k<N*.05){half=false;if(++lap>3){lap=3;done=true;msg.textContent='🏁 Finished! '+time.toFixed(1)+'s · Tap to race again'}}}

  // Camera views: 3rd (original), 1st (driver seat), 2nd (front, facing the car), top
  const at=(x,y,z)=>V(p.x+f.x*z+f.z*x,p.y+y,p.z+f.z*z-f.x*x);
  if(camMode==1){C.position.copy(at(-.4,2.02,.15));C.lookAt(at(-.25,1.5,14))}
  else{const q=camMode==4?at(Math.sin(orbA)*10,orbH,-Math.cos(orbA)*10):camMode==2?at(0,2.8,10):camMode==3?at(0,42,-6):at(0,4.6,-10.5);C.position.lerp(q,1-Math.exp(-(camMode==2?12:6)*dt));
    C.lookAt(camMode==2||camMode==4?at(0,1.2,0):camMode==3?at(0,0,6):at(0,1.6,5))}
  effects(dt,now,a,s,inp,off,f);
  sun.position.copy(p).addScaledVector(sunDir,100);sun.target.position.copy(p);sky.position.copy(p);
}

function loop(now){
  const dt=document.body.classList.contains('play')&&innerWidth>innerHeight?Math.max(0,Math.min((now-last)/1000,.05)):0;
  last=now;if(document.body.classList.contains('play')&&!paused)step(dt,now);renderMirror();R.render(S,C);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
