const http=require('http'),fs=require('fs'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const {BOT_TOKEN,SUPABASE_URL,SUPABASE_KEY,APP_LINK,PORT=3000}=process.env;
const rnd=(a,b)=>a+Math.random()*(b-a),hmac=(k,v)=>crypto.createHmac('sha256',k).update(v).digest();
const NEWYEAR=Date.parse('2027-01-01T00:00:00+05:00');
const PRICES={chelak:5,kepka:10,doppi:15,santa:20,papaxa:25,silindr:30,mme:10,mall:50};
/* ---------- baza: Supabase, bo'lmasa data.json ---------- */
let local={};try{local=JSON.parse(fs.readFileSync('data.json'))}catch(e){}
const cache=new Map();
async function sb(query,opt={}){
  const r=await fetch(SUPABASE_URL+'/rest/v1/qor_users'+query,{...opt,headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json',...opt.headers}});
  if(!r.ok)throw Error('baza: '+r.status);const t=await r.text();return t?JSON.parse(t):[];
}
async function user(id){
  if(!cache.has(id)){
    const d=SUPABASE_URL?(await sb('?id=eq.'+encodeURIComponent(id)))[0]?.data:local[id];
    if(!cache.has(id))cache.set(id,d||{coin:0,own:[],hat:'',rooms:[],paid:[]});
  }
  return cache.get(id);
}
async function save(id){
  const data=cache.get(id);
  if(SUPABASE_URL)await sb('',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({id,data})});
  else{local[id]=data;fs.writeFileSync('data.json',JSON.stringify(local));}
}
async function wall(room){
  if(SUPABASE_URL)return sb('?data->rooms=cs.'+encodeURIComponent(JSON.stringify([room])));
  return Object.entries(local).filter(([,d])=>d.rooms.includes(room)).map(([id,data])=>({id,data}));
}
/* ---------- Telegram tekshiruvi ---------- */
const sign=chat=>hmac(BOT_TOKEN,'room:'+chat).toString('hex').slice(0,10);
function auth(init,guest){
  if(!BOT_TOKEN){const id='g'+String(guest).replace(/\W/g,'').slice(0,20);return{id,name:'Mehmon',room:'test'};}
  const p=new URLSearchParams(init),hash=p.get('hash');p.delete('hash');
  const str=[...p].map(([k,v])=>k+'='+v).sort().join('\n');
  if(hmac(hmac('WebAppData',BOT_TOKEN),str).toString('hex')!==hash||Date.now()/1000-p.get('auth_date')>86400)return null;
  const u=JSON.parse(p.get('user')),[chat,sig]=(p.get('start_param')||'').split('_');
  if(!chat||sig!==sign(chat))return null; /* faqat guruhdagi havola orqali */
  return{id:String(u.id),name:u.first_name.slice(0,20),room:chat};
}
/* ---------- bot ---------- */
const tg=async(m,body)=>(await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${m}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
async function update(u){
  if(u.pre_checkout_query)return tg('answerPreCheckoutQuery',{pre_checkout_query_id:u.pre_checkout_query.id,ok:true});
  const m=u.message;if(!m)return;
  const pay=m.successful_payment;
  if(pay){const[id,v]=pay.invoice_payload.split(':'),d=await user(id);
    if(!d.paid.includes(pay.telegram_payment_charge_id)){d.paid.push(pay.telegram_payment_charge_id);d.coin+=+v;await save(id);}return;}
  const cmd=(m.text||'').split(/[ @]/)[0],say=(text,extra)=>tg('sendMessage',{chat_id:m.chat.id,text,...extra});
  if(cmd==='/paysupport')return say('To‘lov bo‘yicha savolingizni shu yerga yozing, administrator javob beradi.');
  if(cmd==='/terms')return say('Coin faqat o‘yin ichida ishlatiladi va naqd pulga almashtirilmaydi.');
  if(cmd!=='/start'&&cmd!=='/oyin')return;
  if(m.chat.type==='private')return say('Meni guruhga qo‘shing va guruhda /oyin yozing.');
  await say('Qorli tun: 2×2 jang, tabriklar va do‘kon.',{reply_markup:{inline_keyboard:[[{text:'O‘yinni ochish',url:`${APP_LINK}?startapp=${m.chat.id}_${sign(m.chat.id)}`}]]}});
}
async function poll(){
  let offset=0;await tg('deleteWebhook',{});
  for(;;){try{const r=await tg('getUpdates',{offset,timeout:30});if(!r.ok)await new Promise(f=>setTimeout(f,3000));
    for(const u of r.result||[]){await update(u);offset=u.update_id+1;}}catch(e){console.error(e.message);await new Promise(f=>setTimeout(f,3000));}}
}
/* ---------- API ---------- */
const view=d=>({coin:d.coin,own:d.own,hat:d.hat,nick:d.nick||'',text:d.text||'',voice:d.voice||'',man:d.man});
async function api(path,me,b){
  const d=await user(me.id);
  if(!d.rooms.includes(me.room)){d.rooms.push(me.room);d.name=me.name;await save(me.id);}
  if(path==='/api/me'){
    if(typeof b.nick==='string')d.nick=b.nick.slice(0,20);
    if(typeof b.text==='string')d.text=b.text.slice(0,500);
    if(typeof b.voice==='string'&&(b.voice===''||b.voice.startsWith('data:audio/'))&&b.voice.length<1.5e6)d.voice=b.voice;
    if(b.hat===''||d.own.includes(b.hat))d.hat=b.hat;
    if(Array.isArray(b.man))d.man=b.man.slice(0,3).map(Number);
    await save(me.id);return view(d);
  }
  if(path==='/api/buy'){const p=PRICES[b.id];if(p&&!d.own.includes(b.id)&&d.coin>=p){d.coin-=p;d.own.push(b.id);await save(me.id);}return view(d);}
  if(path==='/api/invoice'){
    if(![5,25,50,75].includes(b.v))return{};
    if(!BOT_TOKEN){d.coin+=b.v;await save(me.id);return view(d);} /* faqat lokal sinov */
    const r=await tg('createInvoiceLink',{title:b.v+' coin',description:'Qorli tun o‘yini uchun coin',payload:me.id+':'+b.v,currency:'XTR',prices:[{label:'coin',amount:b.v}]});
    return{link:r.result};
  }
  if(path==='/api/wall'){const open=Date.now()>=NEWYEAR;
    return(await wall(me.room)).map(({id,data:x})=>({me:id===me.id,n:x.nick||x.name,h:x.hat,k:x.man,t:open?x.text||'(tabrik yozilmagan)':'',voice:open?x.voice:''}));}
  return{};
}
const server=http.createServer(async(req,res)=>{
  try{
    if(req.method==='POST'){
      let body='';for await(const c of req){body+=c;if(body.length>2e6)return req.destroy();}
      const b=JSON.parse(body||'{}'),me=auth(req.headers['x-init'],req.headers['x-guest']);
      if(!me){res.writeHead(401);return res.end('{}');}
      res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(await api(req.url,me,b)));
    }
    res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(__dirname+'/public/index.html'));
  }catch(e){console.error(e.message);res.writeHead(500);res.end('{}');}
});
/* ---------- 2x2 jang: fizika serverda ---------- */
const AW=3200,GY=600,MID=n=>n?2400:800,Z=130,rooms=new Map();
const floor=(R,x)=>GY-(R.gh[Math.max(0,Math.min(800,Math.round(x/4)))]||0);
const mk=(r,x,y)=>({r,x,y,px:x,py:y,rest:0,base:null,seed:rnd(0,7),rot:0});
const fresh=()=>({T:[[],[]],gh:Array.from({length:801},()=>9),time:180,run:false,result:'',players:new Map(),bots:[],n:0});
const score=(R,n)=>Math.round(R.T[n].reduce((m,b)=>b.rest>.25&&Math.abs(b.x-MID(n))<Z?Math.max(m,GY-b.y+b.r):m,0)/2);
function start(R){
  Object.assign(R,{T:[[],[]],gh:fresh().gh,time:180,run:true,result:''});for(const p of R.players.values())p.hold=null;
  R.bots=[0,1].flatMap(t=>Array.from({length:2-[...R.players.values()].filter(p=>p.team===t).length},()=>({team:t,wait:rnd(8,20)})));
}
function physics(R,n,dt){
  const a=R.T[n];
  for(const b of a){const vx=Math.max(-7,Math.min(7,(b.x-b.px)*.98)),vy=Math.max(-12,Math.min(12,b.y-b.py));b.px=b.x;b.py=b.y;b.x+=vx;b.y+=vy+900*dt*dt;b.touch=false;b.rot+=vx/b.r;}
  for(let it=0;it<6;it++){
    for(const b of a){const f=floor(R,b.x);if(b.y+b.r*.92>=f){b.y=f-b.r*.92;b.x-=(b.x-b.px)*.35;b.touch=true;b.base=b;}
      b.x=Math.max(n*1600+b.r,Math.min(n*1600+1600-b.r,b.x));}
    for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
      let u=a[i],l=a[j];if(u.y>l.y)[u,l]=[l,u];
      const dx=u.x-l.x,dy=u.y-l.y,d=Math.hypot(dx,dy)||.1,o=(u.r+l.r)*.93-d;if(o<=0)continue;
      const nx=dx/d,ny=dy/d;let w=l.r*l.r/(u.r*u.r+l.r*l.r);if(l.touch)w=.85;
      u.x+=nx*o*w;u.y+=ny*o*w;l.x-=nx*o*(1-w);l.y-=ny*o*(1-w);
      if(l.touch){u.touch=true;u.base=l.base||l;const grip=Math.abs(nx)<.33&&Math.abs(u.x-u.base.x)<u.base.r*.9?.7:.08;u.x-=((u.x-u.px)-(l.x-l.px))*grip;}
    }
  }
  for(const b of a){const still=b.touch&&Math.hypot(b.x-b.px,b.y-b.py)<.8;b.rest=still?b.rest+dt:0;if(still){b.px+=(b.x-b.px)*.3;b.py+=(b.y-b.py)*.3;}}
}
function bot(R,n){
  const z=R.T[n].filter(b=>Math.abs(b.x-MID(n))<Z).sort((p,q)=>p.y-q.y),r=z.length<2?rnd(22,28):rnd(13,22);
  const x=z.length<2?MID(n)+(z.length?z[0].x-MID(n)+(z[0].r+r)*.93:-r):z[0].x+rnd(-12,12);
  R.T[n].push(mk(r,x,z.length<2?floor(R,x)-r:z[0].y-z[0].r-r-25));
}
function roll(R,p,dt){
  const b=p.hold,ox=b.x,e=1-Math.exp(-dt*30);b.x+=(p.tx-b.x)*e;b.y+=(p.ty-b.y)*e;
  const f=floor(R,b.x);if(b.y+b.r*.92<f)return;b.y=f-b.r*.92;const m=Math.abs(b.x-ox);if(m<.3)return;
  const q=Math.min(1,b.r/70);b.r+=Math.min(m,20)*.012*(1-q)*(1-q);b.rot+=(b.x-ox)/b.r;
  for(let i=Math.max(0,Math.floor((b.x-b.r)/4));i<=Math.min(800,(b.x+b.r)/4);i++)R.gh[i]-=Math.max(0,R.gh[i]-1)*.18*Math.min(1,m/6);
}
let tick=0;
setInterval(()=>{
  const dt=1/30;tick++;
  for(const R of rooms.values()){
    for(let i=0;i<801;i++)if(R.gh[i]<20+5*Math.sin(i/23))R.gh[i]+=dt*.14;
    for(const p of R.players.values())if(p.hold)roll(R,p,dt);
    for(const n of[0,1])for(let i=0;i<3;i++)physics(R,n,dt/3);
    if(R.run){
      for(const o of R.bots)if((o.wait-=dt)<0){o.wait=rnd(16,24);bot(R,o.team);}
      if((R.time-=dt)<=0){R.run=false;const a=score(R,0),b=score(R,1);R.result=a>b?'Ko‘k jamoa yutdi':a<b?'Qizil jamoa yutdi':'Durang';
        for(const p of R.players.values()){if(p.hold){R.T[p.team].push(p.hold);p.hold=null;}
          if(a!==b&&p.team===(a>b?0:1))user(p.id).then(d=>{d.coin+=5;return save(p.id);}).catch(e=>console.error(e.message));}}
    }
    if(tick%2)continue;
    const pack=b=>[Math.round(b.x),Math.round(b.y),+b.r.toFixed(1),+b.seed.toFixed(2),+b.rot.toFixed(2)];
    const balls=[...R.T[0],...R.T[1],...[...R.players.values()].map(p=>p.hold).filter(Boolean)].map(pack);
    const base={b:balls,time:Math.ceil(R.time),run:R.run,result:R.result,score:[score(R,0),score(R,1)],names:[...R.players.values()].map(p=>[p.name,p.team]),gh:tick%6?undefined:R.gh.map(Math.round)};
    for(const[ws,p]of R.players)if(ws.readyState===1)ws.send(JSON.stringify({...base,team:p.team,hold:p.hold?pack(p.hold):null}));
  }
},1000/30);
new WebSocketServer({server,maxPayload:4096}).on('connection',ws=>{
  let R,p,key;
  ws.on('message',raw=>{try{
    const m=JSON.parse(raw);
    if(m.t==='join'){
      if(p)return;const me=auth(m.init,m.guest);if(!me)return ws.close(4001);
      key=me.room;R=rooms.get(key)||fresh();
      if([...R.players.values()].some(x=>x.id===me.id))return ws.close(4003);
      if(R.players.size>=4)return ws.close(4002);
      rooms.set(key,R);const blue=[...R.players.values()].filter(x=>x.team===0).length,red=R.players.size-blue;
      p={id:me.id,name:me.name,team:blue<=red?0:1,hold:null};R.players.set(ws,p);
      const i=R.bots.findIndex(o=>o.team===p.team);if(i>=0)R.bots.splice(i,1);
      if(R.players.size===4&&!R.run)start(R);return;
    }
    if(!p)return;
    if(m.t==='start'&&!R.run)return start(R);
    if(!R.run)return;
    const lo=p.team*1600,x=Math.max(lo+10,Math.min(lo+1590,+m.x||0)),y=Math.max(0,Math.min(GY,+m.y||0));
    if(m.t==='down'&&!p.hold&&+m.x>=lo&&+m.x<lo+1600){
      const a=R.T[p.team],i=a.findIndex(b=>Math.hypot(b.x-x,b.y-y)<b.r+12);
      if(i>=0)p.hold=a.splice(i,1)[0];else if(y>floor(R,x)-70&&a.length<60)p.hold=mk(9,x,floor(R,x)-8);
      p.tx=x;p.ty=y;
    }
    if(m.t==='move'){p.tx=x;p.ty=y;}
    if(m.t==='up'&&p.hold){const b=p.hold;b.px=b.x;b.py=b.y;b.rest=0;R.T[p.team].push(b);p.hold=null;}
  }catch(e){console.error(e.message);}});
  ws.on('close',()=>{if(!p)return;if(p.hold)R.T[p.team].push(p.hold);R.players.delete(ws);
    if(R.run)R.bots.push({team:p.team,wait:10});if(!R.players.size)rooms.delete(key);});
});
server.listen(PORT,()=>console.log('http://localhost:'+PORT));
if(BOT_TOKEN)poll();
