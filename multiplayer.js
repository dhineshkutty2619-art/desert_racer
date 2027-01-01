// Multiplayer: 2-5 players, host relays (PeerJS / WebRTC)
const PRE='venkrally-',esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let peer=null,conns=[],players=[],room='',isHost=false,myId=0,nextId=1,env=0,route=0,goAt=0,lastSend=0,finished=[];
const me_=()=>players.find(p=>p.id==myId);
const send=(m,skip)=>conns.forEach(c=>c!==skip&&c.open&&c.send(m));
let picked=false,hostEnv=null,changing=false;
function netStop(){const old=peer;peer=null;conns=[];players=[];mp=false;finished=[];goAt=0;if(old)old.destroy()}
function home(text){netStop();document.body.classList.remove('play');auds.forEach(a=>a.pause());showMode();if(text)menu.firstChild.insertAdjacentHTML('afterbegin',`<h3>${text}</h3>`)}

function showLobby(){
  netStop();const code=new URLSearchParams(location.search).get('room')||'';
  screen_(`<h2>Multiplayer</h2><input id="nm" maxlength="12" placeholder="Your name"><br><button class="big" id="mk">Create</button>
  <br><input id="cd" maxlength="4" placeholder="ROOM CODE" value="${esc(code)}"><button class="big" id="jn">Join</button><h3 id="er"></h3><button class="back" id="bk">‹ Back</button>`);
  const name=()=>$('nm').value.trim()||'Player';
  const ready=()=>{if(window.DEMO||!window.Peer){$('er').textContent=window.DEMO?'Multiplayer does not connect in this demo':'Check your internet connection';return false}return true};
  $('mk').onclick=()=>ready()&&hostRoom(name());
  $('jn').onclick=()=>{const c=$('cd').value.trim().toUpperCase();if(c.length!=4)$('er').textContent='Enter the 4-letter code';else if(ready())joinRoom(name(),c)};
  $('bk').onclick=showMode;
}
function hostRoom(name){
  netStop();isHost=true;myId=0;nextId=1;
  room=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
  players=[{id:0,name,car:-1}];picked=false;hostEnv=null;changing=false;$('er').textContent='Creating room…';
  peer=new Peer(PRE+room);
  peer.on('open',()=>mp||sync());
  peer.on('disconnected',()=>peer&&!peer.destroyed&&peer.reconnect());
  peer.on('error',e=>{if(!mp&&$('er'))$('er').textContent='Error: '+e.type});
  peer.on('connection',c=>{
    c.on('data',m=>hostGot(c,m));
    c.on('close',()=>{if(!conns.includes(c))return;conns=conns.filter(x=>x!==c);if(c.pid==null)return;players=players.filter(p=>p.id!=c.pid);gone(c.pid);send({t:'gone',id:c.pid});if(!mp)sync()});
  });
}
function hostGot(c,m){
  if(m.t=='join'){
    if(mp||players.length>=5){c.send({t:'no',why:mp?'The race has already started':'Room is full (5 players)'});return}
    c.pid=nextId++;conns.push(c);players.push({id:c.pid,name:String(m.name).slice(0,12),car:-1});c.send({t:'you',id:c.pid});sync();
  }else if(c.pid==null)return;
  else if(m.t=='car'){const p=players.find(p=>p.id==c.pid);if(!mp&&players[0].car>=0&&SUV.CARS[m.car]&&!players.some(x=>x.car==m.car)){p.car=m.car;sync()}}
  else if(m.t=='s'||m.t=='fin'){m.id=c.pid;got(m);send(m,c)}
}
function sync(){send({t:'lobby',players,env,route,room});lobby()}
function joinRoom(name,code){
  netStop();isHost=false;room=code;changing=false;$('er').textContent='Connecting…';
  peer=new Peer();
  peer.on('error',e=>{if($('er'))$('er').textContent=e.type=='peer-unavailable'?'No room with that code':'Error: '+e.type});
  peer.on('open',()=>{const c=peer.connect(PRE+code,{reliable:true});conns=[c];
    c.on('open',()=>c.send({t:'join',name}));c.on('data',got);c.on('close',()=>conns[0]===c&&home('The host left'))});
}
function got(m){
  if(m.t=='you')myId=m.id;
  else if(m.t=='no')home(m.why);
  else if(m.t=='lobby'){players=m.players;env=m.env;route=m.route;room=m.room;mp=false;lobby()}
  else if(m.t=='start'){players=m.players;env=m.env;route=m.route;race()}
  else if(m.t=='gone'){players=players.filter(p=>p.id!=m.id);gone(m.id)}
  else if(m.t=='s'){const o=foes.find(o=>o.id==m.id);if(o){o.tg=m;o.prog=m.prog}}
  else if(m.t=='fin'){const p=players.find(p=>p.id==m.id);if(p&&!finished.some(f=>f.id==m.id))finished.push({id:m.id,name:p.name,time:+m.time});results()}
}
function lobby(){
  const mine=me_();if(!mine)return;carShots();
  const link=location.protocol.startsWith('http')?location.href.split('?')[0]+'?room='+room:'';
  const host=players.find(p=>p.id==0),head_=`<h2>Room: ${esc(room)}</h2><p>${players.map(p=>esc(p.name)+(p.id==0?' ★':'')+' – '+(p.car<0?'choosing…':SUV.CARS[p.car].n)).join('<br>')}</p>`;
  const foot=(link?'<button class="back" id="cp">Copy link</button> ':'')+'<button class="back" id="lv">Leave</button>';
  if(mine.car<0||changing){
    const wait=!isHost&&host.car<0;
    screen_(head_+`<h3>${wait?'Host chooses first…':'Choose your car'}</h3><div class="grid" id="mg"></div>`+foot);
    SUV.CARS.forEach((c,i)=>{const other=players.find(p=>p.car==i&&p.id!=myId);
      const b=card($('mg'),shots[i],c.n+(other?`<small>🔒 ${esc(other.name)}</small>`:''),mine.car==i,()=>{changing=false;
        if(isHost){mine.car=i;sync()}else{conns[0].send({t:'car',car:i});lobby()}});b.disabled=wait||!!other});
  }else if(!isHost){
    screen_(head_+'<div class="spin"></div><h3>Waiting for Host to select the track and start...</h3><button class="back" id="ch">Change car</button> '+foot);
  }else{
    const ok=picked&&players.length>1&&players.every(p=>p.car>=0);
    screen_(head_+`<h3>${picked?'Track: '+ENVS[env].name+' – '+ROUTES[env][route].name:'Choose environment'}</h3><div id="tr"></div>
    <button class="card go" id="st" ${ok?'':'disabled'}>Start (${players.length}/5)</button><br>${hostEnv===null?'':'<button class="back" id="al">‹ Environments</button> '}<button class="back" id="ch">Change car</button> `+foot);
    envPicker($('tr'),hostEnv,e=>{hostEnv=e;lobby()},(e,r)=>{env=e;route=r;picked=true;sync()},picked?[env,route]:null);
    if($('al'))$('al').onclick=()=>{hostEnv=null;lobby()};
    $('st').onclick=()=>{send({t:'start',players,env,route});race()};
  }
  if($('ch'))$('ch').onclick=()=>{changing=true;lobby()};
  if(link)$('cp').onclick=()=>navigator.clipboard.writeText(link).then(()=>$('cp').textContent='Copied').catch(()=>$('cp').textContent=room);
  $('lv').onclick=()=>home();
}
function tag(text){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');
  g.font='bold 34px sans-serif';g.textAlign='center';g.lineWidth=6;g.strokeText(text,128,44);g.fillStyle='#fff';g.fillText(text,128,44);
  const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));s.scale.set(4,1,1);s.position.y=2.9;return s}
