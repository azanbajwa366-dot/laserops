// LASER OPS server: node server.js  (no npm install needed)
const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
const PORT=+process.env.PORT||8443,DM=[22,55,17,27,75,95],RT=[170,450,75,100,800,1200];
const room={h:0,ammo:'l',mode:'f',lk:0,st:0},P={},C={};
const out=(r,o)=>r.write('data:'+JSON.stringify(o)+'\n\n');
const bc=o=>Object.values(C).forEach(c=>c.res&&out(c.res,o));
const snap=()=>bc({t:'S',room,P});
const live=c=>c&&c.res&&Date.now()-c.ls<8000;
function drop(id){const c=C[id];if(!c)return;clearTimeout(c.to);try{c.res&&c.res.end()}catch(e){}delete C[id];delete P[id];
 if(room.h==id)room.h=+Object.keys(P).sort((a,b)=>a-b)[0]||0;if(!Object.keys(P).length){room.st=0;room.lk=0}snap()}
function sse(req,res,q){const id=+q.get('id'),sid=q.get('sid'),n=(q.get('n')||'P'+id).slice(0,10),c=C[id];let err='';
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive','X-Accel-Buffering':'no'});
 if(!(id>=1&&id<=20))err='Invalid player slot';
 else if(c&&c.sid!=sid&&live(c))err='Player '+id+' abhi sach mein connected hai — koi aur slot lo';
 else if(!c&&room.lk)err='Room LOCKED hai (host ne band kiya)';
 else if(!c&&room.st)err='Match chal raha hai, ab join nahi ho sakta';
 if(err){out(res,{t:'err',m:err});return res.end()}
 if(c){clearTimeout(c.to);try{c.res&&c.res.end()}catch(e){}}
 const cc=C[id]={res,sid,ls:Date.now(),to:0};
 if(!P[id]){P[id]={id,n,hp:100,k:0,d:0,tm:0};if(!room.h||!P[room.h])room.h=id}else P[id].n=n;
 snap();const hb=setInterval(()=>res.write(':\n\n'),4000);
 req.on('close',()=>{clearInterval(hb);if(C[id]===cc){cc.res=null;cc.to=setTimeout(()=>drop(id),6000)}})}
function msg(m){const id=+m.id,c=C[id],p=P[id],now=Date.now();if(!c||c.sid!=m.sid||!p)return;c.ls=now;
 if(m.t=='cfg'){if(m.k=='tm')p.tm=+m.v?1:0;else if(room.h==id&&!room.st){
  if(m.k=='ammo'&&'lu'.includes(m.v))room.ammo=m.v;if(m.k=='mode'&&'ft'.includes(m.v))room.mode=m.v;if(m.k=='lk')room.lk=+m.v?1:0}snap()}
 else if(m.t=='start'){if(room.h==id&&!room.st){room.st=1;room.lk=1;Object.values(P).forEach(q=>{q.hp=100;q.k=0;q.d=0;q.dead=0});snap();bc({t:'go'})}}
 else if(m.t=='end'){if(room.h==id&&room.st){room.st=0;room.lk=0;Object.values(P).forEach(q=>{q.hp=100;q.dead=0});snap();bc({t:'end'})}}
 else if(m.t=='f'&&room.st&&!p.dead){const g=m.g|0;if(!(g>=0&&g<6)||now-(p.lf||0)<RT[g]*.8)return;p.lf=now;bc({t:'f',id,g});
  const to=+m.to,q=P[to];
  if(q&&to!=id&&q.hp>0&&!(room.mode=='t'&&q.tm==p.tm)){ // server decides damage, friendly-fire blocked in teams
   const z=Math.max(.4,Math.min(1,+m.z||.4)),cr=m.c?1:0,d=Math.round(DM[g]*z*(cr?1.5:1));q.hp=Math.max(0,q.hp-d);bc({t:'h',f:id,to,d,c:cr,hp:q.hp});
   if(q.hp<=0){q.dead=1;p.k++;q.d++;bc({t:'x',f:id,to,g});snap();setTimeout(()=>{if(P[to]){q.hp=100;q.dead=0;bc({t:'r',id:to});snap()}},4500)}}}
 else if(m.t=='l')drop(id)}
const H=(req,res)=>{const u=new URL(req.url,'http://x');
 if(u.pathname=='/events')return sse(req,res,u.searchParams);
 if(u.pathname=='/msg'&&req.method=='POST'){let b='';req.on('data',d=>b+=d);req.on('end',()=>{try{msg(JSON.parse(b))}catch(e){}res.writeHead(204);res.end()});return}
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});fs.createReadStream(path.join(__dirname,'index.html')).pipe(res)};
setInterval(snap,3000);setInterval(()=>Object.keys(C).forEach(i=>{const c=C[i];if(c.res&&Date.now()-c.ls>20000)drop(i)}),5000);
const kf=path.join(__dirname,'key.pem'),cf=path.join(__dirname,'cert.pem'),ips=()=>Object.values(os.networkInterfaces()).flat().filter(i=>i.family=='IPv4'&&!i.internal).map(i=>i.address);
try{if(process.env.RENDER||process.env.HTTP_ONLY)throw 0; // cloud host: platform gives https, so plain http here
 if(!fs.existsSync(cf))cp.execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout "${kf}" -out "${cf}" -days 825 -subj "/CN=laserops"`,{stdio:'ignore'});
 https.createServer({key:fs.readFileSync(kf),cert:fs.readFileSync(cf)},H).listen(PORT,'0.0.0.0',()=>ips().forEach(a=>console.log('Phone pe kholo: https://'+a+':'+PORT)))}
catch(e){http.createServer(H).listen(PORT,'0.0.0.0',()=>console.log('http chal raha hai, port '+PORT))}
