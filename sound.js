import {RATE,synthesize} from './sfx.js?v=8';

const hiveSound=(count,bonus)=>bonus?'golden':count>1?'pack':'hive';
// Physics can report dozens of contacts in one frame. Only actual contact or
// collection makes a sound. The slash animation and newly revealed loot are silent.
export function cuesFor(events){
  const cues=new Map();
  function add(name,delay=0,gain=1){
    if(!cues.has(name))cues.set(name,{name,delay,gain});
  }
  const types=new Set(events.map(e=>e.type));
  const flash=types.has('flashStrike'),bossDown=types.has('bossDown');
  const gather=events.find(e=>e.type==='gather');
  const arrival=gather?.loot.length ? .39 :0;
  const prize=types.has('treasure')?arrival+.135:0;
  for(const e of events){
    switch(e.type){
      case 'grass':
        if(!flash)add('grass',0,types.has('blast')||types.has('defeat')||bossDown ? .43 :.83);
        break;
      case 'hit':case 'defeat':
        if(!flash&&!bossDown&&!types.has('bossHit'))add(types.has('defeat')?'defeat':'hit');
        break;
      case 'bossHit':if(!bossDown&&!flash)add('bossHit');break;
      case 'bossDown':add('bossDown',flash ? .19 :0,flash ? .72 :1);break;
      case 'blast':case 'wind':case 'gold':case 'lightning':
        if(!flash)add(e.type,0,.74);
        break;
      case 'used':
        if(['ice','moon','shell'].includes(e.id))add(e.id,.035);
        if(e.id==='charm')add('save');
        break;
      case 'hive':add(hiveSound(e.count,e.bonus));break;
      case 'coin':add('coin');break;
      case 'treasure':add('treasure',arrival);break;
      case 'power':if(e.id==='fury'||e.id==='feast')add(e.id);break;
      case 'shower':if(e.count&&!types.has('power'))add('shower');break;
      case 'gather':{
        add(e.magnet?'magnet':'bell');
        // Follow the arc of the loot with one sound per material on arrival.
        const prizes=new Set();
        for(const it of e.loot){
          if(it.kind==='hive')prizes.add(hiveSound(it.amount,it.bonus));
          if(it.kind==='coin')prizes.add('coin');
        }
        if(!e.loot.length&&e.magnet)prizes.add('coin');
        let delay=arrival||.25;
        for(const name of prizes){add(name,delay,.79);delay+=.056;}
        break;
      }
      case 'pickup':
        add(e.id,prize,.9);
        if(e.level>1&&!types.has('evolve'))add('upgrade',prize+.12,.78);
        break;
      case 'evolve':add('evolve',prize);break;
      case 'jackpot':case 'surplus':add('coin',prize);break;
      case 'level':add('level',types.has('pickup') ? .3 : types.has('hive') ? .2 : 0);break;
      case 'life':add('life',gather ? .17 :.14,.78);break;
      case 'drain':case 'sting':if(!types.has('over'))add(e.type);break;
      case 'netSave':add('save');break;
      case 'flashStrike':case 'launch':case 'bump':case 'flipper':case 'boss':
      case 'save':case 'win':case 'over':add(e.type);break;
    }
  }
  return [...cues.values()];
}

// Real-time spacing, independent of refresh rate and number of physics steps.
const spacing={grass:.112,wind:.18,hit:.083,defeat:.09,coin:.071,hive:.075,
  pack:.16,golden:.064,flipper:.035,bump:.068,life:.3};
const steps=[1,1.12246,1.18921,1.33484,1.49831];
export function createMixer(context){
  const master=context.createGain();
  const buffers=new Map(),last=new Map(),active=new Set();
  let grass=0,gold=0;
  master.gain.value=.56;
  master.connect(context.destination);
  function bufferFor(name){
    if(!buffers.has(name)){
      const data=synthesize(name);
      const buffer=context.createBuffer(1,data.length,RATE);
      buffer.getChannelData(0).set(data);buffers.set(name,buffer);
    }
    return buffers.get(name);
  }
  function play(cues){
    const now=context.currentTime;
    for(const {name,delay=0,gain=1} of cues){
      const gap=now-(last.get(name)??-Infinity);
      if(!delay&&gap<(spacing[name]??.055))continue;
      last.set(name,now);
      const source=context.createBufferSource(),volume=context.createGain();
      source.buffer=bufferFor(name);
      volume.gain.value=gain;
      if(name==='grass'){
        source.playbackRate.value=[1,.93,1.07,.97][grass++%4];
        if(gap<.21)volume.gain.value*=.72;
      }
      if(name==='golden'){
        if(gap>.45)gold=0;
        source.playbackRate.value=steps[gold++%steps.length];
      }
      source.connect(volume).connect(master);
      active.add(source);source.onended=()=>active.delete(source);
      source.start(now+delay);
    }
  }
  function mute(off){
    const now=context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value,now);
    master.gain.linearRampToValueAtTime(off?0:.56,now+.012);
    if(off){
      for(const src of active)src.stop(now+.012);
      active.clear();last.clear();
    }
  }
  return {play,mute};
}

let context,mixer,enabled=false;
export function toggleSound(){
  try{
    if(!context){
      context=new AudioContext();
      mixer=createMixer(context);
    }
    enabled=!enabled;
    mixer.mute(!enabled);
    if(enabled){
      if(context.state!=='running')context.resume().catch(()=>{});
      mixer.play([{name:'on'}]);
    }
  }catch{enabled=false;}
  return enabled;
}
export function playSounds(events){
  if(enabled&&events.length)mixer.play(cuesFor(events));
}
