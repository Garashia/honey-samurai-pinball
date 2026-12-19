import {H,R,dist,rng,generateMap,readyBall,move,resetBall,isOpen,clamp,LEFT,RIGHT} from './field.js?v=9';
import {fieldState,updateField,slashPath,leftOf,PICKUP_DELAY} from './field-items.js?v=7';
export * from './field-items.js?v=7';
import {equipment,checkLevel,chest,nextXP,eligible} from './equipment.js?v=7';
export * from './field.js?v=9';
export * from './equipment.js?v=7';

export const RUN_SECONDS=600, EXIT_RADIUS=29;
export const NET_Y=564;
export const BOSS_TIMES=[90,210,330,450,540];
const BURST_RADIUS=43, PACK_SIZE=5;
const point=p=>({x:p.x,y:p.y});
const at=(s,type,p,extra={})=>s.events.push({type,...point(p),...extra});
export const reach=s=>leftOf(s,'fury')?64:s.evolved.blade?42:24+3*s.inventory.blade;
export const clock=s=>{
  const left=Math.max(0,Math.ceil(RUN_SECONDS-s.elapsed));
  return String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
};

function guard(s,p,swarm=false){
  if(!p||s.enemies.length>=(swarm?8:Math.min(8,3+s.wave))||s.enemies.some(e=>e.home===p.index))return;
  const phase=p.index*1.1;
  const hp=s.wave>=4?3:s.wave>=2?2:1;
  s.enemies.push({x:p.x+32*Math.cos(phase),y:p.y,home:p.index,phase,hp,alive:true,flash:0,latch:false});
}
export function newState(seed){
  const map=generateMap(seed);
  const state={
    ...map,...equipment(),field:fieldState(map.seed),ball:readyBall(),mode:'ready',left:.48,right:Math.PI-.48,charge:0,
    score:0,honey:0,coins:0,lives:3,hp:3,level:1,xp:0,
    random:rng(map.seed^0xb7540f4),enemies:[],boss:null,items:[],projectiles:[],
    wave:0,nextGuard:7,nextBoss:0,bossKills:0,ice:0,cradle:0,
    net:false,returning:false,pendingPick:false,
    time:0,elapsed:0,events:[],saved:0,invincible:0,attackCooldown:0,
    slash:0,chain:0,chainLeft:0,swingDelay:0,boostCooldown:0,
    bumperFlash:map.bumpers.map(()=>0),direction:'up',motion:'idle',
    walkPhase:0,launching:false,stallTime:0,stallX:391,stallY:527,
    cutCount:0,defeated:0,bestCut:0
  };
  guard(state,state.patches[3]);guard(state,state.patches[4]);
  return state;
}
function use(s,id,delay,p){
  if(!s.inventory[id]||s.cool[id]>0)return false;
  s.cool[id]=delay;
  at(s,'used',p,{id});return true;
}
export function drop(s,x,y,type,amount=1,patch=null){
  const it={x,y,type,amount,patch,born:s.elapsed,readyAt:s.elapsed+PICKUP_DELAY,departed:false};
  s.items.push(it);at(s,'reveal',it,{kind:type,amount});return it;
}
// One physical pickup per kill. Look just outside overlapping loot or a drum.
function dropHivePack(s,origin){
  let best=null,clearance=-1;
  for(const radius of [0,32,48,66,88]){
    for(let i=0;i<(radius?12:1);i++){
      const angle=i*Math.PI/6;
      const p={x:Math.round(origin.x+radius*Math.cos(angle)),y:Math.round(origin.y+radius*Math.sin(angle))};
      if(!isOpen(p,13,s.bumpers))continue;
      const gap=s.items.reduce((d,it)=>Math.min(d,dist(p,it)),s.field.orb?dist(p,s.field.orb):Infinity);
      if(gap>=30)return drop(s,p.x,p.y,'hive',PACK_SIZE);
      if(gap>clearance){best=p;clearance=gap;}
    }
  }
  const p=best??origin;
  return drop(s,p.x,p.y,'hive',PACK_SIZE);
}
export const available=(s,it)=>it.departed&&s.elapsed>=it.readyAt;
function refresh(s,drum){
  for(const p of s.patches){
    if(!p.taken||dist(p,s.ball)<80)continue;
    if(p.lastHarvest===s.honey&&!drum)continue;
    p.round++;p.cut=0;p.taken=p.revealed=p.cleared=false;
    p.tufts.forEach(t=>t.cut=false);
    at(s,'grow',p);
  }
}
function waves(s){
  const wave=Math.min(4,Math.floor(s.elapsed/120));
  if(wave!==s.wave){s.wave=wave;s.events.push({type:'wave'});}
  if(s.elapsed>=s.nextGuard){
    s.nextGuard=s.elapsed+7-s.wave;
    const target=s.patches.find(p=>dist(s.ball,p)>125&&!s.enemies.some(e=>e.home===p.index));
    guard(s,target);
  }
  if(s.elapsed>=BOSS_TIMES[s.nextBoss]){
    s.nextBoss++;
    if(!s.boss){
      const max=3+s.nextBoss;
      s.boss={x:195,y:120,hp:max,max,phase:0,latch:false,flash:0};
      s.events.push({type:'boss'});
    }
  }
}
function harvest(s,it,silent){
  const count=it.amount,amount=count*(it.bonus?2:10+2*s.inventory.pouch);
  if(it.bonus)s.field.feastTotal+=count;
  // Process each hive for milestone rewards, but emit only one pickup effect.
  for(let n=0;n<count;n++){
    s.honey++;
    if(s.inventory.heart&&++s.herbs>=7-s.inventory.heart){
      s.herbs=0;s.hp=Math.min(3,s.hp+1);
    }
    if(s.honey%12===0&&s.lives<5){s.lives++;s.events.push({type:'life'});}
  }
  s.score+=count*(it.bonus?1000:500);s.xp+=amount;
  const p=s.patches[it.patch];
  if(p){p.taken=true;p.lastHarvest=s.honey;}
  if(!silent)at(s,'hive',it,{amount,count,bonus:!!it.bonus});
  if(count>1)s.field.showUntil=Math.max(s.field.showUntil,s.elapsed+.45);
}
export function collect(s,ring=false,magnet=false){
  ring=!magnet&&ring&&s.inventory.bell>0&&!s.cool.bell;
  const range=20+5*s.inventory.cord;
  let rang=false,freeze=false,throwGold=false;
  const keep=[],loot=[];
  const beforeXP=s.xp,beforeHoney=s.honey;
  for(const it of s.items){
    const d=dist(s.ball,it);
    if(d>Math.max(EXIT_RADIUS,range+5))it.departed=true;
    if(!available(s,it)||(!magnet&&!ring&&d>range)){keep.push(it);continue;}
    if(ring&&d>range)rang=true;
    if(magnet||ring)loot.push({x:it.x,y:it.y,kind:it.type,amount:it.amount,bonus:!!it.bonus});
    if(it.type==='hive'){harvest(s,it,magnet||ring);freeze=true;}
    else if(it.type==='chest'){
      s.score+=1000;at(s,'treasure',it);chest(s);
    }else{
      s.coins+=it.amount;s.score+=it.amount*25;
      if(!magnet&&!ring)at(s,'coin',it,{amount:it.amount});
      throwGold=true;
    }
  }
  if(magnet||keep.length<s.items.length)coverPickup(s);
  s.items=keep;
  if(magnet&&!loot.length){
    // A recently used bell can leave nothing to attract. The magnet still pays out.
    s.coins+=10;s.score+=250;
  }
  if(magnet||loot.length){
    at(s,'gather',s.ball,{loot,xp:s.xp-beforeXP,hives:s.honey-beforeHoney,magnet});
    if(loot.length)s.field.showUntil=s.elapsed+.65;
  }
  if(rang)use(s,'bell',24-5*s.inventory.bell,s.ball);
  // Resolve attacks after collection, preserving any fresh loot they create.
  if(freeze&&use(s,'ice',8,s.ball)){
    s.ice=s.evolved.ice?4:1+.5*s.inventory.ice;
    if(s.evolved.ice)for(const e of targets(s))hurtEnemy(s,e);
  }
  if(throwGold)strike(s,s.ball,'coinshot');
}
function targets(s){
  const live=s.enemies.filter(e=>e.alive);
  return s.boss?[s.boss,...live]:live;
}
function hurtEnemy(s,e,power=1,instant=false){
  if((e.flash>0&&!instant)||e.alive===false||!e.hp)return;
  e.hp=Math.max(0,e.hp-power);
  if(e===s.boss){
    e.flash=.48;e.latch=true;
    s.score+=200;at(s,'bossHit',e,{hp:e.hp});
    if(!e.hp){
      s.boss=null;s.bossKills++;s.score+=2500;s.xp+=15;
      const where=isOpen(e,10,s.bumpers)?e:s.patches[2];
      drop(s,where.x,where.y,'chest');dropHivePack(s,where);at(s,'bossDown',e);
    }
  }else if(!e.hp){
    e.alive=false;s.defeated++;s.score+=150;s.xp+=3;
    at(s,'defeat',e,{radius:BURST_RADIUS});
    mow(s,e,BURST_RADIUS);dropHivePack(s,e);
  }else{
    e.flash=.25;e.latch=true;at(s,'hit',e);
  }
}
function swarm(s){
  const orb=s.field.orb;
  const near=orb?.id==='flash'&&dist(s.ball,orb)<100&&s.enemies.length<3;
  if(!near&&s.elapsed<s.field.swarmAt)return;
  s.field.swarmAt=s.elapsed+2.5;
  for(const p of s.patches){
    if(dist(p,s.ball)>80)guard(s,p,true);
  }
}
function flashStrike(s){
  const bees=targets(s);
  const points=slashPath(s.ball,bees.length?bees:s.bumpers);
  // Snapshot first. Splash damage can also kill another member of the chain.
  at(s,'flashStrike',s.ball,{points,count:bees.length});
  for(const e of bees)hurtEnemy(s,e,e.hp,true);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(dist(a,b)/16)||1;
    for(let j=1;j<=n;j++)mow(s,{x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n},17);
  }
  s.field.showUntil=s.elapsed+.62;
}
// At 240 Hz a fast slash crosses many tufts. Cut the entire swept strip even
// between sound/animation beats. A meadow grants each reward just once.
export function mow(s,origin,radius=reach(s)) {
  let total=0;
  const blades=[],bombs=[];
  for(const p of s.patches){
    if(p.cut===p.tufts.length||dist(p,origin)>radius+73)continue;
    const before=p.cut;
    function cut(t){
      t.cut=true; p.cut++; total++; blades.push(t);
    }
    for(const t of p.tufts){
      if(!t.cut&&(origin.x-t.x)**2+(origin.y-t.y)**2<=radius*radius)cut(t);
    }
    if(before===p.cut)continue;
    if(!p.revealed&&p.cut*2>=p.tufts.length){
      p.revealed=true;
      drop(s,p.x,p.y,'hive',1,p.index);
      if(s.inventory.fan&&p.cut<p.tufts.length){
        const r=s.evolved.fan?120:30+8*s.inventory.fan;
        at(s,'wind',p,{radius:r});
        for(const t of p.tufts)if(!t.cut&&dist(t,p)<=r)cut(t);
        if(s.evolved.fan)bombs.push({p,r,wind:true});
      }
    }
    if(!p.cleared&&p.cut*5>=p.tufts.length*4){
      p.cleared=true;
      const side=p.x<195?1:-1;
      const edge=p.tufts.reduce((best,t)=>
        side*(t.x-best.x)-Math.abs(t.y-p.y)+Math.abs(best.y-p.y)>0?t:best);
      // Keep a single stack at this edge, even if a previous harvest was left behind.
      // Newly cut coins must still wait for a separate pass.
      const prior=s.items.find(it=>it.type==='coin'&&it.patch===p.index);
      if(prior)s.items.splice(s.items.indexOf(prior),1);
      drop(s,edge.x,edge.y,'coin',3+(prior?.amount??0),p.index);
      s.score+=200; s.xp+=2;
      at(s,'clear',p);
      if(use(s,'fire',1.2,p))bombs.push({p,r:s.evolved.fire?118:40+12*s.inventory.fire});
    }
  }
  if(total){
    s.chain=s.chainLeft>0?s.chain+total:total;
    s.chainLeft=.46; s.bestCut=Math.max(s.bestCut,s.chain);
    s.cutCount+=total; s.score+=total*5;
    at(s,'grass',origin,{blades,chain:s.chain});
  }
  for(const {p,r,wind} of bombs){
    if(!wind){
      at(s,'blast',p,{radius:r});
      for(const e of targets(s))if(dist(e,p)<r)hurtEnemy(s,e,s.evolved.fire?3:1);
    }
    mow(s,p,r);
  }
  return total;
}
function blades(s,id,b){
  if(!use(s,id,id==='star'?1.6:.65,b))return;
  const moon=id==='moon',evolved=s.evolved[id];
  const count=evolved?(moon?5:8):s.inventory[id];
  const angle=moon?-Math.PI/2:Math.atan2(b.vy,b.vx);
  const spacing=moon ? .3 : evolved?Math.PI/4:.23;
  for(let i=0;i<count;i++){
    const a=angle+(i-(count-1)/2)*spacing;
    s.projectiles.push({...point(b),id,vx:640*Math.cos(a),vy:640*Math.sin(a),
      life:.92,r:moon?(evolved?38:24):17,hit:new Set()});
  }
}
function attack(s,dt){
  const b=s.ball,r=reach(s),fury=leftOf(s,'fury')>0;
  const grass=mow(s,b);
  let hit=false;
  if(!s.attackCooldown||fury){
    for(const e of targets(s)){
      if(!e.flash&&(!e.latch||fury)&&dist(e,b)<r+(e===s.boss?12:3)){
        hurtEnemy(s,e,fury?4:s.evolved.blade?3:s.inventory.blade>=3?2:1);hit=true;
      }
    }
  }
  if(hit||(grass&&!s.swingDelay)){
    s.slash=.15;s.swingDelay=.105;
    at(s,'slash',b,{angle:Math.atan2(b.vy,b.vx),reach:r});
    if(Math.hypot(b.vx,b.vy)>0)blades(s,'star',b);
    if(hit)s.attackCooldown=.36-.07*s.inventory.stone;
  }
  for(const star of s.projectiles){
    star.x+=star.vx*dt;star.y+=star.vy*dt;star.life-=dt;
    mow(s,star,star.r);
    for(const e of targets(s)){
      if(dist(star,e)<star.r+7&&!star.hit.has(e)){
        hurtEnemy(s,e);star.hit.add(e);
      }
    }
  }
  if(s.projectiles.length)s.projectiles=s.projectiles.filter(p=>p.life>0&&p.x>15&&p.x<374&&p.y>16&&p.y<550);
}
function strike(s,from,id){
  if(!s.inventory[id]||s.cool[id])return;
  const enemies=targets(s).filter(e=>!e.flash).sort((a,b)=>dist(a,from)-dist(b,from));
  const backup=id==='bolt'&&!enemies.length?s.patches.filter(p=>!p.revealed).sort((a,b)=>dist(a,from)-dist(b,from))[0]:null;
  if(!enemies.length&&!backup)return;
  use(s,id,id==='bolt' ? .9 : 1.5,from);
  if(backup){at(s,'lightning',from,{end:point(backup)});mow(s,backup,48);}
  for(const e of enemies.slice(0,s.evolved[id]?Infinity:s.inventory[id])){
    if(e.alive===false)continue;
    at(s,id==='bolt'?'lightning':'gold',from,{end:point(e)});
    hurtEnemy(s,e,s.evolved[id]?2:1);
  }
}
function patrol(s,dt){
  const speed=s.ice?0:dt*(1.45+.2*s.wave);
  for(const e of s.enemies){
    const p=s.patches[e.home];
    e.phase+=speed;
    e.x=p.x+32*Math.cos(e.phase);e.y=p.y+18*Math.sin(e.phase);
    e.flash=Math.max(0,e.flash-dt);
    if(dist(e,s.ball)>50)e.latch=false;
  }
  const q=s.boss;
  if(!q)return;
  q.flash=Math.max(0,q.flash-dt);q.phase+=speed*.9;
  q.x=195+100*Math.sin(q.phase);q.y=145-25*Math.cos(2*q.phase);
  if(dist(q,s.ball)>58)q.latch=false;
}
function sting(s,e){
  if(s.invincible||s.ice||leftOf(s,'fury')||e.flash||e.alive===false)return;
  if(use(s,'shell',32-7*s.inventory.shell,s.ball))hurtEnemy(s,e,3);
  else{
    s.hp--;at(s,'sting',s.ball);
    if(!s.hp){s.lives--;s.hp=3;resetBall(s);}
  }
  s.invincible=1.2;
}

