import {H, R, dist, rng, generateMap, readyBall, move, resetBall} from './field.js?v=4';
export * from './field.js?v=4';

export const GOAL=12, PICKUP_DELAY=.85, REROLL_PRICE=5, EXIT_RADIUS=29;
const REACH=27, PICKUP_RADIUS=R+12, BURST_RADIUS=43;
export const TOOLS=[
  {id:'star',name:'風車手裏剣',uses:3,trigger:'斬撃',desc:'進む先に刃を飛ばし、草と蜂を貫く。'},
  {id:'bolt',name:'雷のばち',uses:3,trigger:'太鼓',desc:'太鼓に当てると蜂に落雷。いなければ草を刈る。'},
  {id:'bell',name:'招き鈴',uses:2,trigger:'打ち返し',desc:'バーで打ち返すと光った巣と小判を一括回収。'},
  {id:'charm',name:'身代わり札',uses:1,trigger:'落下',desc:'残機を失う落下を一度だけ防ぐ。'},
  {id:'fan',name:'紅葉扇',uses:3,trigger:'草刈り',desc:'半分刈った草むらを、一気に刈り尽くす。'},
  {id:'shell',name:'返しの笠',uses:2,trigger:'被弾',desc:'蜂の針を防いで、その場で反撃する。'}
];
export const toolById=id=>TOOLS.find(t=>t.id===id);
const point=p=>({x:p.x,y:p.y});
const at=(s,type,p,extra={})=>s.events.push({type,...point(p),...extra});
export const nextXP=level=>24+8*(level-1);

function guard(s,p) {
  if(s.boss||s.enemies.length>=5||s.enemies.some(e=>e.home===p.index))return;
  const phase=p.index*1.1;
  s.enemies.push({x:p.x+32*Math.cos(phase),y:p.y,home:p.index,phase,alive:true});
}

export function newState(seed){
  const map=generateMap(seed);
  const state={
    ...map,ball:readyBall(),mode:'ready',left:.48,right:Math.PI-.48,charge:0,
    score:0,honey:0,coins:0,lives:3,hp:3,level:1,xp:0,
    inventory:Object.fromEntries(TOOLS.map(t=>[t.id,0])),choices:[],rerolled:false,
    random:rng(map.seed^0xb7540f4), enemies:[],boss:null,items:[],projectiles:[],
    time:0,elapsed:0,events:[],saved:0,invincible:0,attackCooldown:0,
    slash:0,chain:0,chainLeft:0,swingDelay:0,boostCooldown:0,
    bumperFlash:map.bumpers.map(()=>0),direction:'up',motion:'idle',
    walkPhase:0,launching:false,stallTime:0,stallX:391,stallY:527,
    cutCount:0,defeated:0,bestCut:0
  };
  guard(state,state.patches[3]); guard(state,state.patches[4]);
  return state;
}

// Draft actual consumables. No stat mutations or time-based rewards.
function draft(s,exclude=[]) {
  const pool=TOOLS.map(t=>t.id).filter(id=>!exclude.includes(id));
  s.choices=[];
  while(s.choices.length<3){
    const i=Math.floor(s.random()*pool.length);
    s.choices.push(pool.splice(i,1)[0]);
  }
}
function checkLevel(s) {
  if(s.mode!=='play'||s.xp<nextXP(s.level))return;
  s.xp-=nextXP(s.level); s.level++;
  s.mode='pick'; s.rerolled=false; draft(s);
  s.events.push({type:'level'});
}
export function reroll(s) {
  if(s.mode!=='pick'||s.coins<REROLL_PRICE||s.rerolled)return false;
  s.coins-=REROLL_PRICE; s.rerolled=true;
  draft(s,s.choices);
  return true;
}
export function pick(s,index) {
  if(s.mode!=='pick'||!Number.isInteger(index)||!s.choices[index])return false;
  const item=toolById(s.choices[index]);
  s.inventory[item.id]+=item.uses;
  s.mode='play'; s.choices=[];
  s.events.push({type:'pickup',id:item.id});
  checkLevel(s); // carry overflow across multiple levels from a single haul
  return true;
}
function use(s,id,p) {
  if(!s.inventory[id])return false;
  s.inventory[id]--; at(s,'used',p,{id}); return true;
}
export function drop(s,x,y,type,amount=1,patch=null) {
  const it={x,y,type,amount,patch,born:s.elapsed,readyAt:s.elapsed+PICKUP_DELAY,departed:false};
  s.items.push(it); at(s,'reveal',it,{kind:type});
  return it;
}
export const available=(s,it)=>it.departed&&s.elapsed>=it.readyAt;

