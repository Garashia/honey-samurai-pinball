import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,launch,step,segment,circle,generateMap,drop,collect,available,
  mow,isOpen,pick,reroll,toolById,nextXP,GOAL,H,LEFT,RIGHT,MAX_SPEED,BUMPER_LIMIT} from './physics.js';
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
  assert.equal(s.coins,3);assert.equal(s.inventory.bell,1);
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
test('elapsed time alone cannot give a level, open a shop or win',()=>{
  const s=field();s.elapsed=1e4;step(s,idle,dt);
  assert.equal(s.mode,'play');assert.equal(s.level,1);assert.equal(s.xp,0);
});
test('level freezes play, rerolls once, carries XP and grants consumables',()=>{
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
  assert.equal(s.inventory[id],toolById(id).uses);assert.equal(s.mode,'play');
  assert.deepEqual(s.ball,ball);
});
test('large rewards carry over multiple thresholds without losing picks',()=>{
  const s=field();s.xp=nextXP(1)+nextXP(2)+1;
  step(s,idle,dt);pick(s,0);assert.equal(s.mode,'pick');
  pick(s,1);assert.equal(s.mode,'play');assert.equal(s.level,3);assert.equal(s.xp,1);
});
test('cutting a bee strikes grass beyond the sword, awards XP and drops coins',()=>{
  const s=newState(7),e=s.enemies[0];s.mode='play';
  s.ball={x:e.x-22,y:e.y,vx:0,vy:0};
  step(s,idle,dt);
  assert.equal(s.defeated,1);assert.ok(s.xp>=3);
  assert.ok(s.items.some(it=>it.type==='coin'&&it.amount===2));
  assert.ok(s.patches[e.home].tufts.some(t=>t.cut&&Math.hypot(t.x-s.ball.x,t.y-s.ball.y)>28));
});
test('fan finishes a patch once, star travels along the approach',()=>{
  const s=field(),p=s.patches[0];s.inventory.fan=2;s.inventory.star=2;
  s.ball={x:p.x,y:p.y,vx:200,vy:0};step(s,idle,dt);
  assert.equal(s.projectiles.length,1);assert.ok(s.projectiles[0].vx>650);
  assert.equal(s.inventory.star,1);
  for(const t of p.tufts)mow(s,t,1);
  assert.equal(s.inventory.fan,1);assert.equal(p.cut,p.tufts.length);
});
test('lightning consumes a charge only on a drum hit with a target',()=>{
  const s=newState(1),o=s.bumpers[0];s.mode='play';s.inventory.bolt=3;
  s.ball={x:o.x+o.r+8,y:o.y,vx:-70,vy:0};step(s,idle,dt);
  assert.equal(s.defeated,1);assert.equal(s.inventory.bolt,2);
  step(s,idle,dt);assert.equal(s.inventory.bolt,2);
});
test('shell counters a sting and charm is saved for an unprotected drain',()=>{
  const s=newState(4),e=s.enemies[0];s.mode='play';s.inventory.shell=1;
  s.attackCooldown=.2;s.ball={x:e.x,y:e.y,vx:0,vy:0};step(s,idle,dt);
  assert.equal(s.defeated,1);assert.equal(s.hp,3);assert.equal(s.inventory.shell,0);
  s.inventory.charm=1;s.saved=2;s.ball.y=H+20;step(s,idle,dt);
  assert.equal(s.inventory.charm,1);s.mode='play';s.ball.y=H+20;step(s,idle,dt);
  assert.equal(s.inventory.charm,0);assert.equal(s.lives,3);
});
test('the 12th hive summons the boss, one pass cannot deal three hits',()=>{
  const s=field();s.patches=[];s.honey=GOAL-1;
  const it=drop(s,195,445,'hive');it.departed=true;s.elapsed=1;
  collect(s);assert.equal(s.boss.hp,3);assert.equal(s.mode,'play');
  for(let i=0;i<3;i++){
    s.ball={x:s.boss.x,y:s.boss.y,vx:0,vy:0};step(s,idle,dt);
    assert.equal(s.boss.hp,2-i);
    if(i===2)break;
    s.attackCooldown=s.boss.flash=0;step(s,idle,dt);
    assert.equal(s.boss.hp,2-i);
    s.ball.y=445;step(s,idle,dt);
  }
  assert.equal(s.mode,'win');
});
test('playable routes from launch to the boss, using normal controls and item choices',()=>{
  let wins=0;
  for(let seed=0;seed<6;seed++){
    const s=newState(seed);
    for(let i=0;i<240*100&&s.mode!=='win'&&s.mode!=='over';i++){
      if(s.mode==='ready'){s.charge=.5;launch(s);}
      if(s.mode==='pick')pick(s,0);
      const b=s.ball,active=b.y>480&&b.vy>0;
      step(s,{left:active&&b.x<197,right:active&&b.x>=197},dt);
      s.events.length=0;
      assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y));
      assert.ok(Math.hypot(b.vx,b.vy)<=MAX_SPEED+1e-6);
    }
    if(s.mode==='win')wins++;
  }
  assert.ok(wins>=1);
});
