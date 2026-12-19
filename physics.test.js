import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,launch,step,segment,circle,generateMap,drop,collect,available,
  mow,isOpen,pick,reroll,toolById,nextXP,clock,eligible,owned,TOOLS,SLOTS,chest,evolves,RUN_SECONDS,H,LEFT,RIGHT,MAX_SPEED,BUMPER_LIMIT} from './physics.js';
const idle={},dt=1/240;
function field(){
  const s=newState(1);
  s.mode='play';s.enemies=[];s.bumpers=[];s.ball={x:195,y:445,vx:0,vy:0};
  return s;
}
test('charged plunger enters main playfield',()=>{const s=newState(1);for(let i=0;i<180;i++)step(s,{...idle,launch:true},dt);assert.ok(s.charge>.5);launch(s);assert.ok(s.ball.vy< -850);let inField=false;for(let i=0;i<720;i++){step(s,idle,dt);if(s.ball.x<350)inField=true;}assert.ok(inField);});
test('walking animation never steers toward grass or hive',()=>{const a=newState(1),b=newState(1);for(const s of [a,b]){s.mode='play';s.bumpers=[];s.enemies=[];s.patches=[];s.ball={x:190,y:200,vx:35,vy:0};}drop(b,190,150,'hive');for(let i=0;i<80;i++){step(a,idle,dt);step(b,idle,dt);}assert.deepEqual(a.ball,b.ball);assert.ok(a.ball.vx>0&&a.ball.vy>0);});
test('passive bumpers never increase energy and boosted speed is capped',()=>{for(const v of [100,400,830,950])for(const vy of [0,120,300]){let b={x:21,y:0,vx:-v,vy};let a=Math.hypot(b.vx,b.vy);circle(b,{x:0,y:0,r:15},false);assert.ok(Math.hypot(b.vx,b.vy)<=a+1e-6);b={x:21,y:0,vx:-v,vy};circle(b,{x:0,y:0,r:15},true);assert.ok(Math.hypot(b.vx,b.vy)<=Math.max(a,BUMPER_LIMIT)+1e-6);}});
test('both flippers independent',()=>{const s=newState(1);for(let i=0;i<30;i++)step(s,{...idle,left:true,right:true},dt);assert.ok(s.left<0&&s.right>Math.PI);});
test('drain spends life unless saved; trapped player returns without random nudge or life loss',()=>{const s=newState(1);s.mode='play';s.ball.y=H+20;step(s,idle,dt);assert.equal(s.lives,2);s.mode='play';s.ball={x:190,y:210,vx:0,vy:0};s.stallX=190;s.stallY=210;s.stallTime=2.1;step(s,idle,dt);assert.equal(s.mode,'ready');assert.equal(s.lives,2);assert.ok(s.events.some(e=>e.type==='unstuck'));});
test('drain gap is open',()=>{const s=newState(1);s.mode='play';s.ball={x:(LEFT.x+RIGHT.x)/2,y:510,vx:0,vy:180};for(let i=0;i<200&&s.mode==='play';i++)step(s,idle,dt);assert.equal(s.mode,'ready');assert.equal(s.lives,2)});
test('wall resolves penetration and bounces',()=>{const b={x:5,y:20,vx:-100,vy:0};assert.ok(segment(b,0,0,0,40,0));assert.ok(b.x>=8&&b.vx>0)});