function refresh(s) {
  // Harvest in another meadow (or hit a drum) before a cleared patch sprouts again.
  for(const p of s.patches){
    if(!p.taken||dist(p,s.ball)<80)continue;
    if(p.lastHarvest===s.honey&&!s.regrowOnDrum)continue;
    p.round++; p.cut=0; p.taken=p.revealed=p.cleared=false;
    p.tufts.forEach(t=>t.cut=false);
    at(s,'grow',p);
  }
}
function invokeQueen(s) {
  s.boss={x:195,y:120,hp:3,phase:0,latch:false,flash:0};
  s.enemies.length=0;
  s.events.push({type:'boss'});
}
export function collect(s,ring=false) {
  ring=ring&&s.inventory.bell>0;
  let rang=false;
  const keep=[];
  for(const it of s.items){
    const d=dist(s.ball,it);
    if(d>EXIT_RADIUS)it.departed=true;
    if(!available(s,it)||(!ring&&d>PICKUP_RADIUS)){keep.push(it);continue;}
    if(ring&&d>PICKUP_RADIUS)rang=true;
    if(it.type==='hive'){
      s.honey++; s.score+=500; s.xp+=10;
      const patch=s.patches[it.patch];
      if(patch){patch.taken=true;patch.lastHarvest=s.honey;}
      at(s,'hive',it);
      if(!s.boss&&s.honey>=GOAL)invokeQueen(s);
      if(!s.boss){
        const target=s.patches.find(p=>dist(s.ball,p)>125&&!s.enemies.some(e=>e.home===p.index)&&!p.taken);
        if(target)guard(s,target);
      }
    }else{
      s.coins+=it.amount; s.score+=it.amount*25; at(s,'coin',it,{amount:it.amount});
    }
  }
  s.items=keep;
  if(rang)use(s,'bell',s.ball);
}

function hurtEnemy(s,e) {
  if(e===s.boss){
    if(e.flash>0)return;
    e.hp--; e.flash=.55; e.latch=true;
    s.score+=1000; at(s,'bossHit',e,{hp:e.hp});
    if(e.hp===0){
      s.mode='win'; s.score+=3000+s.lives*500; s.events.push({type:'win'});
    }
  }else if(e.alive){
    e.alive=false; s.defeated++; s.score+=150; s.xp+=3;
    at(s,'defeat',e,{radius:BURST_RADIUS}); drop(s,e.x,e.y,'coin',2);
    mow(s,e,BURST_RADIUS);
  }
}

