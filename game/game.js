'use strict';
const $=id=>document.getElementById(id),c=$('world').getContext('2d'),mini=$('map').getContext('2d'),
{sin,cos,hypot,min,max,round,floor,abs,random:r,PI}=Math,tau=PI*2,clamp=(v,a,b)=>min(b,max(a,v)),dist=(a,b)=>hypot(a.x-b.x,a.y-b.y),
forms=['灵须','玄鳞','噬骨鲨','苍龙鲲','焚天魔鲲','太虚神鲲'],caps=[4,9,14,20,26,30],
zones=['归墟浅滩','沉骨礁','雷泽','葬龙海','赤潮渊','无尽海'],
species='银梭 赤虾 水母 赤鱬 金螯 鬼蓑 旋龟 雷鳗 赤镰 骨鲛 冥章 蛇颈龙 熔鳄 霜螭 相柳 灭世尸鲲'.split(' '),
drops=[6,0,4,7,3,4,3,5,0,1,6,5,7,2,4,7],
org=['破军角','血翼','霜翎','玄甲','毒棘','焰尾','灵眼','妖丹'],
quality=['','凡','灵','玄','天'],colors=['#8c999d','#b2f5c8','#63cdff','#ed97ff','#ffc444'],
paths=['凶煞','玄武','饕餮'],boons=['攻击 +22%','生命 +28% · 反伤','经验 +15% · 噬愈'],
art={},key='whale-kalpa-v1',keys=new Set(),radius=3450,homeBoss={x:785,y:-195};
let finisher=null,region=-1;
let W,H,dpr,p,stat,mobs=[],fx=[],logs=[],state='home',time=0,anim=0,old,draft,focus=0,joy,aim,shake=0,audio,saveTimer=0,lastHit=0,hint='',hintEnd=0,serial=0;
function resize(){
 W=innerWidth;H=innerHeight;dpr=min(devicePixelRatio||1,2,Math.sqrt(3200000/W/H));
 $('world').width=W*dpr;$('world').height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0)
}
resize();window.addEventListener('resize',resize);$('map').width=$('map').height=240;
// All samples are bundled locally. Separate buses keep music and effects independent.
let mix={music:48,sfx:72,musicOn:true,sfxOn:true},buffers={},loops={},buses={},lastCue={},bossMusic=false;
try{Object.assign(mix,JSON.parse(localStorage.getItem(key+'-mix')))}catch{}
function applyMix(){
 if(!audio)return;
 for(let k of ['music','sfx'])buses[k].gain.setTargetAtTime(mix[k+'On']?mix[k]/100:0,audio.currentTime,.04);
 try{localStorage.setItem(key+'-mix',JSON.stringify(mix))}catch{}
}
function initAudio(){
 if(audio){audio.resume();return}
 audio=new AudioContext();
 const limiter=audio.createDynamicsCompressor();limiter.connect(audio.destination);
 for(let k of ['music','sfx']){let g=buses[k]=audio.createGain();g.connect(limiter)}
 applyMix();audio.resume();
 for(let [k,data] of Object.entries(clips)){
  let bytes=Uint8Array.from(atob(data),x=>x.charCodeAt(0));
  audio.decodeAudioData(bytes.buffer,b=>{
   buffers[k]=b;
   if(['explore','battle','water'].includes(k)){
    let src=audio.createBufferSource(),g=loops[k]=audio.createGain();
    src.buffer=b;src.loop=true;src.connect(g);g.gain.value=0;g.connect(buses[k==='water'?'sfx':'music']);src.start();music()
   }
  })
 }
}
function music(){
 if(!audio)return;
 for(let [k,g] of Object.entries(loops)){
 let level=k==='water'?.58:k==='battle'?(bossMusic?.81:0):(bossMusic?0:.66);
 g.gain.setTargetAtTime(state==='home'?0:level*(state==='pause'?.55:1),audio.currentTime,.52)
 }
}
function cue(k,vol=.6,rate=1,delay=0){
 if(!buffers[k]||!mix.sfxOn)return;
 let t=audio.currentTime;if(t-(lastCue[k]??-10)<(k==='roar'?5:k==='eat'?.13:.06))return;
 lastCue[k]=t;
 let src=audio.createBufferSource(),g=audio.createGain();src.buffer=buffers[k];src.playbackRate.value=rate;src.connect(g);g.gain.value=vol;g.connect(buses.sfx);src.start(t+delay)
}
document.addEventListener('click',e=>{if(e.target.closest('button'))cue('click',.36)},true);
function chime(){cue('level',.68,.91);cue('loot',.38,1.32,.16)}
function mixer(){
 return ['music','sfx'].map((k,i)=>'<div class="mix"><button id="'+k+'"></button><input aria-label="'+(i?'音效':'音乐')+'" id="'+k+'Vol" type="range" min="0" max="100" value="'+mix[k]+'"><output id="'+k+'Out"></output></div>').join('')
}
function bindMix(){
 for(let k of ['music','sfx']){
 function sync(){$(k).textContent=(k==='music'?'音乐':'音效')+(mix[k+'On']?' 开':' 关');$(k+'Out').textContent=mix[k]+'%';applyMix()}
 $(k).onclick=()=>{mix[k+'On']=!mix[k+'On'];sync();cue('click',.35)};
 $(k+'Vol').oninput=e=>{mix[k]=+e.target.value;mix[k+'On']=true;sync()};sync()
 }
}
function load(){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function save(){try{if(p&&p.hp>0)localStorage.setItem(key,JSON.stringify(p))}catch{hint='浏览器未允许保存进度';hintEnd=time+4}}
function fresh(){return {x:0,y:0,s:0,l:1,xp:0,bag:Array(8).fill(0),gear:[],path:[0,0,0],kills:0,won:false,elapsed:0,face:1,tilt:0,cd:0,boost:0,slow:0,burn:0,ifr:2,atk:0,flash:0,bite:0}}
const curve=l=>1.145**(l-1),need=l=>Math.round((45+22*l+1.05*l*l)*(1.38+min(1,l/13)*1.04)),slots=a=>min(5,a.s+2),ready=()=>p.s<5&&p.l>=caps[p.s];
const bonds=[
 [0,6,'破军','冲撞必暴，暴击减冲刺冷却 0.45 秒'],
 [1,6,'嗜血','暴击吸血翻倍并加快下一击'],
 [2,0,'踏雪','冲刺冻结周围猎物，首领减速'],
 [3,4,'荆毒','受击时反伤并向周围施毒'],
 [4,5,'毒爆','击杀中毒猎物引爆毒雾'],
 [5,7,'鲸吞','扩大吞食范围，直接吞食经验 +35%'],
 [2,4,'寒蚀','减速目标承受双倍毒伤'],
 [3,7,'不灭','吞噬溢出的治疗转成护盾，至多 25% 生命']
];
// Fixed world lengths. Neither XP nor equipment changes the silhouette.
const lengths=[54,94,158,266,444,744];
const traits=[
 ['裂山','攻击',5,11],['长生','生命',7,16],['破绽','暴击',4,9],
 ['饮血','吸血',2,5],['迅游','移速',5,10],['逐风','冲刺冷却',7,14],
 ['猎王','对领主及尸鲲伤害',9,18],['余烬','暴击伤害',18,35],['归元','吞噬回复',1,3]
];
const pools=[[0,2,5,6],[3,7,4,0],[4,5,6,2],[1,8,6,3],[6,0,3,1],[0,7,4,5],[2,7,6,5],[8,1,3,4]];
function affix(v){let [n,d]=traits[v.k];return n+' · '+d+(v.k===5?' −':' +')+v.v+'%'}
function roll(i,q,exclude=-1){
 let pool=pools[i].filter(k=>k!==exclude),k=pool[floor(r()*pool.length)],lo=traits[k][2],hi=traits[k][3];
 return {q,k,v:round((lo+r()*(hi-lo))*(.82+.09*q))}
}
function initInventory(a){
 if(!a.variants){
 a.variants=a.bag.map((q,i)=>q?[roll(i,q)]:[]);a.unseen=Array(8).fill(false)
 }
}
function collect(i,q){
 let list=p.variants[i],item=roll(i,q,list.length<2||r()<.68?list[0]?.k:-1);
 if(list[0]?.k===item.k&&q<=list[0].q&&item.v<=list[0].v)return null;
 // Keep the player's selected piece. A new roll can improve a matching reserve.
 let match=list.findIndex((v,j)=>j>0&&v.k===item.k);
 if(match>0){
 let other=list[match];if(other.q>q||other.q===q&&other.v>=item.v)return null;
 list.splice(match,1)
 }
 if(list.length>=3){
 let weakest=list[1].q<list[2].q?1:2;
 if(list[weakest].q>q)return null;
 list.splice(weakest,1)
 }
 if(!list.length){p.bag[i]=q;list.push(item)}else list.splice(1,0,item);
 p.unseen[i]=true;p.latest=i;return item
}
function stats(a){
 let [rage,tank,feed]=a.path,k=curve(a.l)*(1+a.s*.17),g=i=>a.gear.includes(i)?a.bag[i]:0;
 let bonus=Array(traits.length).fill(0);
 for(let i of a.gear){let v=a.variants[i][0];if(v)bonus[v.k]+=v.v*.01}
 let atk=round(15*k*(1+bonus[0]+rage*.22+g(0)*.09+g(5)*.055)),hp=round(114*k*(1+bonus[1]+tank*.28+g(7)*.11)),def=round(k*(4+g(3)*2+tank*1.5)),
 speed=round((178+5*a.l+g(2)*24+g(1)*8)*(1+bonus[4])),size=lengths[a.s];
 return {sy:bonds.map(([x,y])=>!!(g(x)&&g(y))),atk,hp,def,speed,size,cooldown:3.1*(1-bonus[5]),hunt:1+bonus[6],critDmg:2+bonus[7],crit:.08+g(6)*.095+bonus[2],leech:g(1)*.038+bonus[3],heal:.025+bonus[8]+feed*.018+g(7)*.014,xp:1+feed*.15+g(6)*.07,reflect:tank*.13+g(3)*.13,poison:g(4)*.21,splash:g(5)*.24,charge:g(0),frost:g(2),power:round((atk*31+hp*3+def*23+speed)*(1+bonus.slice(2).reduce((n,v)=>n+v,0)*.23+.085*a.gear.reduce((n,i)=>n+a.bag[i],0)))}
}
function notify(s,d=3){hint=s;hintEnd=time+d}
function log(s,col='#ffe29c'){logs.unshift({s,col,t:time+5});logs.length=min(4,logs.length)}
function spawn(z,index){
 let a=r()*tau,d= z===0?100+r()*470:(z+r())*565,
 id=index??min(14,floor(z*2.55+r()*3.4)),boss=id===15,l=boss?32:clamp(round(d/115+r()*3-1.7),1,30),
 k=curve(l)*(1+z*.15),size=boss?868:round((30+8.5*l+0.19*l*l)*(.85+r()*.45)*(id>=12?1.29:1)),hp=round(k*(boss?2070:[4,6].includes(id)?156:70+3.8*l));
 let m={id,l,size,hp,max:hp,def:k*([4,6].includes(id)?8:3),damage:k*(boss?34:12+l*.27),speed:boss?82:44+l*3+r()*28,x:cos(a)*d,y:sin(a)*d,face:1,tilt:0,a:r()*tau,phase:r()*6,cd:r()+.3,wind:0,flash:0,bite:0,venom:0,chill:0,z,boss,uid:++serial};
 if(boss)Object.assign(m,homeBoss);m.ox=m.x;m.oy=m.y;mobs.push(m);return m
}
// Fixed hunting grounds with small moving schools and individual territory guardians.
const grounds=[];
for(let z=0;z<6;z++)for(let j=0;j<3;j++){
 const a=.94+z*1.34+j*tau/3,d=345+z*551;
 grounds.push({x:cos(a)*d,y:sin(a)*d,z,id:min(14,z*2+floor(z/2)+j),elite:j===2&&z>0,phase:a})
}
function nest(g,k){
 let m=spawn(g.z,g.id),elite=g.elite&&k===0;
 let angle=k*2.4,offset=Math.sqrt(k)*(43+g.z*13);
 m.x=m.ox=g.x+cos(angle)*offset;m.y=m.oy=g.y+sin(angle)*offset;
 m.group=g;m.slot=k;m.elite=elite;
 if(elite){m.size*=1.39;m.max=m.hp=round(m.hp*2.35);m.damage*=1.23}
 else if(!g.elite){m.size*=.84;m.hp=m.max=round(m.hp*.8)}
 return m
}
let respawns=[];
function populate(){
 mobs=[];respawns=[];
 for(let z=0;z<6;z++)for(let i=0;i<13+z*10;i++)spawn(z);
 for(let g of grounds)for(let k=0;k<(g.elite?2:5+g.z%3);k++)nest(g,k);
 if(!p.won)spawn(0,15);
 if(!p.kills)for(let i=0;i<4;i++){let m=spawn(0,i%2);m.x=m.ox=104+i*76;m.y=m.oy=25+sin(i*4)*72;m.size=30;m.l=1}
}
function resetInput(){keys.clear();joy=aim=null}
function begin(resume){
 try{initAudio()}catch{}
 p=resume&&load()||fresh();initInventory(p);stat=stats(p);p.ifr=3;p.boost=0;p.flash=p.bite=0;
 if(!resume)p.hp=stat.hp;populate();fx=[];logs=[];resetInput();$('home').hidden=$('veil').hidden=true;anim=0;
 shownPower=panX=panY=0;time=lastHit=0;region=-1;hintEnd=0;state=resume?'play':'hatch';bossMusic=false;music();$('hud').hidden=!resume?true:false;
 if(!resume){save();setTimeout(()=>cue('morph',.43,1.45),220)}else notify('红点是尸鲲 · 碧点鱼群 · 金点领主')
}
function float(o,s,col='#ffe5a4',size=17){fx.push({type:'text',x:o.x,y:o.y-25,s,col,size,t:0,life:1})}
function burst(o,col,n=12,speed=125){
 for(let i=0;i<n;i++){let a=r()*tau,v=speed*(.25+r());fx.push({type:'spark',x:o.x,y:o.y,vx:cos(a)*v,vy:sin(a)*v,col,t:0,life:.25+r()*.55})}
}
function ring(o,rad,col){fx.push({type:'ring',x:o.x,y:o.y,rad,col,t:0,life:.4})}
function kill(m){
 m.dead=true;p.kills++;let gain=round((30+5*m.l)*clamp(1+(m.l-p.l)*(m.l<p.l?.28:.18),.018,1.9)*stat.xp*(ready()?.08:1)*(m.boss?10:m.elite?4.4:m.l>=p.l+3?1.45:1)*(stat.sy[5]&&edible(m)?1.35:1));
 fx.push({type:'eat',m,t:0,life:.29+p.s*.046,face:p.face});burst(m,'#ffc86b');cue('eat',1.67,1.02+r()*.14-p.s*.067);
 if(p.s>=3){let mouth={x:p.x+p.face*stat.size*.404,y:p.y};burst(mouth,'#b8fafa',9+p.s*2,stat.size*.35);ring(mouth,stat.size*.23,'#b1f7ff');shake=max(shake,p.s*.77)}
 if(p.l<30){p.xp+=max(1,gain);float(m,'吞噬  +'+max(1,gain),'#ffdb74',19)}
 let healing=stat.hp*stat.heal;
 if(stat.sy[7])p.shield=min(stat.hp*.25,(p.shield||0)+max(0,p.hp+healing-stat.hp));
 p.hp=min(stat.hp,p.hp+healing);
 if(stat.sy[4]&&m.venom>0&&!m.chain){
 float(m,'毒爆','#ea93ff',16);
 ring(m,215,'#cd63ff');burst(m,'#cd63ff',19);
 for(let n of mobs)if(!n.dead&&dist(n,m)<215){n.chain=true;hurt(n,stat.atk*.94);n.chain=false}
 }
 let i=drops[m.id],q=min(4,1+floor((m.l+r()*7)/9));
 if(m.elite||m.l>=p.l+3)q=min(4,q+1);if(m.elite)q=max(q,min(m.z+1,4,p.bag[i]+1));if(m.boss)q=4;
 if(!m.boss&&(m.elite||m.l>=p.l+3))log((m.elite?'领主':'越级')+'猎杀 · '+species[m.id]+(p.l<30?'　+'+gain+' 经验':''),'#ffbd68');
 let odds=q>p.bag[i]?(m.l>=p.l+3?.8:.42):q===p.bag[i]?.18:.035;
 let item=(r()<odds||m.elite||p.kills<5||m.boss)&&collect(i,q);
 if(item){
 if(q>=2){fx.push({type:'spire',x:m.x,y:m.y,col:colors[q],t:0,life:1.05});burst(m,colors[q],28,195);ring(m,160,colors[q]);if(q>=3)notify(quality[q]+'品现世 · '+org[i],2)}
 stat=stats(p);if(p.kills===1)log('左下角「器官」可装配战利品');if(p.kills===4)notify('已获得器官 · 点击左下角装配',4);log(quality[q]+'·'+org[i]+'　'+affix(item),colors[q]);cue('loot',q>2?.88:.55,q>2?.95:1.38);
 fx.push({type:'loot',i,q,x:m.x,y:m.y,t:0,life:1.15});$('bag').style.borderColor='#ff641f'
 }
 while(p.l<30&&p.xp>=need(p.l)){
 p.xp-=need(p.l);p.l++;stat=stats(p);p.hp=stat.hp;burst(p,'#ffda69',36,220);ring(p,170,'#ffdb60');ring(p,300,'#ffe8a9');fx.push({type:'flare',x:p.x,y:p.y,rad:260,col:'#ffef9f',rot:-.19,life:.6,t:0});chime();
 notify(ready()?'血脉已满 · 进化前经验仅剩 8%':'升至 '+p.l+' 级　战力 '+stat.power,3)
 }
 if(m.boss){
 p.won=true;save();state='victory';anim=0;finisher=m;resetInput();$('hud').hidden=true;
 cue('hurt',.85,.56)
 }
}
function hurt(m,d,crit=false){
 if(m.dead)return;
 if(crit){fx.push({type:'flare',x:m.x,y:m.y,rot:-.55,rad:172,col:'#fff397',life:.27,t:0});ring(m,125,'#ff9b26')}
 d=max(1,round(d));m.hp-=d;m.flash=.13;
 if(m.hp<=0){if(crit)float(m,'暴击 '+d,'#ffdd71',25);kill(m);return}
 float(m,(crit?'暴击 ':'')+d,crit?'#ffac36':'#fff6d9',crit?26:17);burst(m,'#ffd291',5)
}
function edible(m){return !m.boss&&!m.elite&&stat.size>m.size*1.48}
function strike(m,charging){
 p.bite=.21;p.face=m.x>p.x?1:-1;
 if(edible(m)){kill(m);p.atk=.21;return}
 let crit=(charging&&stat.sy[0])||r()<stat.crit,d=max(stat.atk*.2,stat.atk-m.def)*(crit?stat.critDmg:1)*((m.elite||m.boss)?stat.hunt:1)*(charging?1.7+stat.charge*.64:1);
 if(crit&&stat.sy[0])p.cd-=.45;
 if(charging&&stat.sy[0])float(p,'破军','#ffbe61',21);
 p.atk=crit&&stat.sy[1]?.33:.52;p.hp=min(stat.hp,p.hp+d*stat.leech*(crit&&stat.sy[1]?2:1));m.venom=stat.poison?2.6:0;m.chill=stat.frost?1.8:0;
 hurt(m,d,crit);cue(crit?'crit':'slash',crit?.98:.69,.77+r()*.25);shake=charging?9+p.s:crit?8:2+p.s*.45;
 if(stat.splash){ring(m,135+stat.size*.4,'#ff843e');for(let n of mobs)if(n!==m&&!n.dead&&dist(m,n)<135+stat.size*.4)hurt(n,d*stat.splash)}
}
function surge(o,x,y,w,hard){
 const a=Math.atan2(y,x),n=hard?11:2+o.s;
 if(hard||r()<.32)fx.push({type:'bow',x:o.x+x*w*.26,y:o.y+y*w*.26,a,w,life:hard?.72:1.2,t:0,hard});
 for(let j=0;j<n;j++){
 let sign=j%2?1:-1,d=(.11+r()*.08)*w*sign,b=(r()-.56)*w*.55;
 fx.push({type:'foam',x:o.x+x*b-y*d,y:o.y+y*b+x*d,vx:(-x*.21-y*sign*.17)*w,vy:(-y*.21+x*sign*.17)*w,life:.45+r()*.52,t:0,rad:(1+r()*2)*(hard?1.65:1)})
 }
}
function dash(){
 if(state!=='play'||p.cd>0)return;
 let [x,y]=direction();p.dx=x||y?x:p.face;p.dy=y;p.slow=0;p.cd=stat.cooldown;p.boost=.29;p.ifr=max(p.ifr,.43);p.atk=0;
 if(stat.sy[2]){
  ring(p,250,'#90ffff');for(let n of mobs)if(dist(p,n)<250+n.size*.25){n.chill=3;if(!n.boss)n.freeze=1.45}
 }
 cue('dash',1.04,.89-p.s*.064);
 if(p.s>=2){shake=2+p.s;ring(p,stat.size*.59,'#98f6ff');surge(p,p.dx,p.dy,stat.size,true)}
}
function direction(){
 let x=+keys.has('KeyD')+keys.has('ArrowRight')-keys.has('KeyA')-keys.has('ArrowLeft'),y=+keys.has('KeyS')+keys.has('ArrowDown')-keys.has('KeyW')-keys.has('ArrowUp');
 if(x||y)aim=null;
 if(!x&&!y&&joy){x=joy.x-joy.ox;y=joy.y-joy.oy;if(hypot(x,y)<6)return [0,0]}
 if(!x&&!y&&aim){x=aim.x-p.x;y=aim.y-p.y;if(hypot(x,y)<6)aim=null}
 let d=hypot(x,y)||1;return [x/d,y/d]
}
function move(o,x,y,dt){
 o.x+=x*dt;o.y+=y*dt;
 if(abs(x)>5&&(o!==p||o.bite<=0))o.face=x>0?1:-1;
 o.tilt+=(Math.atan2(y,abs(x)+1)*.34-o.tilt)*min(1,dt*9);
 let d=hypot(o.x,o.y);if(d>radius){o.x*=radius/d;o.y*=radius/d}
}
function reach(m){return (m.size+stat.size)*(m.boss?.427:.39)+17}
function enemy(m,dt,d){
 if(m.freeze>0){m.freeze-=dt;return}m.flash-=dt;m.bite-=dt;m.cd-=dt;m.chill-=dt;
 if(m.venom>0){m.venom-=dt;let toxin=stat.poison*stat.atk*dt*(stat.sy[6]&&m.chill>0?2:1);m.hp-=toxin;m.toxin=(m.toxin||0)+toxin;if(m.toxin>stat.atk*.28){float(m,'毒 '+round(m.toxin),'#d993ff',14);m.toxin=0}if(m.hp<=0){kill(m);return}}
 let range=reach(m),leash=hypot(m.x-m.ox,m.y-m.oy),aggro=!edible(m)&&m.id>1&&d<range+(m.boss?64:115)&&leash<(m.boss?125:335);
 if(m.wind>0){
 m.wind-=dt;
 if(m.wind<=0){
 m.bite=.25;ring(m.target,m.rad,'#ff5933');
 if(p.ifr<=0&&dist(p,m.target)<m.rad){
 let damage=max(1,round(max(m.damage*.25,m.damage-stat.def)*(m.special?1.9:1)));
 if([5,12,14].includes(m.id)){p.burn=3;notify('蚀血 · 持续流失生命',2)}
 if([2,7,10,13].includes(m.id)){p.slow=2;notify('麻痹 · 冲刺可解除减速',2)}
 if(stat.sy[7]&&p.shield){let block=min(damage,p.shield);damage=round(damage-block);p.shield-=block}
 if(stat.sy[3]){ring(p,260,'#db80ff');for(let n of mobs)if(dist(n,p)<260+stat.size*.3)n.venom=3.8}
 p.hp-=damage;lastHit=time;p.flash=.22;shake=8;float(p,'−'+damage,'#ff6c54',23);burst(p,'#ff5634');cue('hurt',.47,1.26);
 if(p.hp<=0){state='dead';result(false);return}p.ifr=max(p.ifr,.32);
 if(stat.reflect){float(m,'反震','#87f3f9',15);hurt(m,m.damage*stat.reflect)}
 }
 m.cd=m.boss?.84:.97
 }
 return
 }
 let a=m.a+sin(time+m.phase)*.63,s=m.speed*.42;
 if(m.group){
 const t=time*.45+m.group.phase,dx=m.ox+108*sin(t)-m.x,dy=m.oy+65*cos(1.6*t)-m.y;
 a=Math.atan2(dy,dx);s=min(m.speed*.62,hypot(dx,dy)*1.6)
 }
 if(aggro||d<range){
 if(m.boss&&p.elapsed<8&&p.l<4)return;
 a=Math.atan2(p.y-m.y,p.x-m.x);
 if(edible(m)){a+=PI;s=m.speed*.72}
 else{
 s=d<range*.79?0:m.speed;
 if(m.cd<=0&&d<range+([2,5,7,10,14].includes(m.id)?120:0)){
 m.special=m.elite||m.boss||[2,5,7,10,14].includes(m.id);
 m.wind=m.total=m.boss?(m.hp<m.max*.4?.93:1.18):m.special?.97:.62;m.rad=(m.boss&&m.hp<m.max*.4?136:m.elite?112:m.special?90:59)+min(stat.size*.15,83);
 m.target={x:p.x,y:p.y};m.face=p.x>m.x?1:-1;return
 }
 }
 }else if(!m.group&&leash>120){a=m.a=Math.atan2(m.oy-m.y,m.ox-m.x)}
 if(m.chill>0)s*=.42;move(m,cos(a)*s,sin(a)*s,dt)
}
function tick(dt){
 time+=dt;p.elapsed+=dt;
 saveTimer+=dt;if(saveTimer>4){save();saveTimer=0}
 for(let k of ['cd','boost','ifr','atk','flash','bite'])p[k]-=dt;
 p.slow-=dt;p.burn-=dt;
 if(p.burn>0)p.hp=max(1,p.hp-stat.hp*.026*dt);
 let [x,y]=direction(),s=stat.speed*(p.slow>0?.59:1);if(p.boost>0){x=p.dx;y=p.dy;s*=3.5;burst(p,'#94faff',2)}
 move(p,x*s,y*s,dt);
 if((x||y)&&(trailClock-=dt)<0){
 trailClock=.072;let w=stat.size;
 if(p.s>=2)surge(p,x,y,w,p.boost>0);
 fx.push({type:'wake',x:p.x-x*w*.32,y:p.y-y*w*.32,w,a:Math.atan2(y,x),life:.78,t:0})
 }
 p.hp=min(stat.hp,p.hp+stat.hp*dt*(time-lastHit>4?.045:.004));
 let target,best=Infinity,nearBoss=false;
 for(let m of mobs){
 if(m.dead)continue;let d=dist(p,m);if(m.boss&&d<reach(m)+(bossMusic?270:185))nearBoss=true;if(d>1800)continue;
 enemy(m,dt,d);if(state!=='play')return;
 let priority=d-(m.boss||m.elite?reach(m)*.76:0);
 if(!m.dead&&d<reach(m)+(stat.sy[5]&&edible(m)?85:0)&&priority<best){best=priority;target=m}
 }
 if(nearBoss!==bossMusic){bossMusic=nearBoss;music();if(nearBoss)cue('roar',.86,.77)}
 if(target&&p.atk<=0)strike(target,p.boost>0);
 for(let m of mobs)if(m.dead&&!m.boss){if(m.group){respawns.push({g:m.group,k:m.slot,at:time+(m.elite?55:17+r()*10)});continue}
 let n=spawn(m.z);if(dist(p,n)<230){n.x=n.ox=-n.x;n.y=n.oy=-n.y}}
 mobs=mobs.filter(m=>!m.dead);
 respawns=respawns.filter(e=>{if(time<e.at||dist(p,e.g)<360)return true;nest(e.g,e.k);return false});
 let nextRegion=min(5,floor(hypot(p.x,p.y)/565));
 if(region!==nextRegion){
 if(region!==-1&&hintEnd<time)notify('◆  '+zones[nextRegion]+'  ◆\n推荐等级 '+(nextRegion*5+1)+' — '+(nextRegion*5+5),2.4);
 region=nextRegion
 }
 if(p.kills<3&&p.elapsed<10)notify('拖动或 WASD 移动　靠近自动吞噬\n冲刺躲开红圈　绿名可直接吞',.25)
 else if(hypot(p.x,p.y)>radius-15)notify('已抵达无尽海边界',.3)
}


// World projection and layers
let clock=0,zoom=1,panX=0,panY=0;
const gold='#ffdc83';
function circle(g,x,y,r,color,line=0){
 g.beginPath();g.arc(x,y,max(.01,r),0,tau);
 if(line){g.strokeStyle=color;g.lineWidth=line;g.stroke()}else{g.fillStyle=color;g.fill()}
}
function halo(g,x,y,r,col){
 let grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,col);grad.addColorStop(1,'transparent');circle(g,x,y,r,grad)
}
function text(g,s,x,y,size,color,face='Microsoft Yahei'){
 g.font='bold '+size+'px '+face+',serif';g.textAlign='center';g.lineJoin='round';g.lineWidth=3;g.strokeStyle='#030709db';g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)
}
function sprite(g,im,x,y,w,ax=.5,ay=.5){
 let h=im.height/im.width*w;g.drawImage(im,x-ax*w,y-ay*h,w,h)
}
// Coordinates are normalized relative to each trimmed body, measured from the center.
const mounts=[
 [-.33,-.07,-.12,0,.21,.01],[-.34,-.044,-.15,.022,.2,0],[-.34,-.055,-.12,.034,.22,-.013],
 [-.32,-.11,-.14,.01,.23,-.02],[-.31,-.11,-.09,.02,.25,-.02],[-.3,-.12,-.14,.04,.22,.015]
];
let shownPower=0,trailClock=0;
const shadows={};
function grade(){
 for(let [n,img] of Object.entries(art)){
 if(!/^[mhor]\d+$/.test(n))continue;
 const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
 let ctx=cv.getContext('2d');ctx.drawImage(img,0,0);ctx.globalCompositeOperation='source-atop';
 let grad=ctx.createLinearGradient(0,0,cv.width*.18,cv.height);
 grad.addColorStop(0,'#96fff938');grad.addColorStop(.42,'#2bb7c20c');grad.addColorStop(1,'#00233683');
 ctx.fillStyle=grad;ctx.fillRect(0,0,cv.width,cv.height);art[n]=cv;cv.src=img.src;
 if(!/^[mh]/.test(n))continue;
 let mask=document.createElement('canvas');mask.width=160;mask.height=round(img.height/img.width*160);
 let z=mask.getContext('2d');z.filter='blur(4px)';z.drawImage(cv,0,0,mask.width,mask.height);z.globalCompositeOperation='source-in';z.fillStyle='#000712';z.fillRect(0,0,160,mask.height);shadows[n]=mask
 }
}
function cast(o,w,key){
 c.save();c.translate(o.x+w*.07,o.y+w*.18+6);c.scale(-o.face,.77);c.rotate(-o.tilt);c.globalAlpha=.56;sprite(c,shadows[key],0,0,w*1.03);c.restore()
}
function shafts(){
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<7;i++){
 let x=p.x-Limit()+((i*497+sin(clock*.32+i)*63-p.x*.36+8000)% (2*Limit()+350));
 let a=c.createLinearGradient(x,0,x+166,80);
 a.addColorStop(0,'#8affff00');a.addColorStop(.43,'#93ebf10c');a.addColorStop(.51,'#b9ffff15');a.addColorStop(1,'#8affff00');
 c.save();c.translate(0,p.y);c.fillStyle=a;c.fillRect(p.x-Limit(),-H/zoom,2*Limit(),2*H/zoom);c.restore()
 }
 c.restore()
}
function Limit(){return (W*.5+abs(panX))/zoom+20}
function beast(g,o,x,y,w,hero=false){
 let im=art[hero?'h'+o.s:'m'+o.id],phase=clock*(o.boss?1.85:hero?5.3-o.s*.55:3.7+75/w)+(o.phase||0),wave=sin(phase),h=w*im.height/im.width;
 g.save();g.translate(x,y+wave*w*.016);g.scale(-o.face,1);g.rotate(-o.tilt);g.scale(1+.009*wave,.96+.026*cos(phase));
 if(o.bite>0)g.translate(-sin(o.bite*14)*min(37,w*.105),0);
 let has=i=>hero&&o.gear.includes(i),mount=mounts[o.s],bend=t=>sin(phase-t*4)*t*t*w*.058;
 function attach(i,x,y,width,ax=.5,ay=.5,rot=0){
 g.save();g.translate(x*w,y*w);g.rotate(rot);sprite(g,art[(o.bag[i]>=3?'r':'o')+i],0,0,width*w,ax,ay);g.restore()
 }
 if(has(5))attach(5,mount[4]-.055,mount[5]+bend(.71)/w,.53,.035,.53,sin(phase-3)*.17);
 for(let i of [1,2])if(has(i)){g.save();g.globalAlpha=.74;attach(i,mount[2]+.06,mount[3]-.053,.365,.09,.87,-.23+wave*.09);g.restore()}
 if(has(4))attach(4,.084,-.245*h/w,.455,.5,.83,.105);
 let slices=w>150?24:w>70?12:6;
 for(let i=0;i<slices;i++){
 let t=i/slices,sw=im.width/slices,b=bend(t),dx=w/slices;
 g.save();g.transform(1,(bend(t+1/slices)-b)/dx,0,1,(t-.5)*w,b);
 g.drawImage(im,t*im.width,0,sw,im.height,0,-h/2,dx+.52,h);g.restore()
 }
 if(has(0))attach(0,mount[0]+.018,mount[1]+.014,.187,.69,.82,.11);
 for(let i of [1,2])if(has(i))attach(i,mount[2]+.016,mount[3]+.013,.424,.135,.86,.11+wave*.153);
 if(has(3))attach(3,mount[2]+.059,mount[3]+.015,.191,.49,.41,-.17);
 if(has(6))attach(6,mount[0]-.018,mount[1]+.054,.073,.5,.5,-.08);
 if(has(7))attach(7,mount[2]+.104,mount[3]+.041,.091,.5,.5,wave*.1);
 if(o.venom>0||o.chill>0||o.elite){
 g.save();g.globalCompositeOperation='lighter';halo(g,0,0,w*.55,o.chill>0?'#4fcafa77':o.venom>0?'#bc48fc77':'#ff983434');g.restore()
 }
 if(o.flash>0){g.globalCompositeOperation='lighter';g.globalAlpha=.56;sprite(g,im,0,0,w)}
 g.restore()
}
function drawMap(){
 let g=mini;g.clearRect(0,0,240,240);
 for(let i=6;i>0;i--)circle(g,120,120,i*19,'#9fd7d532',1.6);
 for(let m of mobs)if(!m.dead)circle(g,120+m.x*.033,120+m.y*.033,m.boss?9:m.elite?6:m.group?3:1.9,m.boss?'#ff3535':m.elite?'#ffbf38':m.group?'#47efdd':m.l>p.l+4?'#f67e6355':'#9de3c0a8');
 let x=120+p.x*.033,y=120+p.y*.033;circle(g,x,y,8,'#fff');circle(g,x,y,5,'#ffb000');
}
function field(){
 let z=min(5,floor(hypot(p.x,p.y)/565)),tile=1220;
 // Keep a fixed camera across all six forms. The same ruins stay in frame.
 zoom=min(W*.78/lengths[5],H*1.04/lengths[5],1.9);
 let morph=state==='morph';
 const duel=mobs.find(m=>m.boss&&!m.dead&&dist(m,p)<reach(m)+130);
 let dx=0,dy=0;
 if(duel&&!morph&&state==='play'){
 const proximity=smooth((reach(duel)+130-dist(duel,p))/160);
 dx=clamp((duel.x-p.x)*zoom*.4,-W*.18,W*.18)*proximity;
 dy=clamp((duel.y-p.y)*zoom*.34,-H*.105,H*.105)*proximity
 }
 panX+=(dx-panX)*.105;panY+=(dy-panY)*.105;
 c.save();c.translate(W/2-panX+(r()-.5)*shake,H/2-panY+(r()-.5)*shake);c.scale(zoom,zoom);c.translate(-p.x,-p.y);
 let L=(W/2+abs(panX))/zoom+30,T=(H/2+abs(panY))/zoom+30;
 c.save();c.translate(-615,-495);for(let i=floor((p.x-L+615)/tile);i<=(p.x+L+615)/tile;i++)for(let j=floor((p.y-T+495)/tile);j<=(p.y+T+495)/tile;j++){
 c.save();c.translate((i+.5)*tile,(j+.5)*tile);c.scale(i%2?-1:1,j%2?-1:1);c.drawImage(art.sea,-tile/2,-tile/2,tile+1,tile+1);c.restore()
 }
 c.restore();c.fillStyle=['#00132859','#001b395e','#26155370','#29072966','#630b0066','#06042777'][z];c.fillRect(p.x-L,p.y-T,2*L,2*T);
 if(hypot(p.x,p.y)+hypot(L,T)>radius){
 c.beginPath();c.rect(p.x-L,p.y-T,L*2,T*2);c.arc(0,0,radius,0,tau);c.fillStyle='#000916bf';c.fill('evenodd');circle(c,0,0,radius,'#7ee6e685',4)
 }
 for(let i=0;i<95;i++){
 let u=(i*365.78+clock*6-p.x*.23)%W,v=(i*156.32-clock*15-p.y*.23)%H;
 circle(c,p.x+((u+W)%W-W/2)/zoom,p.y+((v+H)%H-H/2)/zoom,1.6+sin(clock+i),'#c4f6ee69')
 }
 let visible=mobs.filter(m=>!m.dead&&abs(m.x-p.x)<L+m.size*.6&&abs(m.y-p.y)<T+m.size*.6).sort((a,b)=>a.y-b.y);
 for(let m of visible)if(m.wind>0){
 let {x,y}=m.target;circle(c,x,y,m.rad,'#ef240440');circle(c,x,y,m.rad,'#ff5539',2.5/zoom);circle(c,x,y,m.rad*(1-m.wind/m.total),'#ff875677')
 }
 const labels=[];
 for(let m of visible){
 let {x,y,size:w}=m;cast(m,w,'m'+m.id);c.save();c.translate(x,y+w*.18);c.scale(1,.36);halo(c,0,0,w*.62,'#010308ed');c.restore();
 beast(c,m,x,y,w);
 let color=m.boss?'#ff6252':m.elite?'#ffcc58':edible(m)?'#97ffb0':m.l>p.l+3?'#ff9675':'#fce9b0',top=y-art['m'+m.id].height/art['m'+m.id].width*w*.51-9/zoom;
 let sx=(x-p.x)*zoom-panX,sy=(top-p.y)*zoom-panY;
 let fits=abs(sx)<W/2-40&&abs(sy)<H/2-15;
 if(!morph&&fits&&(m.boss||m.elite||dist(p,m)<max(200,reach(m)+100)||zoom>.65&&(!edible(m)||m.l>=p.l-5))&&
 (m.boss||m.elite||!labels.some(([a,b])=>abs(a-sx)<79&&abs(b-sy)<17))){
 labels.push([sx,sy]);text(c,(m.boss?'☠ ':m.elite?'★ 领主 ':'')+species[m.id]+' Lv.'+m.l,x,top,(m.boss?19:12)/zoom,color)
 }
 if(!morph&&fits&&(m.hp<m.max||m.boss)){
 let width=(m.boss?170:57)/zoom;c.fillStyle='#1d0805';c.fillRect(x-width/2,top+3/zoom,width,5/zoom);c.fillStyle='#f04931';c.fillRect(x-width/2,top+3/zoom,width*m.hp/m.max,4/zoom)
 }
 }
 if(state!=='hatch'&&!morph){
 let w=stat.size;
 cast(p,w,'h'+p.s);halo(c,p.x,p.y,w*.87,'#ffda4938');c.save();c.translate(p.x,p.y+w*.235);c.scale(1,.29);
 circle(c,0,0,w*.47,p.ifr>0?'#8efaff99':p.s>2?'#ffe59a46':'#ffe59aaa',1.65/zoom);c.restore();
 beast(c,p,p.x,p.y,w,true);
 if(p.shield>0)circle(c,p.x,p.y,w*.56,'#ffdf7b99',3/zoom);
 if(p.ifr>0){c.save();c.translate(p.x,p.y);c.scale(1,.63);circle(c,0,0,w*.54,'#95faff8c',1.6/zoom);c.restore()}
 }
 shafts();
 for(let f of fx){
 let a=f.t/f.life;c.save();c.globalAlpha=clamp((1-a)*2,0,1);
 if(f.type==='spark'){c.globalCompositeOperation='lighter';c.strokeStyle=f.col;c.lineWidth=2.4/zoom;c.beginPath();c.moveTo(f.x+f.vx*f.t,f.y+f.vy*f.t);c.lineTo(f.x+f.vx*(f.t-.052),f.y+f.vy*(f.t-.052));c.stroke()}
 if(f.type==='bow'){
 c.translate(f.x,f.y);c.rotate(f.a);c.globalCompositeOperation='screen';
 c.strokeStyle=f.hard?'#abfaffaa':'#b5fbff57';c.lineWidth=(f.hard?4:2)*(1-a)/zoom;
 c.beginPath();c.ellipse(0,0,f.w*(.16+a*.3),f.w*(.14+a*.26),0,-1.77,1.77);c.stroke()
 }
 if(f.type==='foam'){
 c.globalAlpha=(1-a)*.83;circle(c,f.x+f.vx*f.t,f.y+f.vy*f.t,f.rad*(1-a*.55)/zoom,'#d0ffff',1/zoom)
 }
 if(f.type==='wake'){
 c.translate(f.x,f.y);c.rotate(f.a);c.globalCompositeOperation='screen';
 c.lineWidth=1.4/zoom;c.strokeStyle='rgba(135,240,255,'+.33*(1-a)+')';
 for(let i of [-1,1]){
 c.beginPath();c.moveTo(0,i*(.09+a*.24)*f.w);c.quadraticCurveTo(-f.w*.14,i*f.w*(.1+a*.27),-f.w*.31,i*f.w*(.025+a*.22));c.stroke();
 circle(c,-f.w*a*.23,i*f.w*a*.19,1+a*2,'#adffff80',.85)
 }}
 if(f.type==='text'){
 const pad=min(W*.32,f.s.length*f.size*.61+6),sx=clamp((f.x-p.x)*zoom-panX,pad-W/2,W/2-pad);
 text(c,f.s,p.x+(sx+panX)/zoom,f.y-(25+a*55)/zoom,f.size*(1+.41*Math.exp(-a*9))/zoom,f.col)
 }
 if(f.type==='flare'){
 c.translate(f.x,f.y);c.globalCompositeOperation='lighter';c.rotate(f.rot+a*.43);c.scale(1,.087);halo(c,0,0,f.rad*(1+a),f.col)
 }
 if(f.type==='spire'){
 c.translate(f.x,f.y);c.globalCompositeOperation='lighter';c.scale(.14,1);halo(c,0,-100,215,f.col)
 }
 if(f.type==='ring')circle(c,f.x,f.y,a*f.rad,f.col,4*(1-a));
 if(f.type==='loot')sprite(c,art[(f.q>=3?'r':'o')+f.i],f.x,f.y-(40+75*a)/zoom,44/zoom);
 if(f.type==='eat'){
 let tx=p.x+f.face*stat.size*.41,ty=p.y+stat.size*.4*sin(p.tilt),ease=a*a*(3-2*a);
 c.save();c.globalCompositeOperation='lighter';halo(c,tx,ty,stat.size*.18+18,'#ffac4474');
 if(p.s>=2){
 c.translate(tx,ty);c.rotate(Math.atan2(f.m.y-ty,f.m.x-tx));
 for(let j=0;j<9;j++){
 let t=(a+j/9)%1,radius=(1-t)*min(stat.size*.48,290),off=sin(j*19+t*4)*radius*.64;
 c.strokeStyle='rgba(158,242,255,'+sin(t*PI)*.78+')';c.lineWidth=1.7/zoom;c.beginPath();c.moveTo(radius,off);c.quadraticCurveTo(radius*.48,off*.24,radius*.28,off*.13);c.stroke()
 }}
 c.restore();
 beast(c,f.m,f.m.x*(1-ease)+tx*ease,f.m.y*(1-ease)+ty*ease-22*sin(a*PI),max(.1,f.m.size*(1-ease)))
 }
 c.restore()
 }
 for(let m of visible)if(m.wind>0){
 let {x,y}=m.target;
 circle(c,x,y,m.rad,'#ff5437',2/zoom);circle(c,x,y,m.rad*(1-m.wind/m.total),'#ffbb85',1.5/zoom);
 if(m.elite)text(c,'领主重击',x,y-m.rad-8/zoom,15/zoom,'#ffbd62');
 if(m.boss)text(c,m.hp<m.max*.4?'尸鲲狂暴 · 冲刺闪避':'灭世吞吸 · 速离红圈',x,y-m.rad-9/zoom,16,'#ffb992')
 }
 c.restore();
 let boss=duel;
 if(boss&&!morph){
 let w=min(370,W*.65),y=H<500?H-77:H-115;
 text(c,'灭世尸鲲　'+Math.ceil(boss.hp/boss.max*100)+'%',W*.5,y-7,17,'#ffbb73','KaiTi');
 c.fillStyle='#dfb875';c.fillRect((W-w)/2,y,w,8);c.fillStyle='#2f0607';c.fillRect((W-w)/2+1,y+1,w-2,6);
 c.fillStyle='#e93a24';c.fillRect((W-w)/2+1,y+1,(w-2)*boss.hp/boss.max,6)
 }
 let v=c.createRadialGradient(W/2,H/2,min(W,H)*.24,W/2,H/2,hypot(W,H)*.54);v.addColorStop(0,'#01061500');v.addColorStop(1,p.hp<stat.hp*.25?'#9c0909aa':'#010614c9');c.fillStyle=v;c.fillRect(0,0,W,H);
 if(joy){circle(c,joy.ox,joy.oy,46,'#ffefcb66',2);let [x,y]=direction();circle(c,joy.ox+29*x,joy.oy+29*y,17,'#ffecbf89')}
 if(ready()&&state==='play'&&!$('evolve').hidden){
 let b=$('evolve').getBoundingClientRect();
 for(let i=0;i<40;i++){let v=(clock*.72+i*.13)%1;circle(c,b.x+b.width*(.5+.53*sin(i*13+v*.14)),b.bottom-b.height*v*1.7,1.6*(1-v)+.4,gold)}
 }
}
function sigil(g,x,y,R,t){
 g.save();g.translate(x,y);g.rotate(t*.28);g.globalCompositeOperation='lighter';halo(g,0,0,R*1.3,'#f9790b8c');
 for(let f of [.58,.76,.8,.99,1])circle(g,0,0,R*f,'#ffcd7199',f===.8?2:1);
 for(let i=0;i<64;i++){
 g.rotate(tau/64);g.fillStyle='#ffe18fbb';g.fillRect(0,R*.81,2,R*(i%4?.05:.17));
 if(!(i%4))text(g,'乾坤震巽坎离艮兑'[i/4%8],0,-R*.85,R*.09,gold,'KaiTi')
 }
 g.restore()
}
function storm(g,x,y,w,t,now){
 g.save();g.translate(x,y);g.globalCompositeOperation='lighter';
 let post=t>.45,a=post?(t-.45)/.55:t/.45;
 g.rotate(now*.14);
 let rays=36;
 for(let i=0;i<rays;i++){
 g.rotate(tau/rays);g.globalAlpha=(.15+.14*sin(i*7+now*4))*(post?1-a*.88:a);
 let l=w*(.85+.52*cos(i*4+now));
 g.beginPath();g.moveTo(0,0);g.lineTo(l,-w*.014);g.lineTo(l,w*.018);g.closePath();g.fillStyle=i%3?'#ff9a1b':'#fffabc';g.fill()
 }
 g.globalAlpha=1;
 for(let i=0;i<3;i++){
 let v=post?a*2.6-i*.23:1-a+i*.18;
 if(v>0&&v<1){
 g.globalAlpha=1-v;circle(g,0,0,v*w*1.22,i===1?'#ffeabb':'#fa7c23',post?9*(1-v)+1:2)
 }}
 g.globalAlpha=1;halo(g,0,0,w*(post?.92-.51*a:.24+a*.26),post?'#ff9b38ac':'#ffc7789a');
 g.restore()
}
function smooth(a){a=clamp(a,0,1);return a*a*(3-2*a)}
function metamorph(x,y,t,w){
 const before=lengths[old.s]*zoom,after=stat.size*zoom;
 const rise=smooth((t-.19)/.5),pulse=smooth(t/.24)*(1-smooth((t-.76)/.24));
 // Start and finish at the exact world scale. A travelling front reveals the new anatomy.
 let size=before+(after-before)*rise;
 size*=1+max(0,w*.78/after-1)*pulse;
 size+=after*.085*sin(smooth((t-.43)/.31)*PI);
 let sweep=smooth((t-.29)/.35),f=p.face;
 y+=(H*.5-y)*smooth((t-.75)/.25);
 c.save();c.translate(x,y);
 let swelling=sin(t*PI)*(.075+.045*sin(t*PI*8));
 c.scale(1,1+swelling);
 const edge=(.75-1.5*sweep)*size;
 for(let fresh of [false,true]){
 if((fresh&&sweep===0)||(!fresh&&sweep===1))continue;
 c.save();c.beginPath();
 let sign=(fresh?1:-1)*f;
 c.moveTo(sign*size,-size);
 for(let j=-24;j<=24;j++){
 let dy=j/24;
 c.lineTo(f*(edge+size*(.14*dy*dy+.018*sin(19*dy+clock*7))) - sign,dy*size)
 }
 c.lineTo(sign*size,size);c.closePath();c.clip();
 beast(c,fresh?p:old,0,0,size,true);c.restore()
 }
 if(sweep>0&&sweep<1){
 c.globalCompositeOperation='lighter';c.globalAlpha=sin(sweep*PI);c.translate(f*edge,0);c.scale(.2,1);halo(c,0,0,size*.53,'#fff1a8');
 for(let i=0;i<38;i++)circle(c,sin(i*27+clock*5)*size*.24,cos(i*1.7+clock*2)*size*.33,1+i%4,'#ffe3a2')
 }
 c.restore()
}
function ceremony(dt){
 let egg=state==='hatch',len=egg?2.25:4.65,t=anim/len,w=min(W*.81,H*.75,680),x=W/2,y=H*.49;
 let dark=egg?.9:.69*smooth(t/.24)*(1-smooth((t-.72)/.28));
 c.fillStyle='rgba(2,7,18,'+dark+')';c.fillRect(0,0,W,H);
 c.save();if(!egg)c.globalAlpha=smooth(t/.18)*(1-smooth((t-.73)/.27));
 let impact=max(0,1-abs(t-.45)*6);
 x+=sin(t*407)*impact*11;y+=cos(t*275)*impact*7;
 storm(c,x,y,w,t,clock);
 sigil(c,x,y,w*(.44+.06*sin(t*PI)),clock*2+t*t*6);
 if(!egg&&t<.45){
 let items=p.gear;
 for(let [i,n] of items.entries()){
 let a=clock*2+i*tau/items.length,d=w*.42*clamp((.45-t)*6,0,1);
 sprite(c,art[(p.bag[n]>=3?'r':'o')+n],x+d*cos(a),y+d*sin(a)*.67,w*.125)
 }
 }
 for(let i=0;i<116;i++){
 let a=i*23.2+clock*.32,q=(t*2.65+i*.157)%1,d=(t<.45?1-q:q)*w*.87;
 c.globalAlpha=sin(q*PI);circle(c,x+cos(a)*d,y+sin(a)*d,1+i%3,'#ffce74')
 }
 c.restore();
 if(!egg)metamorph(x-panX,y-panY,t,w);
 if(t<.45){
 if(egg)sprite(c,anim>.66?art.o8:art.r8,x+sin(anim*49)*t*10,y,w*(.28+t*.18));
 
 }else{
 if(egg)beast(c,p,x,y,w*(.76+.22*Math.exp(-(t-.45)*15)),true);
 c.save();if(!egg)c.globalAlpha=1-smooth((t-.78)/.19);
 c.save();c.translate(x,H*.89);c.scale(1,.115);halo(c,0,0,w*.61,'#00060fff');c.restore();
 text(c,egg?'灵 胎 破 壳':'逆 天 进 化',x,H*.123,min(W*.08,H*.09,62),gold,'KaiTi');
 let prev=egg?0:stats(old).power,k=1-(1-clamp((t-.45)*3,0,1))**3;
 text(c,forms[p.s]+'　战力 '+round(prev+(stat.power-prev)*k).toLocaleString('en-US'),x,H*.905,min(W*.058,H*.056,34),'#ffe39c','KaiTi');c.restore()
 }
 c.fillStyle='rgba(255,237,173,'+max(0,.73-abs(t-.45)*12)+')';c.fillRect(0,0,W,H);
 anim+=dt;if(t<.45&&anim/len>=.45){chime();cue('crit',1,.54)}
 if(anim>=len){state='play';$('hud').hidden=false;burst(p,gold,52,300);if(!egg){shake=5+p.s;ring(p,stat.size*.76,'#c8ffff');ring(p,stat.size,'#efc873')};p.ifr=2;p.burn=p.slow=0;save()}
}
function victory(dt){
 let t=anim/2.6,x=W/2,y=H*.49,w=min(W*.85,H,780);
 c.fillStyle='#080210e3';c.fillRect(0,0,W,H);
 sigil(c,x,y,w*.42,clock*2);
 let k=min(1,t*1.9),away=(1-k**2);
 if(k<1)beast(c,{...finisher,face:-1,tilt:0,flash:0},x+w*(.37*away-.05),y,w*.53*away)
 beast(c,{...p,face:1,tilt:0,flash:0,bite:0},x-w*.25*away,y,w*(.39+.31*k),true);
 if(t>.46){
 c.fillStyle='rgba(255,205,97,'+max(0,1-abs(t-.54)*11)+')';c.fillRect(0,0,W,H);
 text(c,'吞 噬 成 功',x,H*.18,min(W*.08,H*.1,59),gold,'KaiTi');
 text(c,'灭世尸鲲  ·  天品妖丹',x,H*.83,min(W*.05,H*.07,32),'#ffcf87','KaiTi')
 }
 if(t<=.54&&(anim+dt)/2.6>.54)chime();
 anim+=dt;if(anim>=2.6){state='win';result(true)}
}
function hud(){
 $('name').textContent=forms[p.s]+'　Lv.'+p.l;
 $('portrait').style.backgroundImage='url(assets/h'+p.s+'.webp)';$('portrait').style.backgroundPosition='left center';
 shownPower+=round((stat.power-shownPower)*.35);if(abs(shownPower-stat.power)<3)shownPower=stat.power;
 $('power').textContent='战力 '+shownPower.toLocaleString('en-US')+(p.shield?'　盾 '+round(p.shield):'');
 document.querySelectorAll('.bar').forEach((e,i)=>{
 let a=i?p.xp:Math.ceil(p.hp),b=i?need(p.l):stat.hp;
 e.firstChild.style.width=(i&&p.l===30?100:clamp(a/b,0,1)*100)+'%';
 e.lastChild.textContent=i&&p.l===30?'满级':(i?'经验 ':'生命 ')+a+' / '+b
 });
 $('bag').classList.toggle('newLoot',p.unseen.some(Boolean));
 $('dash').textContent=p.cd>0?p.cd.toFixed(1):'冲刺';$('evolve').hidden=!ready();
 let z=min(5,floor(hypot(p.x,p.y)/565));$('zone').textContent=zones[z];
 $('tip').textContent=hintEnd>time?hint:ready()?'境界压制 · 经验 8%':p.won?'已斩灭世尸鲲':p.s===5?'追猎红点 · 灭世尸鲲':p.l>=z*5+5?'向外海游动 · 猎杀高阶异兽':'';
 logs=logs.filter(a=>a.t>time);$('log').innerHTML=logs.map(a=>'<div style="color:'+a.col+'">'+a.s+'</div>').join('');drawMap()
}