function race(){
  const mine=me_();mp=true;finished=[];myCarIdx=mine.car;myEnvIdx=env;myRouteIdx=route;
  startRace();
  foes.forEach(o=>S.remove(o.g));
  const slot=i=>{const d=len-3-Math.floor(i/2)*7,q=d/len,c=curve.getPointAt(q),t=curve.getTangentAt(q),x=i%2?3.5:-3.5;
    return{x:c.x+t.z*x,y:c.y+.04,z:c.z-t.x*x,h:Math.atan2(t.x,t.z)}};
  foes=[];
  players.forEach((p,i)=>{const s=slot(i);
    if(p.id==myId){car.position.set(s.x,s.y,s.z);head=car.rotation.y=s.h;C.position.set(s.x-Math.sin(s.h)*10.5,s.y+4.6,s.z-Math.cos(s.h)*10.5);return}
    const b=SUV.build(SUV.CARS[p.car]),g=b.car;g.scale.setScalar(1.1);ao(3.6,5.6,0,.1,0,g);g.add(tag(p.name));S.add(g);
    g.position.set(s.x,s.y,s.z);g.rotation.y=s.h;foes.push({g,id:p.id,wh:b.wheels,tg:s,prog:-3,net:true})});
  goAt=performance.now()+4000;
}
function gone(id){foes=foes.filter(o=>{if(o.id!=id)return true;S.remove(o.g);return false})}
function results(){if(done)msg.innerHTML=finished.sort((a,b)=>a.time-b.time).map((f,i)=>`${i+1}. ${esc(f.name)} — ${f.time.toFixed(1)}s`).join('<br>')}
function netTick(now,prog){
  const wait=Math.ceil((goAt-now)/1000);
  if(goAt){msg.textContent=wait>0?Math.min(3,wait):'GO!';if(wait<=0){go=true;if(now>goAt+900){goAt=0;msg.textContent=''}}}
  if(now-lastSend>66){lastSend=now;const m={t:'s',id:myId,x:car.position.x,y:car.position.y,z:car.position.z,h:head,prog};send(m)}
  if(done&&!finished.some(f=>f.id==myId)){const m={t:'fin',id:myId,time};got(m);send(m)}
}

