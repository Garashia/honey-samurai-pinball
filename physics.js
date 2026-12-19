export const W=320,H=448,R=7;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const walls=[
[12,393,12,52],[12,52,48,16],[48,16,264,16],[264,16,308,54],[308,54,308,424],
[12,393,62,419],[62,419,101,419],[251,419,308,419], [282,105,282,419],
[17,308,69,350],[17,324,65,366],[277,308,231,350],[277,324,235,366],
[18,377,76,412],[276,377,221,412]
];
export const bumpers=[{x:83,y:121,r:19},{x:207,y:121,r:19},{x:145,y:221,r:19},{x:54,y:265,r:11},{x:239,y:265,r:11}];
export const hiveSpots=[[56,63],[145,51],[233,64],[51,191],[241,191],[145,310]];
export const enemySpots=[[145,104],[105,179],[188,179],[79,295],[215,295],[145,365]];
export function segment(ball,ax,ay,bx,by,r=0,e=.77,surface=null){
 const dx=bx-ax,dy=by-ay, t=clamp(((ball.x-ax)*dx+(ball.y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
 const px=ax+t*dx,py=ay+t*dy;let nx=ball.x-px,ny=ball.y-py,d=Math.hypot(nx,ny);const lim=R+r;
 if(d>=lim)return false;
 if(d<.0001){nx=-dy;ny=dx;d=Math.hypot(nx,ny)||1;} nx/=d;ny/=d;
 const penetration=lim-Math.hypot(ball.x-px,ball.y-py);ball.x+=nx*(penetration+.01);ball.y+=ny*(penetration+.01);
 const sx=surface?surface[0]*(px-ax)-surface[1]*(py-ay):0,sy=surface?surface[1]*(px-ax)+surface[0]*(py-ay):0;
 const vn=(ball.vx-sx)*nx+(ball.vy-sy)*ny;if(vn<0){ball.vx-=(1+e)*vn*nx;ball.vy-=(1+e)*vn*ny;}return vn<0;
}
export function circle(ball,o){
 let dx=ball.x-o.x,dy=ball.y-o.y,d=Math.hypot(dx,dy);if(d>=R+o.r)return false;
 if(d<.001){dx=0;dy=-1;d=1;}const nx=dx/d,ny=dy/d;ball.x=o.x+nx*(R+o.r+.01);ball.y=o.y+ny*(R+o.r+.01);const vn=ball.vx*nx+ball.vy*ny;
 if(vn<0){const kick=Math.max(230,-vn*1.45);ball.vx+=(kick-vn)*nx;ball.vy+=(kick-vn)*ny;return true;}return false;
}
export function newState(){return {ball:{x:295,y:399,vx:0,vy:0},mode:'ready',score:0,lives:3,hives:hiveSpots.map(([x,y])=>({x,y,got:false})),enemies:enemySpots.map(([x,y],i)=>({x,y,baseX:x,baseY:y,i,alive:true})),bumperFlash:bumpers.map(()=>0),left:.48,right:Math.PI-.48,charge:0,time:0,slash:0,attackCooldown:0,saved:0,level:1,events:[]};}
export function launch(s){if(s.mode!=='ready')return;let power=Math.max(.35,s.charge);s.ball={x:295,y:399,vx:0,vy:-Math.min(1050,690+power*360)};s.charge=0;s.mode='play';s.saved=5;s.events.push('launch');}
export function flipEnd(x,y,a){return [x+47*Math.cos(a),y+47*Math.sin(a)];}
export function step(s,input,dt){
 s.time+=dt;for(let i=0;i<bumpers.length;i++)s.bumperFlash[i]=Math.max(0,s.bumperFlash[i]-dt);
 s.slash=Math.max(0,s.slash-dt);s.attackCooldown=Math.max(0,s.attackCooldown-dt);s.saved=Math.max(0,s.saved-dt);
 const oldL=s.left,oldR=s.right;const targetL=input.left?-.65:.48,targetR=input.right?Math.PI+.65:Math.PI-.48;
 s.left+=clamp(targetL-s.left,-22*dt,22*dt);s.right+=clamp(targetR-s.right,-22*dt,22*dt);
 if(s.mode==='ready'){if(input.launch)s.charge=clamp(s.charge+dt*.9,0,1);return;}if(s.mode!=='play')return;
 const b=s.ball; b.vy+=340*dt;b.vx*=1-.045*dt;b.vy*=1-.045*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 // Top of shooter rail routes the launched samurai into the table.
 if(b.x>282&&b.y<83&&b.vy<0){b.vx=-Math.max(110,Math.abs(b.vy)*.48);}
 for(const [ax,ay,bx,by] of walls)segment(b,ax,ay,bx,by,2);
 for(let i=0;i<bumpers.length;i++)if(circle(b,bumpers[i])){s.bumperFlash[i]=.17;s.score+=50;s.events.push('bump');}
 for(const [x,y,a,old] of [[91,400,s.left,oldL],[207,400,s.right,oldR]]){const [ex,ey]=flipEnd(x,y,a);if(segment(b,x,y,ex,ey,5,.68,[0,(a-old)/dt])){s.events.push('flip');}}
 for(const h of s.hives)if(!h.got&&Math.hypot(b.x-h.x,b.y-h.y)<R+13){h.got=true;s.score+=500;s.events.push('hive');}
 for(const e of s.enemies){if(!e.alive)continue;e.x=e.baseX+Math.sin(s.time*2+e.i)*12;e.y=e.baseY+Math.cos(s.time*1.5+e.i)*5;if(Math.hypot(b.x-e.x,b.y-e.y)<26&&s.attackCooldown===0){e.alive=false;s.slash=.23;s.attackCooldown=.16;s.score+=200;s.events.push('slash');}}
 if(s.hives.every(h=>h.got)){s.mode='win';s.score+=1500;s.events.push('win');return;}
 const v=Math.hypot(b.vx,b.vy);if(v>1150){b.vx*=1150/v;b.vy*=1150/v;}
 if(b.y>H+8){if(s.saved>0){s.events.push('save');}else{s.lives--;s.events.push('drain');}s.mode=s.lives>0?'ready':'over';s.ball={x:295,y:399,vx:0,vy:0};s.charge=0;s.saved=0;}
}
