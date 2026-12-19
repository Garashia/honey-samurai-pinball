import {POWERS,leftOf} from './field-items.js?v=7';
import {pen,layer} from './art.js?v=7';

// All positions here are cosmetic. No effect can change a collision or input.
export function fieldArt(c,atlas,label,reduced){
  const {box,line,oval,spark}=pen(c);
  const tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
  const back=layer(416,576);
  const dots=pen(back);
  for(let y=40;y<445;y+=34)for(let x=32;x<365;x+=40){
    const col=x+(y%68===40?0:20);
    for(let i=0;i<6;i++){
      const a=i*tau/6+tau/12,b=a+tau/6;
      dots.line(col+22*cos(a),y+22*sin(a),col+22*cos(b),y+22*sin(b),'#ffbd3533',1);
    }
  }
  const auras={};
  for(const [id,{color}] of Object.entries(POWERS)){
    const tile=layer(56,56),p=pen(tile);
    for(const r of [27,24,21])p.oval(28,28,r,r,color+'2b');
    p.oval(28,28,19,19,'#140f25');p.oval(28,28,17,17,color);
    p.oval(28,28,15,15,'#1e1936');p.oval(28,28,14,14,color+'33');
    p.line(19,14,24,12,'#fffbe1',2);
    atlas.draw(tile,id,28,28,1.6);auras[id]=tile.canvas;
  }
  const gold=layer(32,32),gp=pen(gold);
  gp.oval(16,16,15,15,'#ffb63330');gp.oval(16,16,11,11,'#63350f');
  atlas.draw(gold,'golden',16,16,1.55);
  let strike=null,gather=null;
  function event(e){
    if(e.type==='flashStrike')strike={...e,age:0};
    if(e.type==='gather'&&e.loot.length)gather={...e,age:0};
  }
  function festival(s){
    if(!leftOf(s,'feast'))return;
    c.save();
    c.beginPath();c.moveTo(15,70);c.lineTo(52,19);c.lineTo(349,19);
    c.lineTo(374,52);c.lineTo(374,457);c.lineTo(261,511);c.lineTo(132,511);c.lineTo(15,457);
    c.closePath();c.clip();
    box(12,17,365,510,'#f3a10c31');
    c.drawImage(back.canvas,0,0);
    if(!reduced){
      for(let j=0;j<36;j++){
        const x=22+(j*137)%348,y=466-(s.elapsed*48+j*89)%447;
        spark(x,y,j%2?'#ffea7a':'#ffbe41',j%4===0?3:1);
      }
    }
    c.restore();
  }
  function hive(it,s,ready){
    const t=s.elapsed-it.born;
    const y=it.y-(reduced?0:t<.4?Math.sin(t*7.854)*13:2*Math.sin(s.elapsed*4+it.x*.02));
    c.globalAlpha=ready?1:.6;
    c.drawImage(gold.canvas,it.x-16,Math.round(y)-16);
    c.globalAlpha=1;
    if(ready&&((it.x+it.y+(reduced?0:Math.floor(s.elapsed*5)))%5===0))spark(it.x+8,y-8,'#fffce3',3);
  }
  function orb(s){
    const p=s.field.orb;if(!p)return;
    const {color,name}=POWERS[p.id],t=reduced?0:s.time;
    const x=p.x,y=Math.round(p.y-2*cos(t*5));
    c.drawImage(auras[p.id],x-28,y-28);
    for(let i=0;i<4;i++){
      const a=t*2+i*tau/4;
      spark(x+22*cos(a),y+22*sin(a),i%2?'#fffbe4':color,i%2?2:3);
    }
    const w=name.length*12+8;
    box(x-w/2,y+21,w,15,'#100e24ee');
    box(x-w/2,y+35,w*Math.max(0,(p.expires-s.elapsed)/(p.expires-p.born)),2,color);
    label(name,x,y+33,color,12);
  }
  function slash(p){
    const {points,age}=p;
    const progress=reduced?1:Math.min(1,age/.19);
    const head=(points.length-1)*progress;
    c.globalAlpha=Math.min(1,Math.max(0,(.62-age)*3.2));
    for(let i=0;i<head;i++){
      const a=points[i],b=points[i+1],q=Math.min(1,head-i);
      const x=a.x+(b.x-a.x)*q,y=a.y+(b.y-a.y)*q;
      line(a.x,a.y,x,y,'#13549e',9);
      line(a.x,a.y,x,y,'#42ecff',5);
      line(a.x,a.y,x,y,'#ffffff',2);
      spark(x,y,'#f7ffff',q<1?12:7);
      line(x-6,y+6,x+6,y-6,'#fef68a',2);
    }
    c.globalAlpha=1;
  }
  function vortex(p,b){
    const {loot,age}=p;
    if(reduced){oval(p.x,p.y,24,24,'#ff87c456');return;}
    for(let i=0;i<loot.length;i++){
      const item=loot[i],t=Math.min(1,Math.max(0,(age-.012*(i%9))/.43));
      if(t>=1)continue;
      const u=t*t,dx=b.x-item.x,dy=b.y-item.y,bend=.22*sin(t*Math.PI)*(i%2?1:-1);
      const x=item.x+dx*u-dy*bend,y=item.y+dy*u+dx*bend;
      line(x-dx*.06*t,y-dy*.06*t,x,y,i%2?'#fc83bf':'#ffe699',2);
      atlas.draw(c,item.kind==='hive'&&item.amount>1?'hivePack':item.kind,x,y,1.35-.56*t);
    }
    for(let i=0;i<9;i++){
      const a=i*tau/9+age*13,r=12+52*(1-age/.65);
      spark(b.x+r*cos(a),b.y+r*sin(a),'#ffe4ff',3);
    }
  }
  function effects(s,dt){
    const b=s.ball;
    if(strike){
      strike.age+=dt;slash(strike);
      if(strike.age>=.62)strike=null;
    }
    if(gather){
      gather.age+=dt;vortex(gather,s.mode==='ready'?gather:b);
      if(gather.age>=.65)gather=null;
    }
    if(leftOf(s,'fury')&&s.mode!=='ready'&&!s.launching){
      for(let j=0;j<3;j++){
        const angle=(reduced?0:s.elapsed*10)+j*tau/3;
        for(let i=0;i<30;i++){
          const a=angle-i*.046,r=62-i*.24;
          box(b.x+r*cos(a),b.y+r*sin(a),i<10?5:3,i<10?5:3,i<6?'#fff6b8':i<17?'#ffab34':'#f34c45');
        }
        spark(b.x+62*cos(angle),b.y+62*sin(angle),'#fff9c7',4);
      }
    }
  }
  function badge(s){
    const mode=leftOf(s,'feast')?'feast':leftOf(s,'fury')?'fury':null;
    if(!mode)return;
    const power=POWERS[mode],w=126,left=leftOf(s,mode);
    const msg=power.name+(mode==='feast'?' ×'+s.field.feastTotal:'')+'  '+Math.ceil(left)+'秒';
    box(195-w/2,22,w,23,'#181020eb');
    label(msg,195,38,power.color,13);
    box(195-w/2,44,w*left/power.seconds,2,power.color);
  }
  return {festival,event,hive,orb,effects,badge,reset(){strike=gather=null;}};
}