test('meadows are dense, seeded and clear of walls and bumpers',()=>{
  assert.deepEqual(generateMap(6),generateMap(6));
  assert.notDeepEqual(generateMap(6),generateMap(7));
  for(let i=0;i<120;i++){
    const m=generateMap(i);
    assert.equal(m.patches.length,8);
    assert.ok(m.patches.flatMap(p=>p.tufts).length>300);
    for(const p of m.patches){
      assert.ok(p.tufts.length>=20);
      for(const t of p.tufts)assert.ok(isOpen(t,9,m.bumpers));
    }
  }
});
test('two consecutive drums do not add a second boost',()=>{
  const s=field();s.patches=[];
  s.bumpers=[{x:100,y:100,r:18},{x:190,y:100,r:18}];s.bumperFlash=[0,0];
  s.ball={x:124,y:100,vx:-150,vy:0};step(s,idle,dt);
  assert.ok(s.boostCooldown>0&&s.ball.vx>290);
  s.ball={x:166,y:100,vx:150,vy:0};step(s,idle,dt);
  assert.ok(s.ball.vx<0&&s.ball.vx>=-150);
});
test('grass gives one hive at 50%, coins and XP at 80%, with visible stubble',()=>{
  const s=field(),p=s.patches[0];
  for(const [i,t] of p.tufts.entries()){
    assert.equal(mow(s,t,1),1);assert.ok(t.cut);
    assert.equal(mow(s,t,1),0);
    assert.equal(s.items.filter(d=>d.type==='hive').length,Number((i+1)*2>=p.tufts.length));
    assert.equal(s.items.filter(d=>d.type==='coin').length,Number((i+1)*5>=p.tufts.length*4));
  }
  assert.equal(s.xp,2);assert.equal(s.items[1].amount,3);
  assert.equal(s.bestCut,p.tufts.length);
});
test('neither contact nor a bell can bypass a new drop lock',()=>{
  const s=field();s.inventory.bell=2;
  const it=drop(s,150,100,'hive');s.ball={x:150,y:100};
  s.elapsed=2;collect(s,true);assert.equal(s.honey,0);
  s.ball.x+=50;collect(s);assert.ok(available(s,it));
  s.ball.x-=50;collect(s);assert.equal(s.honey,1);assert.equal(s.xp,10);
  drop(s,60,100,'coin',3);collect(s,true);
  assert.equal(s.coins,0);assert.equal(s.inventory.bell,2);
  s.elapsed+=.86;collect(s,true);
  assert.equal(s.coins,3);assert.equal(s.inventory.bell,2);assert.equal(s.cool.bell,14);
});
test('grass grows again on a later harvest even when coins were left',()=>{
  const s=field(),p=s.patches[0];
  mow(s,p,70);collect(s);s.elapsed=1;Object.assign(s.ball,{x:p.x,y:p.y});collect(s);
  assert.equal(s.honey,1);
  Object.assign(s.ball,{x:195,y:445});step(s,idle,dt);
  assert.equal(p.round,0);
  const it=drop(s,195,445,'hive');it.departed=true;s.elapsed=2;
  step(s,idle,dt);
  assert.equal(p.round,1);assert.ok(p.tufts.every(t=>!t.cut));
  mow(s,p,70);assert.equal(s.items.filter(d=>d.type==='coin').length,1);
  assert.equal(s.items.find(d=>d.type==='coin').amount,6);
});
test('time advances waves without giving a level or opening a shop',()=>{
  const s=field();s.elapsed=215;step(s,idle,dt);
  assert.equal(s.mode,'play');assert.equal(s.level,1);assert.equal(s.xp,0);
});
test('level freezes play, rerolls once, carries XP and grants equipment',()=>{
  const s=field();s.xp=nextXP(1)+4;step(s,idle,dt);
  assert.equal(s.level,2);assert.equal(s.xp,4);assert.equal(s.mode,'pick');
  const initial=s.choices.slice(),ball={...s.ball},t=s.elapsed;
  assert.equal(new Set(initial).size,3);
  for(let i=0;i<100;i++)step(s,{left:true},dt);
  assert.deepEqual(s.ball,ball);assert.equal(s.elapsed,t);
  assert.equal(reroll(s),false);s.coins=12;
  assert.ok(reroll(s));assert.equal(s.coins,7);assert.ok(!reroll(s));
  assert.ok(s.choices.every(id=>!initial.includes(id)));
  const id=s.choices[1];
  assert.ok(!pick(s,3));assert.ok(pick(s,1));assert.ok(!pick(s,1));
  assert.equal(s.inventory[id],1);assert.equal(s.mode,'play');
  assert.deepEqual(s.ball,ball);
});
test('large rewards carry over multiple thresholds without losing picks',()=>{
  const s=field();s.xp=nextXP(1)+nextXP(2)+1;
  step(s,idle,dt);pick(s,0);assert.equal(s.mode,'pick');
  pick(s,1);assert.equal(s.mode,'play');assert.equal(s.level,3);assert.equal(s.xp,1);
});
test('cutting a bee strikes grass beyond the sword, awards XP and drops one five-hive pack',()=>{
  const s=newState(7),e=s.enemies[0];s.mode='play';
  s.ball={x:e.x-22,y:e.y,vx:0,vy:0};
  step(s,idle,dt);
  assert.equal(s.defeated,1);assert.ok(s.xp>=3);
  const packs=s.items.filter(it=>it.type==='hive'&&it.amount===5);
  assert.equal(packs.length,1);assert.ok(!available(s,packs[0]));
  assert.ok(!s.items.some(it=>it.type==='coin'&&it.amount===2));
  assert.ok(s.patches[e.home].tufts.some(t=>t.cut&&Math.hypot(t.x-s.ball.x,t.y-s.ball.y)>28));
});
test('fan and star scale by level and remain equipped',()=>{
  const s=field(),p=s.patches[0];s.inventory.fan=2;s.inventory.star=2;
  s.ball={x:p.x,y:p.y,vx:200,vy:0};step(s,idle,dt);
  assert.equal(s.projectiles.length,2);assert.ok(s.projectiles[0].vx>630);
  assert.equal(s.inventory.star,2);assert.ok(s.cool.star>0);
  for(const t of p.tufts)mow(s,t,1);
  assert.equal(s.inventory.fan,2);assert.equal(s.events.filter(e=>e.type==="wind").length,1);assert.equal(p.cut,p.tufts.length);
});
test('lightning hits multiple enemies and enters cooldown',()=>{
  const s=newState(1),o=s.bumpers[0];s.mode='play';s.inventory.bolt=3;
  s.ball={x:o.x+o.r+8,y:o.y,vx:-70,vy:0};step(s,idle,dt);
  assert.equal(s.defeated,2);assert.ok(s.cool.bolt>0);
  step(s,idle,dt);assert.equal(s.inventory.bolt,3);
});
test('shell counters a sting and charm is saved for an unprotected drain',()=>{
  const s=newState(4),e=s.enemies[0];s.mode='play';s.inventory.shell=1;
  s.attackCooldown=.2;s.ball={x:e.x,y:e.y,vx:0,vy:0};step(s,idle,dt);
  assert.equal(s.defeated,1);assert.equal(s.hp,3);assert.equal(s.inventory.shell,1);assert.ok(s.cool.shell>0);
  s.inventory.charm=1;s.saved=2;s.ball.y=H+20;step(s,idle,dt);
  assert.equal(s.inventory.charm,1);s.mode='play';s.ball.y=H+20;step(s,idle,dt);
  assert.equal(s.inventory.charm,1);assert.ok(s.cool.charm>0);assert.equal(s.lives,3);
});
test('ten minutes of active play wins even with a live boss',()=>{
  const s=newState(11);assert.equal(clock(s),'10:00');
  for(let i=0;i<1200;i++)step(s,idle,dt);
  assert.equal(s.elapsed,0);
  launch(s);s.elapsed=RUN_SECONDS-2*dt;
  step(s,idle,dt);assert.ok(s.boss);assert.equal(clock(s),'00:01');
  step(s,idle,dt);assert.equal(s.mode,'win');assert.equal(clock(s),'00:00');
  step(s,idle,dt);assert.equal(s.events.filter(e=>e.type==='win').length,1);
  assert.equal(s.bossKills,0);
});
test('last life drained before time runs out ends the run',()=>{
  const s=field();s.elapsed=599;s.lives=1;s.ball.y=H+20;
  step(s,idle,dt);assert.equal(s.mode,'over');
  for(let i=0;i<600;i++)step(s,idle,dt);
  assert.equal(s.mode,'over');assert.equal(clock(s),'00:01');
});
test('12 hives give a life, up to five, never victory',()=>{
  const s=field();s.elapsed=1;
  for(let i=1;i<=36;i++){
    drop(s,195,445,'hive').departed=true;s.elapsed+=1;collect(s);
    if(i===12)assert.equal(s.lives,4);
  }
  assert.equal(s.lives,5);assert.equal(s.mode,'play');assert.equal(s.boss,null);
});
test('boss drops a delayed chest without ending play and cannot be hit twice by lingering',()=>{
  const s=field();s.patches=[];s.elapsed=90;step(s,idle,dt);
  assert.equal(s.boss.hp,4);
  for(let i=0;i<4;i++){
    s.ball={x:s.boss.x,y:s.boss.y,vx:0,vy:0};step(s,idle,dt);
    if(i===3)break;
    s.attackCooldown=s.boss.flash=0;step(s,idle,dt);
    assert.equal(s.boss.hp,3-i);s.ball.y=445;step(s,idle,dt);
  }
  assert.equal(s.bossKills,1);assert.equal(s.mode,'play');assert.equal(s.boss,null);
  const box=s.items.find(i=>i.type==='chest');
  const pack=s.items.find(i=>i.type==='hive'&&i.amount===5);
  assert.ok(pack&&Math.hypot(pack.x-box.x,pack.y-box.y)>=30);
  assert.ok(box&&!available(s,box));assert.equal(s.inventory.blade,1);
  s.ball.y=445;s.elapsed+=1;collect(s);
  Object.assign(s.ball,{x:box.x,y:box.y});collect(s);
  assert.equal(s.inventory.blade,2);
  s.elapsed=210;step(s,idle,dt);assert.equal(s.boss.hp,5);
});
test('starting blade occupies a slot, duplicates strengthen without adding slots',()=>{
  const s=field();assert.deepEqual(owned(s).map(t=>t.id),['blade']);
  s.xp=nextXP(1);step(s,idle,dt);
  assert.ok(pick(s,s.choices.indexOf('blade')));
  assert.equal(s.inventory.blade,2);assert.equal(owned(s).length,1);
  // Forced choices cannot sneak into a full inventory.
  for(const kind of ['weapon','amulet']){
    const gear=TOOLS.filter(t=>t.kind===kind);
    assert.ok(gear.length>SLOTS);
    for(const t of gear.slice(0,SLOTS))s.inventory[t.id]=1;
    assert.equal(owned(s,kind).length,6);
    s.mode='pick';s.choices=[gear[SLOTS].id];assert.ok(!pick(s,0));s.mode='play';
    assert.ok(eligible(s).filter(t=>t.kind===kind).every(t=>s.inventory[t.id]));
  }
});
test('one remaining upgrade cannot waste a reroll, completed sets grant automatic rewards',()=>{
  const s=field();
  for(const kind of ['weapon','amulet']){
    for(const t of TOOLS.filter(t=>t.kind===kind).slice(0,SLOTS))s.inventory[t.id]=t.max;
  }
  s.inventory.blade--;s.coins=5;s.xp=nextXP(1);step(s,idle,dt);
  assert.deepEqual(s.choices,['blade']);assert.ok(!reroll(s));assert.equal(s.coins,5);
  pick(s,0);s.hp=1;s.xp=nextXP(2);step(s,idle,dt);
  assert.equal(s.mode,'play');assert.equal(s.hp,2);assert.equal(s.coins,15);
});
test('evolution requires its pair and a chest, retains both slots and cannot repeat',()=>{
  for(const t of TOOLS.filter(t=>t.kind==='weapon')){
    const s=field();s.inventory[t.id]=t.max;
    assert.equal(evolves(s).length,0);
    s.inventory[t.pair]=1;
    assert.equal(evolves(s).length,1);assert.ok(!s.evolved[t.id]);
    const count=owned(s).length;
    chest(s);assert.ok(s.evolved[t.id]);assert.equal(s.inventory[t.pair],1);
    assert.equal(owned(s).length,count);assert.equal(evolves(s).length,0);
    chest(s);assert.equal(s.events.filter(e=>e.type==='evolve').length,1);
  }
});
test('ice, pouch, cord and medicine affect pickups without altering position',()=>{
  const s=field();Object.assign(s.inventory,{ice:3,heart:3,pouch:3,cord:2});
  s.hp=1;
  for(let i=0;i<4;i++){
    const it=drop(s,220,445,'hive');it.departed=true;s.elapsed+=1;collect(s);
  }
  assert.equal(s.hp,2);assert.equal(s.ice,2.5);
  assert.equal(s.xp,64);assert.equal(s.ball.x,195);
});
test('coins launch an attack while preserving fresh drops',()=>{
  const s=newState(2);s.inventory.coinshot=1;
  drop(s,391,527,'coin',3).departed=true;s.elapsed=1;collect(s);
  assert.equal(s.coins,3);assert.equal(s.defeated,1);
  assert.ok(s.items.some(it=>it.type==='hive'&&it.amount===5&&!available(s,it)));
});
test('tabi grants launch grace, and a held resting ball cannot win by idling',()=>{
  const s=newState(6);s.inventory.tabi=3;launch(s);
  assert.equal(s.saved,11);
  s.launching=false;s.cradle=1.25;s.ball={x:160,y:490,vx:0,vy:0};
  step(s,{left:true},dt);assert.equal(s.elapsed,0);
  step(s,idle,dt);assert.ok(s.elapsed>0);
});
test('moon blades require a rising flipper hit, fireworks detonate on clearing',()=>{
  const s=field();s.inventory.moon=2;s.inventory.fire=1;
  s.ball={x:164,y:518,vx:0,vy:120};
  for(let i=0;i<10;i++)step(s,{left:true},dt);
  assert.equal(s.projectiles.filter(p=>p.id==='moon').length,2);
  mow(s,s.patches[0],70);
  assert.ok(s.events.some(e=>e.type==='blast'));
});
test('real 240 Hz run, every equipment slot, boss loot and countdown remain consistent',()=>{
  const s=newState(1);let elapsed=0,opened=0;
  for(let i=0;i<240*620&&s.mode!=='win'&&s.mode!=='over';i++){
    if(s.mode==='ready'){s.charge=.45;launch(s);}
    if(s.mode==='pick'){
      assert.ok(pick(s,(s.level+1)%s.choices.length));
      for(const kind of ['weapon','amulet'])assert.ok(owned(s,kind).length<=SLOTS);
      for(const t of owned(s))assert.ok(s.inventory[t.id]<=t.max);
    }
    const b=s.ball,active=b.y>480&&b.vy>0;
    step(s,{left:active&&b.x<197,right:active&&b.x>=197},dt);
    if(s.events.some(e=>e.type==='treasure'))opened++;
    s.events.length=0;
    assert.ok(Number.isFinite(s.ball.x)&&Number.isFinite(s.ball.y));
    assert.ok(Math.hypot(s.ball.vx,s.ball.vy)<=MAX_SPEED+1e-6);
    assert.ok(s.elapsed>=elapsed&&s.elapsed<=600);elapsed=s.elapsed;
  }
  assert.equal(s.mode,'win');assert.equal(s.elapsed,600);
  assert.ok(s.bossKills>0&&opened>0&&Object.keys(s.evolved).length>0);
});
test('five-hive pack requires leaving and waiting, credits all five at once and only once',()=>{
  const s=field();s.honey=10;
  const pack=drop(s,s.ball.x,s.ball.y,'hive',5);
  collect(s);s.ball.x-=80;collect(s,false,true);
  assert.equal(s.honey,10);assert.ok(!available(s,pack));
  const before=s.score;
  s.elapsed=1;s.ball.x=pack.x;collect(s);collect(s);
  assert.equal(s.honey,15);assert.equal(s.lives,4);
  assert.equal(s.xp,50);assert.equal(s.score-before,2500);
  assert.equal(s.field.feastTotal,0);assert.equal(s.items.length,0);
  const events=s.events.filter(e=>e.type==='hive');
  assert.equal(events.length,1);assert.equal(events[0].count,5);
});
test('magnet and bell retrieve five-hive packs with pouch XP, medicine and milestone carry',()=>{
  for(const ring of [true,false]){
    const s=field();s.honey=11;s.lives=4;s.hp=1;s.herbs=3;
    Object.assign(s.inventory,{heart:3,pouch:2,bell:1});
    drop(s,65,65,'hive',5);drop(s,300,80,'hive',5);
    s.elapsed=1;collect(s,ring,!ring);
    assert.equal(s.honey,21);assert.equal(s.lives,5);
    assert.equal(s.hp,3);assert.equal(s.herbs,1);
    assert.equal(s.xp,140);assert.equal(s.score,5000);
    assert.equal(s.events.find(e=>e.type==='gather').hives,10);
    assert.equal(s.items.length,0);
  }
});