function dialog(html,small=true){
 resetInput();$('veil').hidden=false;$('veil').innerHTML='<div class="panel '+(small?'small':'')+'">'+html+'</div>'
}
function closePanel(){state='play';music();$('veil').hidden=true;$('hud').hidden=false;draft=null;resetInput()}
function result(win){
 dialog('<h2>'+(win?'万鲲之主':'肉身陨灭')+'</h2>'+(win?'灭世尸鲲已被你吞噬，归墟再无天敌。':'血脉与器官保留，回浅滩重塑肉身。')+'<p>'+forms[p.s]+' · 战力 '+stat.power+'<br>吞噬 '+p.kills+' 只　游历 '+floor(p.elapsed/60)+' 分 '+floor(p.elapsed%60)+' 秒</p><button class="gold" id="again">'+(win?'继续游猎':'涅槃重生')+'</button>');
 if(win)chime();else cue('hurt',.9,.63);
 $('again').onclick=()=>{if(win)fx=[];if(!win){p.shield=0;p.x=p.y=p.burn=p.slow=p.boost=p.cd=0;p.hp=stat.hp;p.ifr=4;populate()}closePanel();save()}
}
function pause(){
 if(state!=='play')return;
 save();state='pause';dialog('<h2>归墟</h2><b>猎杀浅滩东北的灭世尸鲲</b><br>越向外海，猎物等级越高。红点标记尸鲲。<br>碧色鱼群适合连吞，金色领主必掉器官。<br>拖动或 WASD 移动，鼠标点击也可游向目标。<br>靠近自动攻击，绿名可一口吞下。<br>红圈蓄满前移开，空格冲刺可短暂无敌。<br>按 B 装配器官，E 手动进化。'+mixer()+'<p><button id="back">返回标题</button></p><button class="gold" id="go">继续游猎</button>');
 $('go').onclick=closePanel;bindMix();music();
 $('back').onclick=()=>{state='home';music();$('veil').hidden=$('hud').hidden=true;$('home').hidden=false;menu()}
}
function describe(i,q){
 return ['攻击 +'+9*q+'%，冲刺倍率 '+(1.7+.64*q).toFixed(2),'吸血 '+(3.8*q).toFixed(1)+'%，移速 +'+8*q,'移速 +'+24*q+'，命中减速 58%','防御强化，反弹 '+13*q+'% 敌方攻击','中毒 2.6 秒，每秒 '+21*q+'% 攻击','攻击 +'+q*5.5+'%，溅射 '+q*24+'%','暴击 +'+9.5*q+'%，经验 +'+7*q+'%','生命 +'+11*q+'%，吞噬回血 +'+(1.4*q).toFixed(1)+'%'][i]
}
function build(evo){
 if(state!=='play'||(evo&&!ready()))return;
 state=evo?'evo':'bag';$('bag').style.borderColor='';draft={...p,bag:[...p.bag],variants:p.variants.map(a=>a.slice()),unseen:[...p.unseen],gear:[...p.gear],path:[...p.path],face:-1,tilt:0,flash:0,bite:0};focus=p.unseen[p.latest]?p.latest:max(0,p.bag.findIndex(Boolean));
 let choice=0;if(evo){draft.s++;draft.path[0]++}
 dialog(`<div class="crown"></div><button class="close" id="close">×</button><h2>${evo?'血脉进化':'异兽图谱'}</h2>
 <div class="columns"><div class="stage"><b>${evo?forms[p.s]+' → ':''}${forms[draft.s]}</b>
 <canvas id="preview" width="680" height="420"></canvas>
 <div class="stats" id="stats"></div></div>
 <div>${evo?'<b>择一血脉 · 本次永久强化</b><div class="choices">'+paths.map((v,i)=>'<button>'+v+'<small>'+boons[i]+'</small></button>').join('')+'</div>':'<div id="lineage">'+paths.map((v,i)=>v+' × '+p.path[i]).join('　')+'</div>'}
 <div id="slots"></div><div class="organs">${org.map((n,i)=>'<button data-q="'+p.bag[i]+'" style="--q:'+colors[p.bag[i]]+';color:'+colors[p.bag[i]]+'"><img src="assets/'+(p.bag[i]>=3?'r':'o')+i+'.webp" style="opacity:'+(p.bag[i]?1:.25)+'">'+(p.bag[i]?quality[p.bag[i]]+'·':'')+n+'</button>').join('')}</div>
 <div id="detail"></div><div id="rolls"></div><div id="bonds"></div></div></div>
 <button class="gold" id="confirm">${evo?'确认进化':'保存构筑'}</button>`,false);
 let organs=[...document.querySelectorAll('.organs button')],choices=[...document.querySelectorAll('.choices button')];
 function refresh(warn=''){
 let s=stats(draft),q=draft.bag[focus];draft.unseen[focus]=false;
 $('stats').innerHTML='<b>战力 '+stat.power+' → '+s.power+'</b><br>攻击 '+s.atk+'　生命 '+s.hp+'　防御 '+s.def+'<br>移速 '+s.speed+'　体型 '+s.size+'　暴击 '+round(s.crit*100)+'%<br>吸血 '+round(s.leech*100)+'%　经验 ×'+s.xp.toFixed(2)+'　反伤 '+round(s.reflect*100)+'%';
 $('slots').innerHTML='器官 '+draft.gear.length+' / '+slots(draft)+'　<small style="display:inline">'+(p.s===5?'终极形态':caps[p.s]+' 级可进化')+'</small>';
 let on=draft.gear.includes(focus);
 $('detail').innerHTML='<b>'+org[focus]+'　</b>'+describe(focus,q||1)+(q?'<button id="wear">'+(on?'卸下':'装上')+'</button>':'')+
 '<small>'+(warn||(q?'点选词条换用 · 保留当前与两件备选 · 双翼互斥':'掉落于 '+species.filter((_,i)=>drops[i]===focus).join('、')) )+'</small>';
 $('rolls').innerHTML=draft.variants[focus].map((v,j)=>'<button class="'+(j?'':'chosen')+'" style="color:'+colors[v.q]+'">'+(j?'':'✓ ')+quality[v.q]+' · '+affix(v)+'</button>').join('');
 if(q)$('wear').onclick=()=>{
 let a=draft.gear;
 if(on)a.splice(a.indexOf(focus),1);
 else{
 if((focus===1||focus===2)&&a.includes(3-focus))a.splice(a.indexOf(3-focus),1);
 if(a.length>=slots(draft))return refresh('槽位已满，请先卸下一个器官');a.push(focus)}
 refresh()
 };
 [...$('rolls').children].forEach((b,j)=>b.onclick=()=>{
 let a=draft.variants[focus];[a[0],a[j]]=[a[j],a[0]];draft.bag[focus]=a[0].q;
 refresh(on?'已预览替换效果，确认后生效':'已选中，装上后生效')
 });
 $('bonds').innerHTML=bonds.map(([x,y,n,d],i)=>{
 if(!s.sy[i]&&focus!==x&&focus!==y)return '';
 return '<div class="'+(s.sy[i]?'lit':'dim')+'">'+(s.sy[i]?'◆ '+n+'（'+org[x]+'＋'+org[y]+'）':'配'+org[focus===x?y:x]+' · '+n)+'　'+d+'</div>'
 }).join('');
 organs.forEach((b,i)=>{
 let v=draft.bag[i];
 b.classList.toggle('chosen',draft.gear.includes(i));b.classList.toggle('focused',i===focus);b.classList.toggle('fresh',draft.unseen[i]);
 b.dataset.q=v;b.style.color=colors[v];b.style.setProperty('--q',colors[v]);
 b.firstChild.src=art[(v>=3?'r':'o')+i].src;b.lastChild.textContent=(v?quality[v]+'·':'')+org[i]
 });
 choices.forEach((b,i)=>b.classList.toggle('chosen',choice===i))
 }
 choices.forEach((b,i)=>b.onclick=()=>{draft.path[choice]--;choice=i;draft.path[i]++;refresh()});
 organs.forEach((b,i)=>b.onclick=()=>{focus=i;refresh()});
 $('close').onclick=closePanel;
 $('confirm').onclick=()=>{
 old=p;draft.face=p.face;draft.tilt=p.tilt;let ratio=p.hp/stat.hp;p=draft;stat=stats(p);p.shield=stat.sy[7]?min(p.shield||0,stat.hp*.25):0;p.hp=stat.hp*(evo?1:ratio);closePanel();save();
 if(evo){fx=[];state='morph';$('hud').hidden=true;anim=0;cue('morph',.84,1.22);cue('roar',.48,.75,1.65)}
 else notify('器官已融合 · 战力 '+stat.power,1.6)
 };refresh()
}
function preview(){
 let g=$('preview').getContext('2d');g.clearRect(0,0,680,420);storm(g,340,210,385,.81,clock);sigil(g,340,210,192,clock);for(let i=0;i<44;i++){let a=i*8+clock*.29,d=(i*37+clock*34)%236;circle(g,340+cos(a)*d*1.4,210+sin(a)*d,1+i%3,'#ffd681bb')}beast(g,draft,311,234,454,true)
}
function menu(){
 let a=load();$('start').disabled=false;$('start').textContent=a?'续  前  缘':'破 壳 入 世';
 $('start').onclick=()=>begin(!!a);
 $('resume').innerHTML=a?forms[a.s]+' · Lv.'+a.l+'　<button id="restart">重新孵化</button>':'';
 if(a)$('restart').onclick=()=>{
 dialog('<h2>重新孵化</h2>将替换当前本地存档<p><button id="no">取消</button> <button id="yes">从头开始</button></p>');
 $('no').onclick=()=>$('veil').hidden=true;$('yes').onclick=()=>begin(false)
 }
}
$('dash').onpointerdown=e=>{e.preventDefault();dash()};$('bag').onclick=()=>build(false);$('evolve').onclick=()=>build(true);$('pause').onclick=pause;
window.addEventListener('keydown',e=>{
 if(e.repeat)return;keys.add(e.code);
 if(e.code==='Escape'){if(['bag','pause','evo'].includes(state))closePanel();else pause()}
 if(e.code==='Space'){e.preventDefault();dash()}
 if(e.code==='KeyB')build(false);if(e.code==='KeyE')build(true)
});
window.addEventListener('keyup',e=>keys.delete(e.code));
$('world').onpointerdown=e=>{
 if(state!=='play'||joy)return;
 $('world').setPointerCapture(e.pointerId);aim=null;
 joy={id:e.pointerId,ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY}
};
$('world').onpointermove=e=>{if(joy&&joy.id===e.pointerId){joy.x=e.clientX;joy.y=e.clientY}};
$('world').onpointerup=e=>{
 if(joy&&joy.id===e.pointerId){
 if(hypot(joy.x-joy.ox,joy.y-joy.oy)<6)aim={x:p.x+(e.clientX-W/2+panX)/zoom,y:p.y+(e.clientY-H/2+panY)/zoom};
 joy=null
 }};
