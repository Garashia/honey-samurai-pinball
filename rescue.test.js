import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,step,pick,drop,collect,nextXP,resetBall,NET_Y,R} from './physics.js';
import {cuesFor} from './sound.js';

const dt=1/240;
function approach(x=197,y=520,vy=400){
  const s=newState(4);
  s.mode='play';s.ball={x,y,vx:0,vy};s.lives=1;
  s.inventory.charm=1;
  return s;
}
const saves=s=>s.events.filter(e=>e.type==='netSave');
function untilPick(s,input={},steps=480){
  for(let i=0;i<steps&&s.mode==='play';i++)step(s,input,dt);
  assert.equal(s.mode,'pick');assert.ok(s.ball.y<410);
}

test('a pending choice leaves the controls active, even at high approach speed',()=>{
  for(const [y,speed] of [[520,400],[557,255],[341,990]]){
    const s=approach(197,y,speed);s.xp=nextXP(1);
    step(s,{},dt);assert.ok(s.pendingPick&&s.net);
    assert.equal(s.mode,'play');assert.equal(s.level,1);
    untilPick(s,y>NET_Y-R ? {left:true,right:true} : {});
    assert.equal(saves(s).length,1);assert.equal(s.lives,1);assert.equal(s.cool.charm,0);
    assert.ok(s.ball.vy<0&&!s.net&&!s.returning&&!s.pendingPick);
    assert.equal(s.level,2);assert.equal(s.xp,0);
    assert.equal(cuesFor(saves(s))[0].name,'save');
    assert.ok(pick(s,0));assert.equal(s.mode,'play');
    assert.ok(!s.events.some(e=>['launch','drain','over'].includes(e.type)));
  }
});

test('successful left and right shots are unchanged and clear the net',()=>{
  for(const [x,input] of [[164,{left:true}],[230,{right:true}]]){
    const s=approach(x,518,120),base=approach(x,518,120);
    s.xp=nextXP(1);
    for(let i=0;i<240&&s.mode==='play';i++){
      step(s,input,dt);step(base,input,dt);assert.deepEqual(s.ball,base.ball);
    }
    assert.equal(s.mode,'pick');assert.equal(saves(s).length,0);
    assert.ok(!s.net&&s.ball.vy<0);
  }
});

test('bell loot covers the animation delay and carries all queued levels and XP',()=>{
  const s=approach();s.inventory.bell=1;s.elapsed=4;
  for(const x of [100,300])drop(s,x,155,'hive',5).departed=true;
  s.elapsed+=1;collect(s,true);
  assert.ok(s.net);assert.equal(s.xp,100);assert.equal(s.honey,10);
  for(let i=0;i<100;i++)step(s,{},dt);
  assert.equal(s.mode,'play');assert.equal(saves(s).length,1);
  assert.ok(!s.net);untilPick(s);
  assert.ok(pick(s,0));assert.equal(s.mode,'pick');
  assert.ok(pick(s,1));assert.equal(s.mode,'play');
  assert.equal(s.level,3);assert.equal(s.xp,7);
  assert.equal(s.honey,10);assert.equal(s.lives,1);
});

test('a low field pickup protects one pass only, including without a level',()=>{
  const s=approach(197,422,525);
  s.field.orb={id:'fury',x:197,y:421,born:0,expires:12};
  step(s,{},dt);assert.ok(s.net);
  for(let i=0;i<130;i++)step(s,{},dt);
  assert.ok(!s.net&&!s.returning);assert.equal(saves(s).length,1);
  assert.equal(s.lives,1);assert.equal(s.level,1);
  s.ball={x:197,y:NET_Y-R,vx:0,vy:450};
  for(let i=0;i<40&&s.mode==='play';i++)step(s,{},dt);
  assert.equal(s.mode,'ready');assert.ok(s.cool.charm>0);
  assert.equal(saves(s).length,1);
});

test('no passive save from an upper pickup, locked loot, regular drop or reset',()=>{
  const high=approach(140,110,0);
  drop(high,140,110,'coin').departed=true;high.elapsed=1;collect(high);
  assert.equal(high.coins,1);assert.ok(!high.net);
  const s=approach();drop(s,s.ball.x,s.ball.y,'hive',5);collect(s);
  assert.ok(!s.net);s.inventory.charm=0;
  for(let i=0;i<120&&s.mode==='play';i++)step(s,{},dt);
  assert.equal(s.mode,'over');
  const fresh=approach();fresh.xp=44;step(fresh,{},dt);
  assert.ok(fresh.pendingPick&&fresh.net);resetBall(fresh);
  assert.ok(!fresh.pendingPick&&!fresh.net&&!fresh.returning);
});

test('picking up a second reward on the way out waits until the whole protected pass ends',()=>{
  const s=approach(294,421,522);
  s.field.orb={id:'fury',x:294,y:421,born:0,expires:12};
  step(s,{},dt);assert.ok(s.net);assert.ok(!s.pendingPick);
  s.ball={x:322,y:433,vx:0,vy:-300};
  s.xp=42;
  const hive=drop(s,322,433,'hive');hive.departed=hive.bonus=true;
  s.elapsed=1;step(s,{},dt);
  assert.ok(s.net&&s.pendingPick);assert.equal(s.mode,'play');
  // This shot first hits the rail, and rolls across the flippers before reaching the net.
  untilPick(s,{},240*8);
  assert.ok(!s.net&&!s.pendingPick);assert.equal(s.level,2);
});
