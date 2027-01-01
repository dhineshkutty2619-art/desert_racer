const T=THREE,R=new T.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(R.domElement);
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.ACESFilmicToneMapping;R.outputEncoding=T.sRGBEncoding;
const S=new T.Scene();S.fog=new T.Fog('#dbe8f2',90,420);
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
const sun=new T.DirectionalLight('#fff4e0',1.15);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=4;sun.shadow.bias=-.0005;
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
const paint=new T.MeshPhysicalMaterial({color:c.col,metalness:.6,roughness:.2,clearcoat:1,clearcoatRoughness:.04});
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

function buildTrack(){
  clearWorld(world);while(world.children.length)world.remove(world.children[0]);
  crowds=[];trees=[];
  const env=ENVS[myEnvIdx],rt=ROUTES[myEnvIdx][myRouteIdx];
  W=env.w;
  applySky(env);
  S.fog.color.set(env.fog);hemi.color.set(env.sky);hemi.groundColor.set(env.gnd);sun.color.set(env.sun);

  curve=new T.CatmullRomCurve3(rt.pts.map(p=>V(p[0],p[1],p[2])),true);
  P=curve.getSpacedPoints(N);len=curve.getLength();

  // Ground plane
  const tg=new T.PlaneGeometry(750,750,120,120);tg.rotateX(-Math.PI/2);tg.translate(75,-0.15,20);
  const tp=tg.attributes.position;
  for(let i=0;i<tp.count;i++)tp.setY(i,groundY(tp.getX(i),tp.getZ(i)));
  tg.computeVertexNormals();
  const gMesh=new T.Mesh(tg,new T.MeshStandardMaterial({color:env.land,roughness:.9}));
  gMesh.receiveShadow=true;world.add(gMesh);

  // Road mesh
  const rv=[],uv=[],ix=[];
  for(let i=0;i<=N;i++){const pt=P[i%N],t=curve.getTangentAt(i/N%1);
    for(const s of[-1,1]){rv.push(pt.x+t.z*W*s,pt.y+0.04,pt.z-t.x*W*s);uv.push((s+1)/2,i/N*len/14)}
    if(i<N){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rv,3));rg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));rg.setIndex(ix);rg.computeVertexNormals();

  const roadTex=tex((u,v)=>{
    if(myEnvIdx==2){ // F1 Track with Red/White curbs
      if(u<0.07||u>0.93)return Math.floor(v*12)%2?[220,25,25]:[245,245,245];
      if(Math.abs(u-0.5)<0.01&&Math.floor(v*6)%2)return[240,240,240];
      const k=42+noise(u*60,v*60)*18;return[k,k,k+3];
    }
    if(myEnvIdx==0){const k=170+noise(u*30,v*30)*35;return[k,k*0.62,k*0.35]} // Desert
    if(myEnvIdx==1){const k=185+noise(u*20,v*20)*30;return[k,k+5,k+15]} // Snow
    const k=55+noise(u*40,v*40)*20;return[k,k,k]; // Hill station asphalt
  });
  roadTex.encoding=T.sRGBEncoding;
  const road=new T.Mesh(rg,new T.MeshStandardMaterial({map:roadTex,side:T.DoubleSide,roughness:myEnvIdx==1?.45:.85}));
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

  // Trees & Props
  const leafMat=new T.MeshStandardMaterial({color:env.leaf,roughness:.85}),trunkMat=new T.MeshStandardMaterial({color:'#4a2f1e'});
  for(let i=0;i<420&&trees.length<180;i++){const x=hash(i,1)*380-110,z=hash(i,2)*380-170,[d,k]=near(x,z);
    if(d<W+8)continue;const y=groundY(x,z);
    trees.push([x,z]);
    const put=(geo,mat,dx,dy)=>{const m=new T.Mesh(geo,mat);m.position.set(x+dx,y+dy,z);m.castShadow=true;world.add(m)};
    if(myEnvIdx==0){put(new T.CylinderGeometry(.6,.7,6,8),leafMat,0,3);
      for(const s of[-1,1]){put(new T.BoxGeometry(1.4,.5,.5),leafMat,s*1,3+s*.6);put(new T.CylinderGeometry(.3,.3,2,8),leafMat,s*1.6,4+s*.6)}}
    else{put(new T.CylinderGeometry(.45,.65,2.2,6),trunkMat,0,1.1);put(new T.ConeGeometry(2.8,7.5,7),leafMat,0,5.5);
      if(myEnvIdx==1)put(new T.ConeGeometry(1.35,3.2,7),new T.MeshStandardMaterial({color:'#ffffff'}),0,7.8)}
  }

  // Cheering Crowd (NPC Spectators) near Start/Finish & Corners
  const shirtCols=[0xff4444,0x44aaff,0xffcc00,0x44dd66,0xff66cc,0xffffff];
  for(let i=0;i<N;i+=5){
    const nearStart=(i<12||i>N-10);
    if(!nearStart && i%15!==0)continue;
    const t=curve.getTangentAt(i/N),pt=P[i];
    for(const side of[-1,1]){
      const count=nearStart?3:2;
      for(let c=0;c<count;c++){
        const off=(W+1.9+c*0.85)*side,sx=pt.x+t.z*off+(hash(i,c)-.5)*2,sz=pt.z-t.x*off+(hash(c,i)-.5)*2;
        if(near(sx,sz)[0]<W+1)continue;
        const g=new T.Group();
        const bodyM=new T.Mesh(new T.CylinderGeometry(.22,.28,.95,6),new T.MeshStandardMaterial({color:shirtCols[(i+c)%shirtCols.length]}));
        bodyM.position.y=.65;g.add(bodyM);
        const headM=new T.Mesh(new T.SphereGeometry(.2,8,6),new T.MeshStandardMaterial({color:'#f1c27d'}));
        headM.position.y=1.3;g.add(headM);
        g.position.set(sx,pt.y,sz);g.lookAt(pt.x,pt.y,pt.z);
        world.add(g);
        crowds.push({g,baseY:pt.y,phase:hash(i+c,side)*6.28});
      }
    }
  }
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
const auds=[idleAud,driveAud,aiAud];
function openMenu(o){paused=o&&!mp;$('pm').hidden=!o;$('set').hidden=true;for(const k in K)K[k]=0;if(paused)auds.forEach(a=>a.pause());last=performance.now()}
function leave(q){netStop();openMenu(false);auds.forEach(a=>a.pause());quick=q;document.body.classList.remove('play');showCarMenu()}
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
function showCarMenu(){
  carShots();menu.style.display='block';menu.scrollTop=0;
  menu.innerHTML='<h2>1. Choose your car</h2><div class="grid" id="mg"></div><button class="card go" id="nx">Choose track</button>';
  SUV.CARS.forEach((c,i)=>card($('mg'),shots[i],`${c.n}<small>Top ${c.max} · Pickup ${c.acc}</small>`,i==myCarIdx,b=>{
    myCarIdx=i;$('mg').querySelectorAll('.card').forEach(x=>x.classList.toggle('sel',x==b))}));
  if(quick)$('nx').textContent='Drive this car';
  $('nx').onclick=quick?startRace:showTrackMenu;
  $('nx').insertAdjacentHTML('afterend',' <button class="card go" id="fr">Play with friends</button>');$('fr').onclick=()=>showLobby();
}
function showTrackMenu(){
  menu.scrollTop=0;menu.innerHTML='<h2>2. Choose a track</h2><div id="tr"></div><button class="card go" id="bk">Change car</button>';
  for(const e of[0,3,1,2]){
    $('tr').insertAdjacentHTML('beforeend',`<h3>${ENVS[e].name}</h3><div class="grid"></div>`);
    const box=$('tr').lastElementChild;
    ROUTES[e].forEach((r,i)=>card(box,trackShot(e,i),(i+1)+'. '+r.name,e==myEnvIdx&&i==myRouteIdx,()=>{myEnvIdx=e;myRouteIdx=i;startRace()}));
  }
  $('bk').onclick=showCarMenu;
}
showCarMenu();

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

  // Cheering crowd animation
  for(const cr of crowds){cr.g.position.y=cr.baseY+Math.abs(Math.sin(now*0.006+cr.phase))*0.28}

  const kmh=Math.abs(a*3.6)|0,rpm=Math.min(1,.12+(Math.abs(a)%(low?17:13))/(low?17:13)*.6+(inp.u?.25:0));
  sound(rpm,inp.u,kmh,dt);
  const prog=playerDist-(!half&&k>N*.7&&lap==1?len:0);if(mp)netTick(now,prog);me.brake.emissive.setHex(inp.d?0xff1500:0x550000);
  drawUI(kmh,rpm);
  $('lap').textContent=`Lap ${lap}/3 · ${time.toFixed(1)}s · ${mp?'Position '+(1+foes.filter(o=>o.prog>prog).length)+'/'+(foes.length+1):ENVS[myEnvIdx].name}`;

  if(go&&!done){time+=dt;if(k>N*.45&&k<N*.55)half=true;
    if(half&&k<N*.05){half=false;if(++lap>3){lap=3;done=true;msg.textContent='🏁 Finished! '+time.toFixed(1)+'s · Tap to race again'}}}

  C.position.lerp(V(p.x-f.x*10.5,p.y+4.6,p.z-f.z*10.5),1-Math.exp(-6*dt));
  C.lookAt(p.x+f.x*5,p.y+1.6,p.z+f.z*5);
  sun.position.copy(p).addScaledVector(sunDir,100);sun.target.position.copy(p);sky.position.copy(p);
}

function loop(now){
  const dt=document.body.classList.contains('play')&&innerWidth>innerHeight?Math.max(0,Math.min((now-last)/1000,.05)):0;
  last=now;if(document.body.classList.contains('play')&&!paused)step(dt,now);R.render(S,C);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
