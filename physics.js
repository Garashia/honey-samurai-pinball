export const W=416,H=576,R=8;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const LAUNCH={x:391,y:527},LEFT={x:133,y:528},RIGHT={x:261,y:528};
export const walls=[
[12,515,12,55],[12,55,50,16],[50,16,358,16],[358,16,404,54],[404,54,404,552],
[12,515,133,548],[378,515,261,548],[378,548,404,548],[378,120,378,548],
[17,406,83,449],[17,426,80,468],[373,406,310,449],[373,426,313,468]
];
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}}
export function generateMap(seed=(Math.random()*4294967296)>>>0){
 const random=rng(seed),occupied=[];
 function put(x,y,r){const p={x:Math.round(x),y:Math.round(y),r};occupied.push(p);return p;}
 function fits(x,y,r){x=Math.round(x);y=Math.round(y);return x-r>28&&x+r<363&&y-r>33&&y+r<421&&occupied.every(o=>Math.hypot(x-o.x,y-o.y)>o.r+r+12)}
 // Stratified cells with jitter, keep each region represented while rejecting overlaps.
 function place(cx,cy,r,jx=30,jy=29){for(let i=0;i<180;i++){const x=i<100?cx+(random()-.5)*2*jx:44+random()*304,y=i<100?cy+(random()-.5)*2*jy:50+random()*350;if(fits(x,y,r))return put(x,y,r)}for(let y=53;y<410;y+=4)for(let x=45;x<350;x+=4)if(fits(x,y,r))return put(x,y,r);throw new Error('Map placement failed')}
 const bumpers=[[105,126],[285,125],[193,252],[86,329],[300,337]].map(([x,y],i)=>place(x,y,i<3?18:13,35,35));
 const hives=[[62,65],[193,58],[324,66],[57,205],[330,210],[193,365],[90,391],[302,390]].map(([x,y])=>({...place(x,y,12,23,26),got:false}));
 const enemies=[[193,119],[100,202],[287,202],[90,265],[306,275],[195,440]].map(([x,y],i)=>{const p=place(x,Math.min(y,403),10,25,25);return {...p,baseX:p.x,baseY:p.y,i,alive:true}});
 // Soft grass patches are non-solid and may contain pickups.
 const zones=[[105,215],[285,215],[194,355]].map(([x,y])=>({x:Math.round(x+(random()-.5)*48),y:Math.round(y+(random()-.5)*52),r:42+Math.floor(random()*14)}));
 return {seed:seed>>>0,bumpers,hives,enemies,zones};
}
export function segment(ball,ax,ay,bx,by,r=0,e=.65,surface=null){
 const dx=bx-ax,dy=by-ay,t=clamp(((ball.x-ax)*dx+(ball.y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
 const px=ax+t*dx,py=ay+t*dy;let nx=ball.x-px,ny=ball.y-py,d=Math.hypot(nx,ny);const lim=R+r;
 if(d>=lim)return false;
 if(d<.0001){nx=-dy;ny=dx;d=Math.hypot(nx,ny)||1;}nx/=d;ny/=d;
 const penetration=lim-Math.hypot(ball.x-px,ball.y-py);ball.x+=nx*(penetration+.01);ball.y+=ny*(penetration+.01);
 const sx=surface?surface[0]*(px-ax)-surface[1]*(py-ay):0,sy=surface?surface[1]*(px-ax)+surface[0]*(py-ay):0;
 const vn=(ball.vx-sx)*nx+(ball.vy-sy)*ny;if(vn<0){ball.vx-=(1+e)*vn*nx;ball.vy-=(1+e)*vn*ny;}return vn<0;
}
export function circle(ball,o,boost=true){
 let dx=ball.x-o.x,dy=ball.y-o.y,d=Math.hypot(dx,dy);if(d>=R+o.r)return false;
 if(d<.001){dx=0;dy=-1;d=1;}const nx=dx/d,ny=dy/d;ball.x=o.x+nx*(R+o.r+.01);ball.y=o.y+ny*(R+o.r+.01);const vn=ball.vx*nx+ball.vy*ny;
 if(vn<0){const kick=boost?Math.min(305,Math.max(185,-vn*.95)):-vn*.55;ball.vx+=(kick-vn)*nx;ball.vy+=(kick-vn)*ny;return true;}return false;
}
const readyBall=()=>({...LAUNCH,vx:0,vy:0});
export function newState(seed){const map=generateMap(seed);return {ball:readyBall(),mode:'ready',score:0,lives:3,...map,bumperFlash:map.bumpers.map(()=>0),left:.48,right:Math.PI-.48,charge:0,time:0,slash:0,attackCooldown:0,saved:0,events:[],motion:'idle',direction:'up',walkPhase:0,trail:0,launching:false,slow:false,stalled:0};}
export function launch(s){if(s.mode!=='ready')return;const power=Math.max(.12,s.charge);s.ball={...LAUNCH,vx:0,vy:-(520+power*250)};s.charge=0;s.mode='play';s.launching=true;s.motion='fly';s.direction='up';s.saved=5;s.stalled=0;s.events.push('launch');}
export function flipEnd(x,y,a){return [x+53*Math.cos(a),y+53*Math.sin(a)];}
export function step(s,input,dt){
 s.time+=dt;for(let i=0;i<s.bumpers.length;i++)s.bumperFlash[i]=Math.max(0,s.bumperFlash[i]-dt);
 s.slash=Math.max(0,s.slash-dt);s.attackCooldown=Math.max(0,s.attackCooldown-dt);s.saved=Math.max(0,s.saved-dt);
 const oldL=s.left,oldR=s.right,targetL=input.left?-.68:.48,targetR=input.right?Math.PI+.68:Math.PI-.48;
 s.left+=clamp(targetL-s.left,-15*dt,15*dt);s.right+=clamp(targetR-s.right,-15*dt,15*dt);
 if(s.mode==='ready'){if(input.launch)s.charge=clamp(s.charge+dt*.9,0,1);return;}if(s.mode!=='play')return;
 const b=s.ball;let v=Math.hypot(b.vx,b.vy);
 s.slow=s.zones.some(z=>Math.hypot(b.x-z.x,b.y-z.y)<z.r);
 if(s.launching){
   b.vy+=55*dt;
   if(b.y<93&&b.x>378&&b.vy<0)b.vx=-Math.max(130,Math.abs(b.vy)*.56);
   if(b.x<368){s.launching=false;v=Math.hypot(b.vx,b.vy);if(v>430){b.vx*=430/v;b.vy*=430/v;}}
 }else{
   if(s.motion==='walk'&&v>125)s.motion='fly';
   if(v<95&&b.y<422&&b.x<365)s.motion='walk';
   if(b.y>=422||b.x>365)s.motion='fly';
   if(s.motion==='walk'){
     // Autonomous footwork: nearby hive only, otherwise walk downhill.
     const target=s.hives.filter(h=>!h.got).reduce((m,h)=>{const d=Math.hypot(b.x-h.x,b.y-h.y);return d<105&&(!m||d<m.d)?{h,d}:m},null);
     let dx=target?target.h.x-b.x:Math.sin(s.time*.8)*24,dy=target?target.h.y-b.y:42;
     const len=Math.hypot(dx,dy)||1,pace=s.slow?38:61;
     b.vx+=(dx/len*pace-b.vx)*Math.min(1,dt*3.8);
     b.vy+=(dy/len*pace-b.vy)*Math.min(1,dt*3.8);
   }else{
     const drag=s.slow?2.8:.72;b.vx*=Math.exp(-drag*dt);b.vy*=Math.exp(-drag*dt);b.vy+=115*dt;
   }
 }
 b.x+=b.vx*dt;b.y+=b.vy*dt;
 for(const [ax,ay,bx,by] of walls)segment(b,ax,ay,bx,by,2);
 for(let i=0;i<s.bumpers.length;i++){const boost=s.bumperFlash[i]===0;if(circle(b,s.bumpers[i],boost)&&boost){s.bumperFlash[i]=.35;s.score+=50;s.motion='fly';s.events.push('bump');}}
 for(const [x,y,a,old] of [[LEFT.x,LEFT.y,s.left,oldL],[RIGHT.x,RIGHT.y,s.right,oldR]]){const [ex,ey]=flipEnd(x,y,a);if(segment(b,x,y,ex,ey,5,.65,[0,(a-old)/dt])){s.motion='fly';s.events.push('flip');}}
 for(const h of s.hives)if(!h.got&&Math.hypot(b.x-h.x,b.y-h.y)<R+13){h.got=true;s.score+=500;s.events.push('hive');}
 for(const e of s.enemies){if(!e.alive)continue;e.x=e.baseX+Math.sin(s.time*2+e.i)*10;e.y=e.baseY+Math.cos(s.time*1.5+e.i)*5;if(Math.hypot(b.x-e.x,b.y-e.y)<26&&s.attackCooldown===0){e.alive=false;s.slash=.27;s.attackCooldown=.16;s.score+=200;s.events.push('slash');}}
 if(s.hives.every(h=>h.got)){s.mode='win';s.score+=1500;s.events.push('win');return;}
 v=Math.hypot(b.vx,b.vy);const cap=s.launching?790:520;if(v>cap){b.vx*=cap/v;b.vy*=cap/v;v=cap;}
 // Prevent a slow walking actor from wedging against a wall indefinitely.
 s.stalled=v<28?s.stalled+dt:0;
 if(s.stalled>1.1){
   if(b.x>378&&b.y>490){s.mode='ready';s.ball=readyBall();s.charge=0;s.launching=false;s.motion='idle';s.direction='up';s.events.push('save');s.stalled=0;return;}
   if(b.y<422){b.vx=(b.x<197?1:-1)*74;b.vy=48;s.motion='walk';}
   else if(b.x<LEFT.x-2||b.x>RIGHT.x+2){b.vx=(b.x<197?1:-1)*145;b.vy=-145;}
   s.stalled=0;
 }
 if(v>12){let dir=Math.abs(b.vx)>Math.abs(b.vy)?(b.vx>0?'right':'left'):(b.vy>0?'down':'up');s.direction=dir;}
 s.walkPhase+=v*dt/16;
 if(b.y>H+8){if(s.saved>0)s.events.push('save');else{s.lives--;s.events.push('drain');}s.mode=s.lives>0?'ready':'over';s.ball=readyBall();s.charge=0;s.saved=0;s.motion='idle';s.direction='up';s.launching=false;}
}