// At 240 Hz a fast slash crosses many tufts. Cut the entire swept strip even
// between sound/animation beats. A meadow grants each reward just once.
export function mow(s,origin,radius=REACH) {
  let total=0;
  const blades=[];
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
      if(p.cut<p.tufts.length&&use(s,'fan',p)){
        for(const t of p.tufts)if(!t.cut)cut(t);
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
    }
  }
  if(total){
    s.chain=s.chainLeft>0?s.chain+total:total;
    s.chainLeft=.46; s.bestCut=Math.max(s.bestCut,s.chain);
    s.cutCount+=total; s.score+=total*5;
    at(s,'grass',origin,{blades,chain:s.chain});
  }
  return total;
}
function arc(s,b) {
  s.slash=.15; s.swingDelay=.105;
  at(s,'slash',b,{angle:Math.atan2(b.vy,b.vx)});
  const speed=Math.hypot(b.vx,b.vy);
  if(speed>0&&use(s,'star',b)){
    const k=660/speed;
    s.projectiles.push({...point(b),vx:b.vx*k,vy:b.vy*k,life:.69});
  }
}
function attack(s,dt) {
  const b=s.ball;
  const grass=mow(s,b);
  let hit=false;
  if(!s.attackCooldown){
    for(const e of s.enemies){
      if(e.alive&&dist(e,b)<REACH+3){hurtEnemy(s,e);hit=true;}
    }
    const q=s.boss;
    if(q&&!q.flash&&!q.latch&&dist(q,b)<REACH+12){hurtEnemy(s,q);hit=true;}
  }
  if(hit||(grass&&!s.swingDelay)){
    arc(s,b);
    if(hit)s.attackCooldown=.36;
  }
  for(const star of s.projectiles){
    star.x+=star.vx*dt; star.y+=star.vy*dt; star.life-=dt;
    mow(s,star,20);
    for(const e of s.enemies)if(e.alive&&dist(star,e)<24)hurtEnemy(s,e);
    if(s.boss&&dist(star,s.boss)<30&&!star.hitBoss){
      hurtEnemy(s,s.boss);star.hitBoss=true;
    }
  }
  s.projectiles=s.projectiles.filter(p=>p.life>0&&p.x>15&&p.x<374&&p.y>16&&p.y<550);
}
function thunder(s,drum) {
  if(!s.inventory.bolt)return;
  const nearest=arr=>arr.reduce((a,b)=>!a||dist(a,drum)>dist(b,drum)?b:a,null);
  const enemy=s.boss??nearest(s.enemies.filter(e=>e.alive));
  if(enemy?.flash>0)return;
  const target=enemy??nearest(s.patches.filter(p=>!p.revealed));
  if(!target||!use(s,'bolt',drum))return;
  at(s,'lightning',drum,{end:point(target)});
  if(enemy)hurtEnemy(s,enemy); else mow(s,target,48);
}
function patrol(s,dt) {
  for(const e of s.enemies){
    const p=s.patches[e.home];
    e.phase+=dt*(1.45+.04*s.honey);
    e.x=p.x+32*Math.cos(e.phase); e.y=p.y+18*Math.sin(e.phase);
  }
  const q=s.boss;
  if(!q)return;
  q.flash=Math.max(0,q.flash-dt);
  q.phase+=dt*1.35;
  q.x=195+100*Math.sin(q.phase); q.y=145-25*Math.cos(2*q.phase);
  if(dist(q,s.ball)>58)q.latch=false;
}
function sting(s,e) {
  if(s.invincible||!e.alive&&e!==s.boss)return;
  if(use(s,'shell',s.ball))hurtEnemy(s,e);
  else{
    s.hp--; at(s,'sting',s.ball);
    if(!s.hp){s.lives--;s.hp=3;resetBall(s);}
  }
  s.invincible=1.2;
}

export function step(s,input,dt) {
  if(s.mode!=='play'&&s.mode!=='ready')return;
  s.time+=dt;
  for(let i=0;i<s.bumpers.length;i++)s.bumperFlash[i]=Math.max(0,s.bumperFlash[i]-dt);
  for(const k of ['slash','swingDelay','chainLeft','attackCooldown','saved','boostCooldown','invincible'])
    s[k]=Math.max(0,s[k]-dt);
  const hits=move(s,input,dt);
  if(s.mode==='ready')return;
  s.elapsed+=dt;
  const b=s.ball;
  if(s.stallTime>2.1){resetBall(s);s.events.push({type:'unstuck'});return;}
  if(b.y>H+8){
    if(s.saved>0)s.events.push({type:'save'});
    else if(!use(s,'charm',b)){s.lives--;s.hp=3;s.events.push({type:'drain'});}
    resetBall(s);return;
  }
  if(!s.launching){
    patrol(s,dt);
    if(hits.drum)thunder(s,hits.drum);
    if(s.mode==='win')return;
    attack(s,dt);
    if(s.mode==='win')return;
    collect(s,!!s.inventory.bell&&hits.flip);
    s.regrowOnDrum=!!hits.drum;
    refresh(s);
    for(const e of s.enemies)if(e.alive&&dist(b,e)<R+7)sting(s,e);
    if(s.boss&&!s.boss.flash&&dist(b,s.boss)<R+12)sting(s,s.boss);
    s.enemies=s.enemies.filter(e=>e.alive);
    checkLevel(s);
  }
}
