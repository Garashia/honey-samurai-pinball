// One pre-rendered sprite atlas. Canvas2D drawImage uses the same source texture
// for every queued actor; no claim of a single GPU draw call.
const palette={K:'#172034',H:'#b66a32',F:'#ffe0ad',D:'#34243a',B:'#648fa8',R:'#db5549',S:'#f4f5d0',Y:'#f9cc55',W:'#d6e7d9',G:'#385e53',N:'#385969',L:'#f4a85e'};
const front=['....KKK.....','...KHHHK....','..KKKKKKK...','..KFFFFFK...','...DFDFD....','...FFFFF....','..BBBKBBB...','.FBBRBRBBF..','...BBRBB....','...BBBBB....','...KK.KK....','...KK.KK....'];
const back=['....KKK.....','...KHHHK....','..KKKKKKK...','..KHHHHHK...','...HHHHH....','...KKKKK....','..BBBKBBB...','.FBBNBNBBF..','...BBNBB....','...BBBBB....','...KK.KK....','...KK.KK....'];
const side=['....KKK.....','...KHHHK....','..KKKKKKK...','...KHHFFK...','...KHFDF....','....FFFF....','...BBKKBB...','..BBRBBFS...','...BRB.SS...','...BBB..S...','...KK.KK....','...KK.KK....'];
const bee=['..W.W..','.WW.WW.','..KKK..','.KYKYK.','KYKYKYK','.KKKKK.','..K.K..'];
const hive=['..HHH..','.HYYYH.','HYYYYYH','HKKKKKH','HYYYYYH','HKKKKKH','.HYYYH.','..HHH..'];
const tree=['..GGG..','.GGGGG.','GGGGGGG','..GGG..','.GGGGG.','GGGGGGG','...H...'];
const CELL=32,SCALE=2,COLS=8;
export function createAtlas(){
 const frames=new Map(),canvas=document.createElement('canvas');canvas.width=CELL*COLS;canvas.height=CELL*4;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;let idx=0;
 function add(name,rows){const x=idx%COLS*CELL,y=Math.floor(idx/COLS)*CELL;idx++;const width=Math.max(...rows.map(r=>r.length));const xx=x+Math.floor((CELL-width*SCALE)/2),yy=y+Math.floor((CELL-rows.length*SCALE)/2);rows.forEach((r,j)=>[...r].forEach((ch,i)=>{if(palette[ch]){ctx.fillStyle=palette[ch];ctx.fillRect(xx+i*SCALE,yy+j*SCALE,SCALE,SCALE)}}));frames.set(name,{x,y});}
 for(const [dir,base] of [['down',front],['up',back],['right',side],['left',side.map(r=>[...r].reverse().join(''))]]){
   add(dir+'-idle',base);
   for(let f=0;f<4;f++){const rows=base.slice();const legs=f===0?['...KK.KK....','..KK...KK...']:f===1?['....KKK.....','....KK.K....']:f===2?['...KK.KK....','....KK.KK...']:['....KKK.....','...K.KK.....'];rows[10]=dir==='left'?legs[0].split('').reverse().join(''):legs[0];rows[11]=dir==='left'?legs[1].split('').reverse().join(''):legs[1];if(f%2===1)rows[7]=base[7].replace('F','B');add(dir+'-walk'+f,rows);}
   const fly=base.slice();fly[10]='...KKKK.....';fly[11]='....KK......';add(dir+'-fly',fly);
 }
 add('grass',['...G.G....','..GG.GG...','.GGGGGGG..','GGLGGGLGG.','.GGGGGGGG.','..GGGGGG..','...GHHG...'],);add('coin',['..HHH..','.HYYYH.','HYHYHYH','HYHYHYH','HYHYHYH','.HYYYH.','..HHH..']);add('hive',hive);add('bee0',bee);add('bee1',['.......','..W.W..','.WKKKW.','.KYKYK.','KYKYKYK','.KKKKK.','..K.K..']);add('tree',tree);
 return {canvas,frames};
}
export function drawBatch(ctx,atlas,queue){for(const item of queue){const f=atlas.frames.get(item.name);if(!f)continue;const size=item.size??CELL;ctx.drawImage(atlas.canvas,f.x,f.y,CELL,CELL,Math.round(item.x-size/2),Math.round(item.y-size/2),size,size);}}
