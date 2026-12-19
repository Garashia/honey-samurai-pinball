import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,launch,step,drop,collect,mow,TOOLS} from './physics.js';
import {cuesFor,createMixer} from './sound.js';
import {synthesize,RATE} from './sfx.js';

const names=events=>cuesFor(events).map(c=>c.name);
const dt=1/240;

test('a whole meadow is one rustle, with no slash or loot sound on reveal',()=>{
  const s=newState(5);
  mow(s,s.patches[3],75);
  assert.ok(s.events.some(e=>e.type==='clear'));
  assert.ok(s.events.some(e=>e.type==='reveal'));
  assert.deepEqual(names([...s.events,{type:'slash'},...s.events]),['grass']);
  assert.deepEqual(names([{type:'reveal',kind:'hive',amount:5}]),[]);
  const a=synthesize('grass');
  assert.ok(a.length/RATE>.2);
  const rms=(from,to)=>{
    const part=a.slice(from*RATE,to*RATE);
    return Math.sqrt(part.reduce((s,y)=>s+y*y,0)/part.length);
  };
  assert.ok(rms(0,.004)<rms(.02,.06)*.1);
  assert.ok(rms(.09,.13)>.025);
});

test('bee hit, final cut and boss strikes are different, lightning replaces the whole swarm',()=>{
  for(const type of ['hit','defeat','bossHit','bossDown']){
    assert.deepEqual(names([{type:'slash'},{type}]),[type]);
  }
  const s=newState(5);s.mode='play';
  s.ball={x:195,y:382,vx:0,vy:0};
  s.field.orb={id:'flash',x:195,y:382,expires:5};
  step(s,{},dt);
  assert.ok(s.defeated>=3);
  assert.deepEqual(names(s.events),['flashStrike']);
  assert.deepEqual(names([{type:'bossHit'},{type:'bossDown'}]),['bossDown']);
});

test('ordinary, golden, five-hive, coin and chest pickups each have a distinct cue',()=>{
  for(const [type,amount,bonus,key] of [
    ['hive',1,false,'hive'],['hive',1,true,'golden'],['hive',5,false,'pack'],
    ['coin',3,false,'coin'],['chest',1,false,'treasure']
  ]){
    const s=newState(5);
    const it=drop(s,s.ball.x,s.ball.y,type,amount);
    it.departed=true;it.bonus=bonus;
    collect(s);assert.deepEqual(names(s.events),[]);
    s.elapsed=1;collect(s);
    const cues=cuesFor(s.events);
    assert.equal(cues[0].name,key);
    if(type==='chest'){
      assert.equal(cues[1].name,'blade');
      assert.equal(cues[2].name,'upgrade');
      assert.ok(cues[1].delay>cues[0].delay);
    }
  }
});

test('bulk collection follows the pull with one cue per material, including golden hives',()=>{
  for(const magnet of [true,false]){
    const s=newState(7);s.inventory.bell=1;
    for(let i=0;i<48;i++){
      const it=drop(s,80,100,'hive');
      it.bonus=true;it.departed=true;
    }
    for(const [k,n] of [['coin',3],['hive',5],['hive',1]])drop(s,70,200,k,n).departed=true;
    s.elapsed=1;collect(s,!magnet,magnet);
    const cues=cuesFor(s.events).filter(c=>c.name!=='life');
    assert.deepEqual(cues.map(c=>c.name),[magnet?'magnet':'bell','golden','coin','pack','hive']);
    assert.ok(cues.slice(1).every(c=>c.delay>=.35&&c.delay<.6));
  }
  assert.deepEqual(names([{type:'gather',loot:[],magnet:true}]),['magnet','coin']);
});

test('initial feast, refill, frenzy and equipment selections have separate cues',()=>{
  const s=newState(3);launch(s);
  for(let i=0;i<480&&!s.field.picked;i++){s.events.length=0;step(s,{},dt);}
  assert.ok(names(s.events).includes('feast'));
  assert.ok(!names(s.events).includes('shower'));
  assert.deepEqual(names([{type:'shower',count:30}]),['shower']);
  assert.deepEqual(names([{type:'power',id:'fury'}]),['fury']);
  for(const {id} of TOOLS){
    assert.deepEqual(names([{type:'pickup',id,level:1}]),[id]);
    assert.deepEqual(names([{type:'pickup',id,level:2}]),[id,'upgrade']);
  }
});

test('all clips have finite samples, headroom, silent edges and different waveforms',()=>{
  const keys='grass wind hit defeat bossHit bossDown hive pack golden coin treasure magnet bell feast shower fury flashStrike blast lightning gold ice moon shell flipper bump launch boss sting drain over save life level win upgrade evolve on'.split(' ');
  keys.push(...TOOLS.map(t=>t.id).filter(id=>!keys.includes(id)));
  const seen=new Set();
  for(const key of keys){
    const a=synthesize(key);
    assert.ok(a.every(v=>Number.isFinite(v)&&Math.abs(v)<1),key);
    assert.ok(a.some(v=>Math.abs(v)>.05),key);
    assert.ok(a[0]===0&&a.at(-1)===0,key);
    const signature=Buffer.from(a.buffer).toString('base64');
    assert.ok(!seen.has(signature),key);seen.add(signature);
  }
});

test('240 Hz cuts share a buffer and fade on mute, including pending rewards',()=>{
  const sources=[],fades=[];
  const context={
    currentTime:0,
    createGain:()=>({connect(){},gain:{
      cancelScheduledValues(){},setValueAtTime(){},
      linearRampToValueAtTime(value,time){fades.push([value,time]);}
    }}),
    createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
    createBufferSource:()=>({
      playbackRate:{},connect:node=>node,
      start(at){this.startAt=at;sources.push(this);},stop(at){this.stopAt=at;}
    })
  };
  const mixer=createMixer(context);
  for(let i=0;i<240;i++){
    context.currentTime=i*dt;
    mixer.play(cuesFor([{type:'grass'},{type:'slash'}]));
  }
  assert.ok(sources.length>=7&&sources.length<=9);
  assert.ok(sources.every(s=>s.buffer===sources[0].buffer));
  context.currentTime=1;
  mixer.play(cuesFor([{type:'gather',loot:[{kind:'hive',amount:5}],magnet:true}]));
  mixer.mute(true);
  assert.ok(sources.at(-1).startAt>sources.at(-1).stopAt);
  assert.ok(sources.every(src=>src.stopAt===1.012));
  assert.deepEqual(fades,[[0,1.012]]);
});
