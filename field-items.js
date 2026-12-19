// Touch-only field pickups. They never enter the equipment pool or occupy a slot.
import {dist,isOpen,rng} from './field.js?v=6';

export const PICKUP_DELAY=.85;
export const POWERS={
  feast:{name:'蜜祭り',seconds:12,color:'#ffcd48',hint:'黄金の巣が盤面を埋める。途中で巣を補充！'},
  magnet:{name:'大磁石',seconds:0,color:'#ff84c6',hint:'光った巣・宝箱・小判を一気に回収。'},
  flash:{name:'雷光一閃',seconds:0,color:'#61efff',hint:'光の刃が大蜂も含めてすべての蜂を一掃。'},
  fury:{name:'鬼神の面',seconds:8,color:'#ff7954',hint:'巨大な斬撃を連発し、蜂の針を無効化。'}
};
const cycle=['flash','fury','magnet','feast'];
const places=[[193,381],[142,276],[246,279],[151,194],[240,197],[90,242],
  [294,218],[205,79],[135,418],[264,411],[78,56],[309,60]];
export const leftOf=(s,id)=>Math.max(0,s.field.until[id]-s.elapsed);
export function fieldState(seed){
  return {
    orb:{id:'feast',x:85,y:67,born:0,expires:22},
    random:rng(seed^0x12984ac3),nextAt:Infinity,turn:0,
    until:{feast:0,fury:0},refillAt:Infinity,magnetAt:Infinity,
    feastTotal:0,bestFeast:0,picked:0,showUntil:0,swarmAt:Infinity
  };
}
function appear(s,id){
  const f=s.field,random=f.random;
  const start=Math.floor(random()*places.length);
  const spots=places.map((_,i)=>{
    const [x,y]=places[(start+i)%places.length];return {x,y};
  }).filter(p=>isOpen(p,14,s.bumpers)&&dist(p,s.ball)>70);
  const pos=spots.find(p=>s.items.every(it=>dist(it,p)>32))??spots[0]??{x:195,y:392};
  f.orb={id,...pos,born:s.elapsed,expires:s.elapsed+18};
  f.nextAt=Infinity;
  if(id==='flash')f.swarmAt=s.elapsed;
  s.events.push({type:'orb',id,...pos});
}
function shower(s){
  // Staggered rows of honeycomb. Leave a clear silhouette around regular treasure.
  const spots=[];
  for(let row=0;row<10;row++)for(let col=0;col<8;col++){
    const p={x:40+col*42+(row%2)*21,y:49+40*row};
    if(isOpen(p,11,s.bumpers)&&dist(s.ball,p)>42&&
       (!s.field.orb||dist(p,s.field.orb)>29)&&s.items.every(it=>dist(p,it)>25))spots.push(p);
  }
  let count=s.items.filter(it=>it.bonus).length,added=0;
  while(spots.length&&count<48){
    const i=Math.floor(s.field.random()*spots.length),p=spots.splice(i,1)[0];
    s.items.push({...p,type:'hive',amount:1,patch:null,bonus:true,
      born:s.elapsed,readyAt:s.elapsed+PICKUP_DELAY,departed:true});
    count++;added++;
  }
  s.events.push({type:'shower',count:added});
}
function take(s){
  const f=s.field,{id,x,y}=f.orb;
  f.orb=null;f.picked++;f.swarmAt=Infinity;
  const duration=POWERS[id].seconds;
  f.nextAt=s.elapsed+duration+7;
  if(duration)f.until[id]=s.elapsed+duration;
  s.events.push({type:'power',id,x,y});
  if(id==='feast'){
    f.feastTotal=0;f.refillAt=s.elapsed+6;f.magnetAt=s.elapsed+2;
    shower(s);
  }
  return id;
}
// Called only on active simulation time, including while the plunger is moving.
// An omitted contact never queues a power for later use.
export function updateField(s){
  const f=s.field,t=s.elapsed;
  if(f.until.feast&&t>=f.until.feast){
    s.items=s.items.filter(it=>!it.bonus);
    f.until.feast=0;f.refillAt=f.magnetAt=Infinity;
    f.bestFeast=Math.max(f.bestFeast,f.feastTotal);
    s.events.push({type:'feastEnd',total:f.feastTotal});
  }
  if(f.until.fury&&t>=f.until.fury)f.until.fury=0;
  if(t>=f.refillAt){f.refillAt=Infinity;shower(s);}
  if(t>=f.magnetAt){f.magnetAt=Infinity;appear(s,'magnet');}
  if(f.orb&&t>=f.orb.expires){
    f.orb=null;f.swarmAt=Infinity;f.nextAt=t+1;
  }
  if(!f.orb&&t>=f.nextAt)appear(s,cycle[f.turn++%cycle.length]);
  if(f.orb&&!s.launching&&dist(s.ball,f.orb)<=25)return take(s);
  return null;
}
// A single bright stroke follows the nearest unvisited bee. Only the effect
// travels this path. The ball continues at its original position and speed.
export function slashPath(origin,enemies){
  const pool=enemies.slice(),points=[{x:origin.x,y:origin.y}];
  while(pool.length){
    const from=points.at(-1);
    let index=0;
    for(let i=1;i<pool.length;i++)if(dist(pool[i],from)<dist(pool[index],from))index=i;
    const {x,y}=pool.splice(index,1)[0];points.push({x,y});
  }
  return points;
}
