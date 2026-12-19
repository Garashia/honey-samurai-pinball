import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,step,drop,pick,launch,available,reach,leftOf,POWERS,TOOLS,isOpen,collect} from './physics.js';

const dt=1/240;
function setup(id,seed=15){
  const s=newState(seed);
  s.mode='play';s.ball={x:195,y:382,vx:0,vy:0};
  s.field.orb={id,x:195,y:382,born:0,expires:18};return s;
}
test('field pickups are separate from all equipment, fire exactly once and are consumed',()=>{
  for(const id of Object.keys(POWERS)){
    const s=setup(id),gear={...s.inventory};
    assert.ok(!TOOLS.some(t=>t.id===id));
    step(s,{},dt);step(s,{},dt);
    assert.equal(s.field.picked,1);
    assert.equal(s.field.orb,null);
    assert.equal(s.events.filter(e=>e.type==='power').length,1);
    assert.deepEqual(s.inventory,gear);
    assert.equal(!!leftOf(s,'feast'),id==='feast');
    assert.equal(!!leftOf(s,'fury'),id==='fury');
  }
});
test('feast fills open positions, replenishes, then removes only bonus hives',()=>{
  const s=setup('feast');const normal=drop(s,80,65,'hive');
  step(s,{},dt);
  const extra=()=>s.items.filter(it=>it.bonus);
  assert.ok(extra().length>=35&&extra().length<=48);
  for(const it of extra()){
    assert.ok(isOpen(it,11,s.bumpers));assert.ok(!available(s,it));
  }
  const before=s.score;
  s.elapsed=1;s.ball.x=extra()[0].x;s.ball.y=extra()[0].y;collect(s);
  assert.equal(s.honey,1);assert.equal(s.field.feastTotal,1);
  assert.equal(s.score-before,1000);assert.equal(s.xp,2);
  s.ball.x=195;s.ball.y=382;
  s.elapsed=2.1;step(s,{},dt);
  assert.equal(s.field.orb.id,'magnet');
  s.items=s.items.filter(it=>!it.bonus);
  s.elapsed=6.1;step(s,{},dt);assert.ok(extra().length>30);
  s.elapsed=12.1;step(s,{},dt);
  assert.equal(extra().length,0);assert.ok(s.items.includes(normal));
  assert.equal(s.field.bestFeast,1);assert.equal(leftOf(s,'feast'),0);
});
test('magnet takes unlocked hives, coins and evolution chest, preserves fresh drops and bell',()=>{
  const s=setup('magnet');s.inventory.bell=1;s.inventory.blade=4;s.inventory.stone=1;
  for(const [i,kind] of ['hive','coin','chest'].entries()){
    drop(s,50+i*50,50,kind,kind==='coin'?7:1).departed=true;
  }
  s.elapsed=2;
  const fresh=drop(s,255,100,'hive');step(s,{},dt);
  assert.equal(s.honey,1);assert.equal(s.coins,7);assert.ok(s.evolved.blade);
  assert.equal(s.items.length,1);assert.ok(s.items.includes(fresh));
  assert.equal(s.cool.bell,0);
  assert.equal(s.events.find(e=>e.type==='gather').loot.length,3);
  s.elapsed=3;step(s,{},dt);
  assert.equal(s.honey,1);assert.ok(available(s,fresh));
});
test('empty magnet gives coins once, ordinary bell cannot consume a field pickup',()=>{
  const s=setup('magnet');s.inventory.bell=1;collect(s,true);
  assert.equal(s.field.picked,0);
  step(s,{},dt);step(s,{},dt);assert.equal(s.coins,10);
});
test('flash strikes all live bees and a flashing boss, leaving the ball trajectory untouched',()=>{
  const s=setup('flash'),control=setup('magnet');
  s.boss={x:195,y:120,phase:0,hp:8,max:8,latch:true,flash:.3};
  for(const e of s.enemies){e.hp=3;e.flash=.2;}
  step(s,{},dt);step(control,{},dt);
  const slash=s.events.find(e=>e.type==='flashStrike');
  assert.ok(slash.count>=3);assert.equal(slash.points.length,slash.count+1);
  const packs=s.items.filter(it=>it.type==='hive'&&it.amount===5);
  assert.equal(packs.length,slash.count);
  assert.ok(packs.every(p=>!available(s,p)&&isOpen(p,13,s.bumpers)));
  assert.equal(s.defeated+1,slash.count);assert.equal(s.enemies.length,0);
  assert.equal(s.boss,null);assert.equal(s.bossKills,1);assert.notEqual(s.mode,'win');
  assert.equal(s.items.filter(it=>it.type==='chest').length,1);
  assert.deepEqual(s.ball,control.ball);
});
test('fury grants temporary reach, suspends during loading and picks, expires and never carries to next game',()=>{
  const s=setup('fury');step(s,{},dt);
  assert.equal(reach(s),64);const left=leftOf(s,'fury');
  for(const mode of ['pick','ready']){
    s.mode=mode;for(let i=0;i<300;i++)step(s,{},dt);
    assert.equal(leftOf(s,'fury'),left);
  }
  s.mode='play';s.elapsed+=8;step(s,{},dt);assert.equal(reach(s),27);
  assert.equal(reach(newState(15)),27);
});
test('all tested launch powers enter the bonus, no aim correction or extra input',()=>{
  for(const power of [0,.25,.5,.75,1]){
    const s=newState(3);s.charge=power;launch(s);
    for(let i=0;i<240*2&&!s.field.picked;i++){
      if(s.mode==='pick')pick(s,0);
      step(s,{},dt);
    }
    assert.ok(leftOf(s,'feast')>0);
  }
});