// Keep the flippers live when a reward arrives on the approach. Include fast
// shots that would reach the flippers within the player's reaction window.
function nearBars(b){
  return b.y>=450||(b.y>=300&&b.y+b.vy*.22>=465);
}
function coverPickup(s){
  if(s.mode==='play'&&!s.launching&&!s.returning&&nearBars(s.ball))s.net=true;
}
function rewards(s){
  if(s.xp<nextXP(s.level))return;
  // A second pickup can cross the XP threshold as we leave the flippers.
  // Treat the whole protected pass as one uninterrupted shot.
  if((s.net||s.returning||nearBars(s.ball))&&(s.pendingPick||eligible(s).length)){
    s.pendingPick=true;
    coverPickup(s);
    return;
  }
  s.pendingPick=false;
  // Also protect the approach during the longer pack and magnet animations.
  if(s.elapsed>=s.field.showUntil)checkLevel(s);
}
function rescue(s){
  const b=s.ball;
  if(b.y<410&&!nearBars(b))s.returning=s.net=false;
  if(!s.net||b.y<NET_Y-R||b.vy<=0)return;
  s.net=false;s.returning=true;
  b.y=NET_Y-R;
  b.vx=clamp(((LEFT.x+RIGHT.x)/2-b.x)*1.6+b.vx*.14,-145,145);
  b.vy=-660;
  s.direction='up';s.motion='fly';s.stallTime=s.cradle=0;
  at(s,'netSave',b);
}

