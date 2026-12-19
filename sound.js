// A short filtered noise burst for leaves, with a separate metallic sweep.
// Voices share a master gain; an option change also silences ringing sounds.
let ac,master,noise,enabled=false,lastCut=-1,lastChime=-1,lastHit=-1,lastGrassDrop=-1;
export function toggleSound(){
  try{
    if(!ac){
      ac=new AudioContext();master=ac.createGain();master.connect(ac.destination);
      noise=ac.createBuffer(1,Math.round(ac.sampleRate*.21),ac.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{});
    enabled=!enabled;master.gain.value=enabled ? .32 : 0;
    if(enabled)tone(660,.08);
  }catch{enabled=false;}
  return enabled;
}
function envelope(source,length,gain,offset) {
  const start=ac.currentTime+offset,volume=ac.createGain();
  volume.gain.setValueAtTime(.001,start);
  volume.gain.exponentialRampToValueAtTime(gain,start+.004);
  volume.gain.exponentialRampToValueAtTime(.001,start+length);
  source.connect(volume).connect(master);
  return start;
}
function tone(hz,d=.08,to=hz,offset=0,shape='square'){
  const src=ac.createOscillator(),start=envelope(src,d,.15,offset);
  src.type=shape;src.frequency.setValueAtTime(hz,start);
  src.frequency.exponentialRampToValueAtTime(to,start+d);
  src.start(start);src.stop(start+d);
}
function leaves(duration= .14){
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter();
  src.buffer=noise;src.connect(filter);
  filter.type='bandpass';filter.Q.value=.72;
  const start=envelope(filter,duration,.8,0);
  filter.frequency.setValueAtTime(5500,start);
  filter.frequency.exponentialRampToValueAtTime(580,start+duration);
  src.start(start);src.stop(start+duration);
}
export function playSound(e){
  if(!enabled)return;
  switch(e.type){
    case 'shower':
      [659,784,988,1318,1568].forEach((f,i)=>tone(f,.16,f*1.05,i*.055,'triangle'));break;
    case 'flashStrike':
      leaves(.19);tone(2300,.21,120,0,'sawtooth');tone(160,.23,42,.12,'triangle');
      for(let i=0;i<Math.min(e.count,8);i++)tone(640+120*i,.12,1400,.023*i,'triangle');
      break;
    case 'gather':
      for(let i=0;i<Math.min(10,2+e.loot.length);i++)tone(300+i*118,.14,520+i*129,i*.035,'triangle');
      break;
    case 'power':
      if(e.id==='fury'){tone(120,.4,600,0,'sawtooth');leaves(.2);}
      break;
    case 'grass':
      if(ac.currentTime-lastCut<.045)break;
      lastCut=ac.currentTime;leaves(.11);
      tone(520+Math.min(750,e.chain*25),.055,300,0,'triangle');
      break;
    case 'slash':tone(1380,.076,160,0,'sawtooth');break;
    case 'bump':tone(227,.13,72,0,'triangle');break;
    case 'flipper':tone(140,.04,80);break;
    case 'launch':tone(140,.2,850,0,'triangle');break;
    case 'hive':
      if(e.bonus){
        if(ac.currentTime-lastChime>.055)tone(1050,.095,1630,0,'triangle');
        lastChime=ac.currentTime;break;
      }
      tone(784,.11);tone(1175,.12,1175,.065);break;
    case 'coin':tone(1320,.075);tone(1760,.09,1760,.065);break;
    case 'reveal':
      if(ac.currentTime-lastGrassDrop<.05)break;
      lastGrassDrop=ac.currentTime;tone(440,.08,900,0,'triangle');break;
    case 'level':case 'win':
      [523,659,784,1046].forEach((hz,i)=>tone(hz,.21,hz,i*.07));break;
    case 'evolve':case 'treasure':case 'pickup':tone(660,.08);tone(880,.12,880,.07);break;
    case 'blast':case 'defeat':case 'bossHit':
      if(ac.currentTime-lastHit<.055)break;
      lastHit=ac.currentTime;leaves();tone(396,.14,120);break;
    case 'lightning':leaves(.2);tone(820,.15,140);break;
    case 'boss':tone(165,.28);tone(82,.44,82,.24);break;
    case 'drain':case 'sting':case 'over':tone(210,.25,65);break;
  }
}
