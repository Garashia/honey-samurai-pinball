// Positions are in unscaled pixels. Only the board and loot deck use seeded randomness.
export const W=416, H=576, R=8;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const LAUNCH={x:391,y:527}, LEFT={x:133,y:516}, RIGHT={x:261,y:516};
export const MAX_SPEED=1050, BUMPER_LIMIT=840, BOOST_INTERVAL=.2;
export const walls=[
  [12,460,12,72],[12,72,23,45],[23,45,50,16],[50,16,350,16],[350,16,382,36],
  [382,36,404,65],[404,65,404,552],[12,460,133,516],[378,460,261,516],
  [378,548,404,548],[378,120,378,548],[18,360,76,404],[372,360,314,404]
];
export function rng(seed) {
  let a=seed>>>0;
  return ()=>{
    a=(a+0x6D2B79F5)>>>0;
    let t=Math.imul(a^a>>>15,a|1);
    t^=t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function wallGap(p,[x,y,bx,by]) {
  const dx=bx-x,dy=by-y;
  const t=clamp(((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy),0,1);
  return Math.hypot(p.x-x-t*dx,p.y-y-t*dy);
}
export function isOpen(p,r,bumpers) {
  return p.x>=22+r && p.x<=368-r && p.y>=26+r && p.y<=445-r
    && walls.every(w=>wallGap(p,w)>r+6) && bumpers.every(b=>dist(p,b)>b.r+r+7);
}
export function generateMap(seed=Math.floor(Math.random()*4294967296)) {
  const rand=rng(seed), jitter=n=>Math.round((rand()*2-1)*n);
  const bumpers=[[99,137,20],[291,137,20],[195,241,20],[70,317,15],[320,317,15]]
    .map(([x,y,r])=>({x:x+jitter(9), y:y+jitter(10),r}));
  // Eight meadows flank the open approach from each flipper. Each has a distinct
  // silhouette but never changes the path of the ball or closes a shot.
  const plots=[
    [82,70,52,28],[305,70,52,28],[195,141,54,47],
    [80,225,51,43],[310,225,51,43],[196,334,57,40],
    [111,407,48,30],[280,407,48,30]
  ];
  const patches=plots.map(([cx,cy,w,h],index)=>{
    const x=cx+jitter(7),y=cy+jitter(6),rx=w+jitter(4),ry=h+jitter(4);
    const tufts=[];
    for(let j=-4;j<=4;j++)for(let i=-5;i<=5;i++){
      const dx=i*12+(j%2)*5+jitter(2),dy=j*11+jitter(2);
      const p={x:x+dx,y:y+dy};
      if((dx/rx)**2+(dy/ry)**2> .86+rand()*.37 || !isOpen(p,9,bumpers))continue;
      tufts.push({...p,style:Math.floor(rand()*6),cut:false});
    }
    return {x,y,index,tufts,cut:0,revealed:false,cleared:false,taken:false,round:0};
  });
  return {seed:seed>>>0,bumpers,patches};
}

export function segment(b,ax,ay,bx,by,r=0,e=.82,omega=0) {
  const dx=bx-ax,dy=by-ay;
  const t=clamp(((b.x-ax)*dx+(b.y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
  const px=ax+t*dx,py=ay+t*dy;
  const d=Math.hypot(b.x-px,b.y-py),limit=R+r;
  if(d>=limit)return false;
  const len=Math.hypot(dx,dy)||1;
  const nx=d?(b.x-px)/d:-dy/len,ny=d?(b.y-py)/d:dx/len;
  b.x=px+nx*(limit+.03); b.y=py+ny*(limit+.03);
  const vn=(b.vx+omega*(py-ay))*nx+(b.vy-omega*(px-ax))*ny;
  if(vn>=0)return false;
  b.vx-=(1+e)*vn*nx; b.vy-=(1+e)*vn*ny;
  return true;
}

export function circle(b,o,boost=true) {
  const d=dist(b,o);
  if(d>=R+o.r)return false;
  const nx=d?(b.x-o.x)/d:0,ny=d?(b.y-o.y)/d:-1;
  b.x=o.x+nx*(R+o.r+.03); b.y=o.y+ny*(R+o.r+.03);
  const vn=b.vx*nx+b.vy*ny;
  if(vn>=0)return false;
  const before=Math.hypot(b.vx,b.vy);
  // Tangential speed is preserved. A boost has a fixed energy budget.
  let normal=-vn*.91;
  if(boost&&before<BUMPER_LIMIT){
    const cap=Math.min(BUMPER_LIMIT,Math.hypot(before,290));
    normal=Math.sqrt(Math.max(0,cap*cap-before*before+vn*vn));
  }
  b.vx+=(normal-vn)*nx; b.vy+=(normal-vn)*ny;
  return true;
}
export function flipEnd(x,y,a){return [x+53*Math.cos(a),y+53*Math.sin(a)];}
export const readyBall=()=>({...LAUNCH,vx:0,vy:0});
export function resetBall(s) {
  s.ball=readyBall(); s.mode=s.lives>0?'ready':'over'; s.charge=0; s.saved=0;
  s.net=s.pendingPick=s.returning=false;
  s.motion='idle'; s.direction='up'; s.launching=false; s.stallTime=0;
  s.stallX=LAUNCH.x; s.stallY=LAUNCH.y;
  s.invincible=0; s.projectiles.length=0; s.attackCooldown=0;
  if(s.mode==='over')s.events.push({type:'over'});
}
export function launch(s) {
  if(s.mode!=='ready')return;
  const power=Math.max(.1,s.charge);
  s.ball={...LAUNCH,vx:0,vy:-(760+power*250)};
  s.charge=0; s.mode='play'; s.launching=true;
  s.motion='fly'; s.direction='up'; s.saved=5+2*s.inventory.tabi; s.stallTime=0;
  s.stallX=LAUNCH.x; s.stallY=LAUNCH.y;
  s.events.push({type:'launch'});
}
export function move(s,input,dt) {
  const oldL=s.left,oldR=s.right;
  s.left+=clamp((input.left?-.68:.48)-s.left,-19*dt,19*dt);
  s.right+=clamp((input.right?Math.PI+.68:Math.PI-.48)-s.right,-19*dt,19*dt);
  if(s.mode==='ready'){
    if(input.launch)s.charge=clamp(s.charge+dt*.9,0,1);
    return;
  }
  const b=s.ball;
  if(s.launching){
    b.vy+=70*dt;
    if(b.y<93&&b.x>378&&b.vy<0)b.vx=-Math.max(160,Math.abs(b.vy)*.56);
    if(b.x<368)s.launching=false;
  } else {
    const drag=Math.exp(-.12*dt);
    b.vx*=drag; b.vy=b.vy*drag+285*dt;
  }
  b.x+=b.vx*dt; b.y+=b.vy*dt;
  const hits={drum:null,flip:false};
  // The one-way gate closes behind the shot. It prevents a return down the launcher.
  for(let pass=0;pass<3;pass++){
    for(const edge of walls)segment(b,...edge,2);
    if(!s.launching)segment(b,378,120,404,120,2);
    for(let i=0;i<s.bumpers.length;i++){
      const boost=!s.boostCooldown&&!s.bumperFlash[i]&&Math.hypot(b.vx,b.vy)<BUMPER_LIMIT;
      if(!circle(b,s.bumpers[i],boost))continue;
      if(!s.bumperFlash[i]){
        hits.drum=s.bumpers[i]; s.bumperFlash[i]=.25; s.score+=50;
        s.events.push({type:'bump',x:hits.drum.x,y:hits.drum.y});
      }
      if(boost)s.boostCooldown=BOOST_INTERVAL;
    }
    // The rescue net sends the samurai through the gap from below, even
    // when both flippers meet mid-swing. This is not a player-initiated hit.
    if(s.returning)continue;
    for(const [p,a,old] of [[LEFT,s.left,oldL],[RIGHT,s.right,oldR]]){
      const [ex,ey]=flipEnd(p.x,p.y,a);
      const hit=segment(b,p.x,p.y,ex,ey,5,.75,pass===0?(a-old)/dt:0);
      if(hit&&pass===0&&((p===LEFT&&a<old)||(p===RIGHT&&a>old)))hits.flip=true;
    }
  }
  let speed=Math.hypot(b.vx,b.vy);
  if(speed>MAX_SPEED){b.vx*=MAX_SPEED/speed; b.vy*=MAX_SPEED/speed; speed=MAX_SPEED;}
  // Walking is a pose only. Neither grass nor pickups steer the ball.
  s.motion=speed<105?'walk':'fly';
  if(speed>12)s.direction=Math.abs(b.vx)>Math.abs(b.vy)?b.vx>0?'right':'left':b.vy>0?'down':'up';
  s.walkPhase+=speed*dt/16;
  if(Math.hypot(b.x-s.stallX,b.y-s.stallY)>22){
    s.stallTime=0; s.stallX=b.x; s.stallY=b.y;
  }else if(b.y>480&&((b.x<197&&input.left)||(b.x>=197&&input.right)))s.stallTime=0;
  else s.stallTime+=dt;
  return hits;
}
