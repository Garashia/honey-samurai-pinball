export const W=416,H=576,R=8;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const LAUNCH={x:391,y:527},LEFT={x:133,y:516},RIGHT={x:261,y:516};
export const RUN_SECONDS=180,SHOP_INTERVAL=30;
export const MAX_SPEED=1050,BUMPER_LIMIT=840,BOOST_INTERVAL=.2;
export const walls=[
[12,460,12,72],[12,72,23,45],[23,45,50,16],[50,16,350,16],[350,16,382,36],[382,36,404,65],[404,65,404,552],
[12,460,133,516],[378,460,261,516],[378,548,404,548],[378,120,378,548],
// Single, open slingshot faces: no narrow parallel channels or horizontal shelves.
[18,360,76,404],[372,360,314,404]
];
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const segDist=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-ax-t*dx,y-ay-t*dy)};
function clearPoint(x,y,r,bumpers){return x-r>30&&x+r<361&&y-r>33&&y+r<444&&walls.every(w=>segDist(x,y,...w)>r+9)&&bumpers.every(b=>Math.hypot(x-b.x,y-b.y)>b.r+r+12);}
export function generateMap(seed=(Math.random()*4294967296)>>>0){
 const random=rng(seed);
 // Fan-style shot corridors: sparse offset bumper banks and open central/side returns.
 const bumpers=[[101,135,19],[289,135,19],[196,249,18],[69,305,13],[323,305,13]].map(([x,y,r],i)=>({x:Math.round(x+(random()-.5)*(i<3?28:16)),y:Math.round(y+(random()-.5)*26),r}));
 const grass=[];for(let row=0;row<5;row++)for(let col=0;col<5;col++){for(let attempt=0;attempt<12;attempt++){const x=Math.round(55+col*70+(random()-.5)*32),y=Math.round(63+row*79+(random()-.5)*38);if(clearPoint(x,y,13,bumpers)&&grass.every(g=>distance(g,{x,y})>36)){grass.push({x,y,r:13,alive:true,loot:random()<.62?'hive':'coin'});break}}}
 return {seed:seed>>>0,bumpers,grass,items:[],enemies:[]};
}
export function segment(ball,ax,ay,bx,by,r=0,e=.82,surface=null){
 const dx=bx-ax,dy=by-ay,t=clamp(((ball.x-ax)*dx+(ball.y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
 const px=ax+t*dx,py=ay+t*dy;let nx=ball.x-px,ny=ball.y-py,d=Math.hypot(nx,ny);const lim=R+r;
 if(d>=lim)return false;
 if(d<.0001){nx=-dy;ny=dx;d=Math.hypot(nx,ny)||1;}nx/=d;ny/=d;
 const penetration=lim-Math.hypot(ball.x-px,ball.y-py);ball.x+=nx*(penetration+.03);ball.y+=ny*(penetration+.03);
 const sx=surface?-surface*(py-ay):0,sy=surface?surface*(px-ax):0;
 const vn=(ball.vx-sx)*nx+(ball.vy-sy)*ny;
 if(vn<0){ball.vx-=(1+e)*vn*nx;ball.vy-=(1+e)*vn*ny;}return vn<0;
}
export function circle(ball,o,boost=true){
 let dx=ball.x-o.x,dy=ball.y-o.y,d=Math.hypot(dx,dy);if(d>=R+o.r)return false;
 if(d<.001){dx=0;dy=-1;d=1;}const nx=dx/d,ny=dy/d;ball.x=o.x+nx*(R+o.r+.03);ball.y=o.y+ny*(R+o.r+.03);const vn=ball.vx*nx+ball.vy*ny;
 if(vn>=0)return false;
 // Passive reflection never adds kinetic energy. Powered contacts have one global
 // refractory window and limited added energy, not an unconditional impulse.
 const before=Math.hypot(ball.vx,ball.vy),normal=-vn*.91;
 ball.vx+=(normal-vn)*nx;ball.vy+=(normal-vn)*ny;
 if(boost&&before<BUMPER_LIMIT){
   const speed2=ball.vx**2+ball.vy**2,desired=Math.min(BUMPER_LIMIT,Math.hypot(before,290));
   const extra=Math.sqrt(Math.max(normal*normal,normal*normal+desired*desired-speed2))-normal;
   ball.vx+=extra*nx;ball.vy+=extra*ny;
 }
 return true;
}
const readyBall=()=>({...LAUNCH,vx:0,vy:0});
export const UPGRADES=[
 {id:'blade',name:'長刃',desc:'自動斬撃の範囲 +7',base:5,max:5},
 {id:'tempo',name:'早業',desc:'斬撃間隔を短縮',base:5,max:5},
 {id:'magnet',name:'収集袋',desc:'解禁後の拾得範囲 +5',base:4,max:4},
 {id:'guard',name:'護符',desc:'残機 +1（上限5）・体力回復',base:7,max:99}
];
export function upgradeCost(s,u){return u.base+Math.floor((s.upgrades[u.id]||0)*2);}
export function buy(s,id){if(s.mode!=='shop')return false;const u=UPGRADES.find(v=>v.id===id);if(!u||s.upgrades[id]>=u.max||s.coins<upgradeCost(s,u)||(id==='guard'&&s.lives>=5&&s.hp===3))return false;s.coins-=upgradeCost(s,u);s.upgrades[id]++;if(id==='guard'){s.lives=Math.min(5,s.lives+1);s.hp=3;}s.events.push('buy');return true;}
export function closeShop(s){if(s.mode==='shop'){s.mode='play';s.events.push('resume');}}
export function newState(seed){const map=generateMap(seed);return {ball:readyBall(),mode:'ready',score:0,lives:3,hp:3,...map,coins:0,honey:0,elapsed:0,nextShop:SHOP_INTERVAL,nextWave:6,wave:0,random:rng(map.seed^0xAB12CD34),upgrades:{blade:0,tempo:0,magnet:0,guard:0},bumperFlash:map.bumpers.map(()=>0),boostCooldown:0,left:.48,right:Math.PI-.48,charge:0,time:0,slash:0,attackCooldown:0,saved:0,invincible:0,events:[],motion:'idle',direction:'up',walkPhase:0,launching:false,stallTime:0,stallX:LAUNCH.x,stallY:LAUNCH.y};}
function resetBall(s){s.ball=readyBall();s.mode=s.lives>0?'ready':'over';s.charge=0;s.saved=0;s.motion='idle';s.direction='up';s.launching=false;s.stallTime=0;s.stallX=LAUNCH.x;s.stallY=LAUNCH.y;}
export function launch(s){if(s.mode!=='ready')return;const power=Math.max(.1,s.charge);s.ball={...LAUNCH,vx:0,vy:-(760+power*250)};s.charge=0;s.mode='play';s.launching=true;s.motion='fly';s.direction='up';s.saved=5;s.stallTime=0;s.stallX=LAUNCH.x;s.stallY=LAUNCH.y;s.events.push('launch');}
export function flipEnd(x,y,a){return [x+53*Math.cos(a),y+53*Math.sin(a)];}
export function drop(s,x,y,type,amount=1,delay=.85){s.items.push({x,y,type,amount,readyAt:s.elapsed+delay,departed:false,born:s.elapsed});}
function scatter(s,x,y,type,amount){const b=s.ball,angle=Math.atan2(y-b.y,x-b.x);let tx=x,ty=y;for(const a of [angle,angle+Math.PI/2,angle-Math.PI/2,angle+Math.PI]){const nx=x+Math.cos(a)*18,ny=y+Math.sin(a)*18;if(clearPoint(nx,ny,6,s.bumpers)){tx=nx;ty=ny;break}}drop(s,tx,ty,type,amount);}
export function collect(s){const radius=R+10+s.upgrades.magnet*5;for(const it of s.items){if(it.got)continue;const d=distance(s.ball,it);if(d>radius+8)it.departed=true;if(it.departed&&s.elapsed>=it.readyAt&&d<=radius){it.got=true;if(it.type==='hive'){s.honey++;s.score+=500;s.events.push('hive');}else{s.coins+=it.amount;s.score+=it.amount*25;s.events.push('coin');}}}s.items=s.items.filter(it=>!it.got);}
function spawnPoint(s,r){for(let i=0;i<120;i++){const p={x:Math.round(42+s.random()*312),y:Math.round(42+s.random()*388)};if(clearPoint(p.x,p.y,r,s.bumpers)&&distance(p,s.ball)>55&&s.grass.every(g=>!g.alive||distance(g,p)>g.r+r+5)&&s.items.every(g=>distance(g,p)>24)&&s.enemies.every(e=>!e.alive||distance(e,p)>24))return p;}return null;}
export function spawnWave(s){
 s.wave++;const intensity=Math.min(5,1+Math.floor(s.elapsed/35));let count=s.items.filter(i=>i.type==='hive').length;
 for(let i=0;i<intensity&&count<28;i++){const p=spawnPoint(s,10);if(!p)break;drop(s,p.x,p.y,'hive',1,.6);count++;if(s.enemies.filter(e=>e.alive).length<18){const q=spawnPoint(s,7);if(q)s.enemies.push({...q,alive:true,vx:0,vy:0});}}
 for(let i=0;i<2+intensity&&s.grass.filter(g=>g.alive).length<32&&s.items.length<120;i++){const p=spawnPoint(s,13);if(!p)break;s.grass.push({...p,r:13,alive:true,loot:s.random()<.60?'hive':'coin'});}
 s.nextWave=s.elapsed+Math.max(4,9-Math.floor(s.elapsed/30));s.events.push('wave');
}
function attack(s){if(s.attackCooldown>0)return;const r=27+s.upgrades.blade*7,b=s.ball,targets=s.grass.filter(g=>g.alive&&distance(b,g)<r+g.r*.5),bees=s.enemies.filter(e=>e.alive&&distance(b,e)<r);if(!targets.length&&!bees.length)return;
 s.attackCooldown=Math.max(.16,.48-s.upgrades.tempo*.065);s.slash=.21;s.events.push('slash');
 for(const g of targets){g.alive=false;s.score+=40;scatter(s,g.x,g.y,g.loot,g.loot==='coin'?3:1);if(g.loot==='hive')scatter(s,g.x-7,g.y+7,'coin',1);}
 for(const e of bees){e.alive=false;s.score+=150;scatter(s,e.x,e.y,'coin',2);}
}
export function step(s,input,dt){
 if(s.mode==='shop'||s.mode==='win'||s.mode==='over')return;
 s.time+=dt;for(let i=0;i<s.bumpers.length;i++)s.bumperFlash[i]=Math.max(0,s.bumperFlash[i]-dt);
 for(const k of ['slash','attackCooldown','saved','boostCooldown','invincible'])s[k]=Math.max(0,s[k]-dt);
 const oldL=s.left,oldR=s.right,targetL=input.left?-.68:.48,targetR=input.right?Math.PI+.68:Math.PI-.48;
 s.left+=clamp(targetL-s.left,-19*dt,19*dt);s.right+=clamp(targetR-s.right,-19*dt,19*dt);
 if(s.mode==='ready'){if(input.launch)s.charge=clamp(s.charge+dt*.9,0,1);return;}
 s.elapsed+=dt;if(s.elapsed>=RUN_SECONDS){s.mode='win';s.score+=s.honey*100+1000;s.events.push('win');return;}
 if(s.elapsed>=s.nextShop){s.nextShop+=SHOP_INTERVAL;s.mode='shop';s.events.push('shop');return;}
 const b=s.ball;let v=Math.hypot(b.vx,b.vy);
 if(s.launching){b.vy+=70*dt;if(b.y<93&&b.x>378&&b.vy<0)b.vx=-Math.max(160,Math.abs(b.vy)*.56);if(b.x<368)s.launching=false;}
 else{const drag=Math.exp(-.12*dt);b.vx*=drag;b.vy=b.vy*drag+285*dt;}
 b.x+=b.vx*dt;b.y+=b.vy*dt;
 // Resolve shared endpoints and overlapping flipper/rail contacts iteratively.
 for(let pass=0;pass<3;pass++){
 for(const [ax,ay,bx,by] of walls)segment(b,ax,ay,bx,by,2);
 for(let i=0;i<s.bumpers.length;i++){const boost=s.boostCooldown===0&&s.bumperFlash[i]===0&&Math.hypot(b.vx,b.vy)<BUMPER_LIMIT;if(circle(b,s.bumpers[i],boost)&&boost){s.boostCooldown=BOOST_INTERVAL;s.bumperFlash[i]=.25;s.score+=50;s.events.push('bump');}}
 for(const [x,y,a,old] of [[LEFT.x,LEFT.y,s.left,oldL],[RIGHT.x,RIGHT.y,s.right,oldR]]){const [ex,ey]=flipEnd(x,y,a);if(segment(b,x,y,ex,ey,5,.75,pass===0?(a-old)/dt:0)&&pass===0)s.events.push('flip');}
 }
 v=Math.hypot(b.vx,b.vy);if(v>MAX_SPEED){b.vx*=MAX_SPEED/v;b.vy*=MAX_SPEED/v;v=MAX_SPEED;}
 // Pose only: neither animation nor pickups steer or accelerate the samurai.
 s.motion=v<105?'walk':'fly';if(v>12)s.direction=Math.abs(b.vx)>Math.abs(b.vy)?b.vx>0?'right':'left':b.vy>0?'down':'up';s.walkPhase+=v*dt/16;
 if(s.elapsed>=s.nextWave)spawnWave(s);
 if(!s.launching){attack(s);collect(s);for(const e of s.enemies){if(!e.alive)continue;const dx=b.x-e.x,dy=b.y-e.y,d=Math.hypot(dx,dy);if(d>0&&b.x<370){const speed=21+Math.min(30,s.elapsed*.12),nx=e.x+dx/d*speed*dt,ny=e.y+dy/d*speed*dt;if(clearPoint(nx,ny,6,s.bumpers)){e.x=nx;e.y=ny;}}if(distance(b,e)<R+7&&s.invincible===0){s.hp--;s.invincible=1.2;s.events.push('sting');if(s.hp<=0){s.lives--;s.hp=3;resetBall(s);s.events.push('drain');return;}}}}
 // Detect local confinement rather than low speed alone. A trapped ball returns to
 // the plunger for free; never inject a random steering force. Holding a flipper
 // to cradle a ball is intentional and does not trigger this escape.
 if(Math.hypot(b.x-s.stallX,b.y-s.stallY)>22){s.stallTime=0;s.stallX=b.x;s.stallY=b.y;}else if(!(b.y>480&&(input.left||input.right)))s.stallTime+=dt;else s.stallTime=0;
 if(s.stallTime>2.1){resetBall(s);s.events.push('unstuck');return;}
 if(b.y>H+8){if(s.saved>0)s.events.push('save');else{s.lives--;s.hp=3;s.events.push('drain');}resetBall(s);}
 s.grass=s.grass.filter(g=>g.alive);s.enemies=s.enemies.filter(e=>e.alive);
}