export function step(s,input,dt){
  if(s.mode!=='play'&&s.mode!=='ready')return;
  s.time+=dt;
  for(let i=0;i<s.bumpers.length;i++)s.bumperFlash[i]=Math.max(0,s.bumperFlash[i]-dt);
  for(const k of ['slash','swingDelay','chainLeft','attackCooldown','saved','boostCooldown','invincible','ice'])
    s[k]=Math.max(0,s[k]-dt);
  const hits=move(s,input,dt);
  if(s.mode==='ready')return;
  const b=s.ball;
  rescue(s);
  if(s.stallTime>2.1){resetBall(s);s.events.push({type:'unstuck'});return;}
  if(b.y>H+8){
    if(s.saved>0)s.events.push({type:'save'});
    else if(!use(s,'charm',90-15*s.inventory.charm,b)){s.lives--;s.hp=3;s.events.push({type:'drain'});}
    resetBall(s);return;
  }
  // Parking on a held flipper is allowed for aiming, but cannot run out the clock.
  s.cradle=b.y>480&&(input.left||input.right)&&Math.hypot(b.vx,b.vy)<45?s.cradle+dt:0;
  if(s.cradle>1.2)return;
  s.elapsed+=dt;
  if(s.elapsed>=RUN_SECONDS-1e-8){
    s.elapsed=RUN_SECONDS;s.mode='win';s.score+=3000+s.lives*500;
    s.events.push({type:'win'});return;
  }
  for(const id in s.cool)if(s.cool[id])s.cool[id]=Math.max(0,s.cool[id]-dt);
  waves(s);
  swarm(s);
  const power=updateField(s);
  if(power)coverPickup(s);
  if(s.field.swarmAt<=s.elapsed)swarm(s);
  if(!s.launching){
    patrol(s,dt);
    if(power==='flash')flashStrike(s);
    if(power==='magnet')collect(s,false,true);
    if(hits.drum)strike(s,hits.drum,'bolt');
    if(hits.flip)blades(s,'moon',b);
    attack(s,dt);
    if(power!=='magnet')collect(s,hits.flip);
    refresh(s,hits.drum);
    for(const e of targets(s)){
      if(s.mode==='play'&&dist(b,e)<R+(e===s.boss?12:7))sting(s,e);
    }
    s.enemies=s.enemies.filter(e=>e.alive);
    if(s.mode==='play')rewards(s);
  }
}
