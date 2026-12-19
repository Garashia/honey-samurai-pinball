// Original mono effects. Render each sound once, then reuse a single buffer per cue.
export const RATE=24000;
const tau=Math.PI*2;
export function synthesize(name){
  const out=new Float32Array(RATE);
  let end=0,seed=173;
  // All layers ease in and reach zero at both ends, even for very short impacts.
  function layer(at,duration,attack,decay,volume,sample){
    const start=Math.round(at*RATE),n=Math.round(duration*RATE);
    end=Math.max(end,start+n);
    const a=attack/duration;
    for(let i=0;i<n;i++){
      const t=i/(n-1);
      const env=t<a?Math.sin(Math.PI*.5*t/a)**2:((1-t)/(1-a))**decay;
      out[start+i]+=volume*env*sample(t,i/RATE);
    }
  }
  function tone(at,d,hz,v,to=hz,attack=.004,decay=3){
    let phase=0;
    const ratio=(to/hz)**(1/(d*RATE));
    layer(at,d,attack,decay,v,()=>{
      phase+=tau*hz/RATE;hz*=ratio;
      return Math.sin(phase);
    });
  }
  // Sweep a band-pass filter through noise. A broad band gives wind, narrow
  // bands give the fine hiss of individual leaves moving behind the blade.
  function air(at,d,from,to,v,attack=.012,q=.9,flutter=0){
    let low=0,band=0,cutoff=Math.PI*from/RATE;
    const k=1/q,ratio=(to/from)**(1/(d*RATE));
    layer(at,d,attack,1.85,v,(_,time)=>{
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      const g=Math.tan(cutoff);
      cutoff*=ratio;
      const mid=(band+g*(noise-low))/(1+g*(g+k));
      low+=2*g*mid;band=2*mid-band;
      const ripple=flutter?1+.22*Math.sin(tau*flutter*time)+.15*Math.sin(tau*flutter*1.73*time):1;
      return k*mid*ripple;
    });
  }
  function wood(at,hz,v){
    tone(at,.18,hz,v,hz*.994,.005,3.8);
    tone(at,.084,hz*2.94,v*.3);
    air(at,.045,1600,600,v*.24,.003);
  }
  function ring(at,hz,v,d=.32){
    tone(at,d,hz,v,hz,.004,2.6);
    tone(at,d*.66,hz*2.56,v*.36);
    tone(at,d*.38,hz*4.13,v*.15);
  }
  function run(notes,spacing,v,at=0,play=wood){
    notes.forEach((f,i)=>play(at+i*spacing,f,v));
  }
  function drum(at,hz,v){
    air(at,.085,1650,280,v*.95,.003);
    tone(at,.055,hz*2.3,v*.52,hz,.002);
    tone(at,.28,hz,v,hz*.74,.004,4);
    tone(at,.18,hz*1.58,v*.35,hz*1.41);
  }
  function blade(heavy){
    air(0,.12,4600,510,.45,.014);
    air(.017,.1,7100,1800,.28,.004);
    ring(.02,heavy?712:1380,.107,.24);
    drum(.023,heavy?125:255,heavy ? .3 :.17);
  }
  switch(name){
    case 'grass':
      // A single fan of cut leaves with a softer, delayed rustling tail. No pitched notes.
      air(0,.20,740,2550,.46,.034,.84,24);
      air(.018,.17,5900,1850,.38,.018,1.2,51);
      air(.044,.235,2750,630,.36,.021,.85,32);
      air(.078,.19,6300,3100,.17,.036,1.7,68);break;
    case 'wind':
      air(0,.32,380,2440,.42,.105,1.2,11);
      air(.08,.38,1800,340,.38,.11);break;
    case 'hit':blade(false);break;
    case 'defeat':
      blade(false);
      // A quickly falling wing buzz, cut short at the end of the stroke.
      for(const h of [1,2,3,4])tone(.048,.21,306*h,.115/h,90*h,.014,1.7);
      air(.063,.19,1300,380,.32);break;
    case 'bossHit':blade(true);break;
    case 'bossDown':
      blade(true);air(.06,.52,1200,110,.65,.035);
      drum(.14,112,.29);drum(.235,89,.29);
      run([392,523,784],.067,.105,.24,ring);break;
    case 'hive':run([523,784],.078,.24);break;
    case 'pack':
      run([523,659,784,1047,1319],.047,.193);
      ring(.19,1319,.089);break;
    case 'golden':
      ring(0,1319,.116,.21);ring(.04,1568,.091,.2);break;
    case 'coin':
      // Two dissimilar metal contacts, with a short after-ring.
      air(0,.043,6800,2700,.29,.002);
      ring(0,1845,.127,.15);ring(.042,2120,.125,.235);
      tone(.044,.16,3166,.047);break;
    case 'treasure':
      wood(0,304,.22);air(.004,.09,3200,850,.31,.004);ring(.018,1420,.082,.17);
      wood(.076,172,.25);air(.073,.14,700,1800,.29,.012);break;
    case 'magnet':
      air(0,.46,280,4600,.46,.28,1.3);
      tone(0,.44,138,.148,1220,.29,1.6);
      tone(.05,.39,245,.096,1510,.25,1.6);break;
    case 'bell':
      ring(0,1120,.16,.52);ring(.092,1127,.135,.42);break;
    case 'feast':
      drum(0,166,.21);drum(.114,218,.17);
      run([659,784,988,1319,1568],.056,.132,.034,ring);break;
    case 'shower':run([1568,1319,1047],.06,.089,0,ring);break;
    case 'fury':
      drum(0,160,.26);drum(.09,142,.23);drum(.205,112,.3);
      air(0,.55,300,2200,.47,.18,.82,17);
      tone(.035,.42,85,.14,360,.12);break;
    case 'flashStrike':
      air(0,.29,7200,520,.51,.012,1.4,46);
      for(let i=0;i<5;i++){
        const t=i*.042;
        air(t,.069,6800,1300,.29,.004);
        tone(t,.093,1940+115*i,.075,540,.004,1.8);
      }
      drum(.2,119,.26);ring(.215,1568,.104,.4);break;
    case 'blast':drum(0,146,.32);air(.008,.34,2150,160,.69,.009,.78,35);break;
    case 'lightning':
      air(0,.2,6420,560,.55,.003,.7,67);
      tone(0,.157,1450,.13,102);drum(.07,132,.19);break;
    case 'gold':tone(0,.14,2300,.08,630);air(0,.13,3380,790,.33);break;
    case 'ice':run([1976,1568,2349],.047,.072,0,ring);break;
    case 'moon':air(0,.215,520,3100,.39,.068);ring(.05,1175,.07);break;
    case 'shell':ring(0,710,.18);air(0,.1,3700,530,.35,.005);break;
    case 'flipper':wood(0,192,.202);air(.005,.057,2100,415,.28,.004);break;
    case 'bump':drum(0,182,.27);break;
    case 'launch':
      air(.012,.22,400,2600,.4,.056);
      tone(0,.27,143,.164,790,.009,1.9);tone(0,.2,282,.08,1080);break;
    case 'boss':drum(0,143,.28);drum(.19,111,.29);tone(.05,.58,194,.137,76,.1);break;
    case 'sting':
      for(const h of [1,2,3])tone(0,.155,590*h,.144/h,172*h);
      air(.01,.115,4100,1030,.35,.004);break;
    case 'drain':run([392,330,196],.096,.21);break;
    case 'over':run([392,370,294,220,147],.132,.236);break;
    case 'save':run([392,523],.07,.17);break;
    case 'life':run([659,880,1319],.078,.125,0,ring);break;
    case 'level':run([523,659,784,1047],.075,.2);ring(.225,1047,.095);break;
    case 'win':
      drum(0,139,.22);run([523,784,1047,988,1175,1568],.088,.14,.018,ring);break;
    // Equipment has a short material sound of its own. Some also play in combat.
    case 'blade':air(0,.14,1550,6500,.24,.04);ring(.049,988,.146);break;
    case 'star':
      for(const t of [0,.045,.082])air(t,.085,5400,880,.29,.009,1.6);
      ring(.108,1620,.095,.19);break;
    case 'bolt':drum(0,254,.22);drum(.086,168,.26);break;
    case 'fan':air(0,.23,640,3300,.38,.049,.9,48);wood(.066,435,.18);break;
    case 'fire':tone(0,.18,710,.101,1740,.02);air(.132,.205,5400,890,.39,.005,.9,37);break;
    case 'coinshot':run([1810,2093,1760],.036,.09,0,ring);break;
    case 'stone':air(0,.22,1800,6200,.34,.068,1.35,61);ring(.13,1710,.082,.17);break;
    case 'tabi':
      for(const t of [0,.101]){air(t,.114,1380,410,.33,.008);wood(t,t?281:234,.16);}
      break;
    case 'cord':tone(0,.16,240,.16,390);tone(.049,.24,489,.15,523);break;
    case 'charm':air(0,.16,4100,700,.26);run([880,1175],.075,.114,.028,ring);break;
    case 'pouch':air(0,.24,1720,450,.37,.061,.7,41);wood(.087,523,.167);break;
    case 'heart':run([659,880],.081,.174);ring(.1,1319,.089);break;
    case 'upgrade':run([784,988,1175],.057,.17);break;
    case 'evolve':
      air(0,.51,415,4300,.32,.153);
      run([392,523,784,1047,1319,1568],.062,.123,.06,ring);break;
    case 'on':wood(0,659,.16);break;
    default:throw new Error('Unknown sound: '+name);
  }
  return out.slice(0,end);
}