$('world').onpointercancel=()=>joy=null;window.addEventListener('blur',resetInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio?.suspend()}else audio?.resume()});
window.addEventListener('pagehide',save);
let last=0,uiTimer=0;
function frame(ms){
 let dt=min(.06,(ms-last)/1000);last=ms;clock+=dt;
 if(state==='play'||state==='morph'||state==='hatch'){
 if(state==='play')tick(dt);if(fx.length>340)fx.splice(0,fx.length-340);
 fx=fx.filter(f=>(f.t+=dt)<f.life);shake*=.82;
 if((uiTimer-=dt)<=0){hud();uiTimer=.08}
 field();if(state==='hatch'||state==='morph')ceremony(dt)
 }else if(state==='victory')victory(dt);else if(state==='bag'||state==='evo')preview();
 requestAnimationFrame(frame)
}
let names=['sea','title'];for(let [prefix,n] of [['m',16],['o',9],['r',9],['h',6]])for(let i=0;i<n;i++)names.push(prefix+i);
Promise.all(names.map(n=>new Promise((ok,fail)=>{
 let a=art[n]=new Image();a.onload=ok;a.onerror=()=>fail(n);a.src='assets/'+n+'.webp'
}))).then(()=>{grade();menu();requestAnimationFrame(frame)}).catch(n=>$('start').textContent='资源缺失 '+n);







