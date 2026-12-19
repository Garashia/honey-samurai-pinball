// Original pixel art. Small actors and tool icons share an atlas.
const inks={
  k:'#101428',p:'#38253e',s:'#786782',W:'#fffbe0',b:'#80c8d6',B:'#29799b',
  n:'#284568',d:'#112e49',g:'#ec952b',y:'#ffd64e',o:'#bd521b',r:'#c6302c',
  R:'#ff6351',u:'#ffb86c',f:'#ffdf9d',l:'#bbef73',a:'#50bf84',v:'#158062',
  t:'#814032',h:'#29e7c5',c:'#aafafb',m:'#c395ff',M:'#7452bd'
};
const face=[
  '..y....kk....y..',
  '..ky..ksnk..yk..',
  '...kykBBnkkgy...',
  '..kkgybyyygkk...',
  '..knBnygynnkk...',
  '.kkkkyyyyggkkk..',
  '...kufufufuk....',
  '...kfkfffkfk....',
  '...kufffffuk....',
  '..krRRrrrrrk....',
  '.kbkngygynkbk...',
  '.kfkBnbnnBkfk...',
  '..kkgggggokk....',
  '...kBbndnBk.....'
];
const back=[
  '..y....kk....y..',
  '..ky..ksnk..yk..',
  '...kykBBnkkgy...',
  '..kkgyBnnngkk...',
  '..knBbnBnnnkk...',
  '.kkkngggggnkkk..',
  '...kBnbnnndk....',
  '...knnnnnddk....',
  '...kyyyyygok....',
  '..krRRrrrrrk....',
  '.kbkBnkkrnkbk...',
  '.kfkByyrRnkfk...',
  '..kkyyRrgokk....',
  '...kBnrnnBk.....'
];
const profile=[
  '........kk...y..',
  '......knbbk.yk..',
  '.....kBBnnkyg...',
  '....kBbnngygk...',
  '...knBbnnyggk...',
  '...kkBnyyyyygk..',
  '....kddkuffk....',
  '....knnkffkf....',
  '..kkkngkffuk....',
  '.RrrkRRRrrk....W',
  'rR..knBBnkk...Wb',
  '....kngnbufk.Wb.',
  '....kgogykkyyb..',
  '....knnnnkkyo...'
];
const tools={
  feast:[
    '...y...y...y...','..Wy..yWy..yW..','..kgyyygyyygk..','..kgggggggggk..',
    '..kRrrrrrrrRk..','..kWyyyyyyyyk..','.kWyygggggyyyk.','kyggyyyyyygggyk',
    'kyyygggggggyyyk','kgggyykkkyygggk','kyyyyykkkyyyyyk','.kgggyyygygggk.',
    '..kyygggggyyk..','...kkgyyygkk...','.....kkkkk.....'
  ],
  magnet:[
    '..kkkk...kkkk..','.kWccbk.kWccbk.','.kWccbk.kWccbk.','.kbbbbk.kbbbbk.',
    '.kRRrrk.kRRrrk.','.kRWrrk.kRWrrk.','.kRWrrk.kRWrrk.','.kRWrrk.kRWrrk.',
    '.kRWrrkkkRWrrk.','.kRWRrrrrRRrrk.','..kRWWRRRRrrk..','...kRRRRrrrk...',
    '....kkrrrkk....','......kkk......'
  ],
  flash:[
    '............Wcc','..........cWWc.','........ccWWc..','......kcWWWc...','.....kcWWWck...',
    '...cWWWWcck..c.','..kccccWWWWc.c.','.c..kcWWWcck...','...kcWWWck.....',
    '..kcWWcck..c...','..cWWck...cWc..','.cWck......c...','cWc............','W..............'
  ],
  fury:[
    '.W...........W.','.uy..RR.RR..yu.','.kyyRrrrrrRyyk.','..kggRrrrRggk..','..kRrRRRRRrRk..',
    '.krkkRrrrRkkrk.','.kryykkkkkyyrk.','.krkyykRkyykrk.','..kRrrygyrrRk..',
    '..kWkrrrrrkWk..','..kWWkkkkkWWk..','...krWWkWWrk...','....krrrrrk....','.....kkkkk.....'
  ],
  golden:[
    '.....yy.....','....kWWk....','...kyyyyk...','..kyWWyyyk..','.kWggggggyk.',
    'kWyyyyyyyyyk','kygggkkgggyk','kyyyykkgyyyk','.kyggggggyk.','..kyyyyyyk..','...kkkkkk...'
  ],
  blade:[
    '............kk','...........kWk','..........kWbk','.........kWbk.','........kWbk..',
    '.......kWbk...','...k..kWbk....','..kykkWbk.....','...kyybk......','...kryyk......',
    '..kRrkkyk.....','.kgrk..k......','kyrk..........','.kk...........'
  ],
  moon:[
    '.....kkkk....','...kyWWkk....','..kyWyk......','.kyWyk.......','kyWyk........',
    'kWyyk.....c..','kyygk....cWc.','kyyyk.....c..','.kyygk......k',
    '.kgyyykk..kyk','..kgyyyyyygk.','...kkggggkk..','.....kkkk....'
  ],
  fire:[
    '.......y.R..','.....R.y....','......yWyyR.','.....k.R....','....kyk..y..',
    '...kkkkkk...','..kRRrrrRk..','.kRWWrrrrrk.','.kRWrrygrrk.','.krrgyWygok.',
    '.krrogygrok.','..kroooook..','...kkkkkk...'
  ],
  ice:[
    '.....kk......','....kWck.....','...kWccbk....','..kWcccbbk...',
    '.kWccWcbBbk..','kcWWWWccBBbk.','.kWbccccBbk..','..kcbccBbk...',
    '...kcbcBk....','....kcbk.....','.....kbk.....','......k......'
  ],
  coinshot:[
    '........kkkkk..','.......kWyyygk.','..y...kWyygyggk','..yyy.kyykkkygk',
    '......kyyklkygk','yyyy..kyykkkyok','......kgyyyyyok','..yyy..kggggok.',
    '........kkkkk..'
  ],
  stone:[
    '...........c..','..........cWc.','.....kkkk..c..','....kWbbbk....','...kWbbbnnk...',
    '..kWbbbnnnk...','.kWbbbnnnk....','kbbbbnnnk.....','knnnnnnk......','.knnnnk.......','..kkkk........'
  ],
  tabi:[
    '...kkkkkk....','..kbWWWbk....','..knbbbnk....','..kkyygkk....','..kbbWbkk....',
    '.kbbWWbbk....','.knbbWWbkkkk.','.kknbbbbbWWbk','.kgyyyyyyyygk','..kkkkkkkkkk.'
  ],
  cord:[
    '..kk....kk...','.kRRk..kRRk..','kRkkRkkRkkRk.','kRkkRRRRkkRk.','.kRRkyykRRk..',
    '..kkkyykkk...','...kRkkRk....','..kRk..kRk...','.kyyk..kyyk..','.kRRk..kRRk..','.krrk..krrk..'
  ],
  pouch:[
    '...kk.kk....','..kRRkRrk...','...krrrk....','..kyyyygyk..','..kRrrrrk...',
    '.kRrryrrrk..','kRrryyyrrrk.','kRryyWyyrrk.','krrryyyrrrk.','ktrrryrrrtk.',
    '.kttrrrttk..','..kkkkkkk...'
  ],
  chest:[
    '..kkkkkkkkkkk..','.kyyyyyyyyyyyk.','kykrRrrRrrRrkyk','kykrrrkkkrrrkyk',
    'kyyyyyWWWyyyyyk','kttttkykykttttk','kyyyykgggkyyyyk','kykrrrkkkrrrkyk',
    'kyktttttttttkyk','kyyyyyyyyyyyyyk','.kkkkkkkkkkkkk.'
  ],
  star:[
    '.......kk.......','.......kWk......','......kWbbk.....','......kWbnk.....',
    '..kkkkkWbnk.....','..kWcbbbnnkkkk..','...kccnkknyyWk..','....knkgyknbk...',
    '...kbnykgknk....','..kWyykknccbk...','..kkkknnbbbcWk..','.....knbWkkkkk..',
    '.....knbWk......','.....kbbWk......','......kWk.......','.......k........'
  ],
  bolt:[
    '.........kkk....','........kWyyk...','.......kyyyWk...','......kyyyyk....',
    '.....kyyyyk..R..','....kyyyykkkkk..','...kyygyyyyyyk..','..kygoooyyyyk...',
    '..kkkkkyyyyk....','.....kyyyyk.....','....kgyyyk......','...kgyyk..kk....',
    '..kgyk....RR....','.kyk............','..k.............'
  ],
  bell:[
    '......kkkk......','.....kRrrrk.....','.....kRkkrk.....','....kkggggkk....',
    '...kWyyyyyygk...','..kWyygggyyygk..','..kyygyyygyygk..','..kyygyyygyygk..',
    '..kgyyyyyyggok..','.kgggggggggggok.','.kWyyyyyyyyyygk.','.kkkkkkkkkkkkkk.',
    '......kygk......','......krRk......','.....kRkkrk.....','.....kr..rk.....'
  ],
  charm:[
    '......kkkk......','.....kggggk.....','....kWWWWWWk....','...kWrrrrrrWk...',
    '...kWrWWWWrWk...','...kWrWrrWrWk...','...kWrrrrrrWk...','...kWrWrrWrWk...',
    '...kWrWrrWrWk...','...kWrrrrrrWk...','...kWWWWWWWfk...','...kggyyyyggk...',
    '...kkkkkkkkkk...','......kRRk......','.....krrrRk.....','.....kr..rk.....'
  ],
  fan:[
    '......kkkk......','...kkkWWWWkkk...','..kWWWrrrrWWWk..','.kWWrRrWWrRrWWk.',
    'kWWRrRrWWrRrRWWk','krWrRrrWWrrRrWrk','kkrWrRrWWrRrWrkk','.kkrWrRWWRrWrkk.',
    '..kkygyyyygykk..','...kktyyyytkk...','.....kgyygk.....','......kyyk......',
    '.......yg.......','......kggk......','......kttk......','.......kk.......'
  ],
  shell:[
    '.......kk.......','......kyyk......','.....kyggyk.....','....kygyyggk....',
    '...kyygyygggk...','..kyygygygyggk..','.kyygyygygygggk.','kWyyyyyygygyyggk',
    'kogggyggyggyggok','.kkkkoRRookkkkk.','....krRrrRk.....','...krRk..krk....',
    '..krRk....krk...','..krk......kk...','..kk............'
  ]
};
const flip=rows=>rows.map(r=>[...r].reverse().join(''));
export function createAtlas(){
  const sheet=document.createElement('canvas'),frames=new Map();
  const cell=20;
  sheet.width=cell*8;sheet.height=cell*7;
  const c=sheet.getContext('2d');
  function add(key,rows){
    const i=frames.size,x=i%8*cell,y=Math.floor(i/8)*cell;
    const w=Math.max(...rows.map(r=>r.length));
    rows.forEach((row,j)=>[...row].forEach((ch,k)=>{
      if(inks[ch]){c.fillStyle=inks[ch];c.fillRect(x+k,y+j,1,1);}
    }));
    frames.set(key,{x,y,w,h:rows.length});
  }
  const legs=[
    ['...knk..knk.....','..kkk....kkk....'],
    ['....knkknk......','.....kk.kk......'],
    ['...knk..knk.....','....kk...kkk....'],
    ['....kknnkk......','...kk..kk.......']
  ];
  for(const [name,head] of [['down',face],['up',back],['right',profile],['left',profile]]){
    const actor=feet=>name==='left'?flip(head.concat(feet)):head.concat(feet);
    add(name+'-idle',actor(legs[0]));
    for(let j=0;j<4;j++)add(name+'-walk'+j,actor(legs[j]));
    add(name+'-fly',actor(['..kknk..knk.....','...kk...kk......']));
  }
  const wings=[
    ['..kk.....kk..','.kcck...kcck.','.kWcbkkkbcWk.','..kbbkkkbbk..'],
    ['.............','.............','.kkk.kkk.kkk.','kWcbkkkkkbcWk']
  ];
  wings.forEach((wing,i)=>add('bee'+i,wing.concat([
    '..kkyyyyykk..','.kyykgggkyyk.','.kgWkrrrkWgk.','..kyyyyyyyk..',
    '...kkgggkk...','....kkykk....','......k......'
  ])));
  add('queen',[
    '......y.y.y......','..kk..yyyyy..kk..','.kWck.kyyyk.kcWk.',
    '.kWcckkgggkkccWk.','..kbkkrrrrrkkbk..','...kgyyyyyyygk...',
    '..kgkkrgggrkkgk..','..kyWWkrrrkWWyk..','..kgkkkkkkkkkgk..',
    '...kyygggggyyk...','..kbkkyyyyykkbk..','.kbbk.kgggk.kbbk.',
    '..kk...kgk...kk..','........k........'
  ]);
  add('hive',[
    '.....kkk.....','....kttk.....','...kgggggk...','..kWyyyyygk..',
    '.kgggooooggk.','kWyyyyyygyygk','kgggookkkoogk','kWyyygkkkyygk',
    '.kggooggoook.','..kyyyyyygk..','...kgggggk...','....kkkkk....'
  ]);
  add('hivePack',[
    '.......kkk.......','....kkkRRRkkk....','...kRRkryrkRRk...',
    '...krRrRyRrRrk...','..kkgggrRrgggkk..','.kWyyyyRrRyyyygk.',
    'kWyggooryroogggyk','kyyyyyyRrRyyyyygk','kggggoorRrooogggk',
    'kRrrrrryyyrrrrrRk','kRRRRRryWyrRRRRRk',
    'kyyyyyyrRryyyyygk','.kgggggRrRgggggk.','..kyyyyrRryyyyk..',
    '...kkggRrRggkk...','.....kkkkkkk.....'
  ]);
  add('coin',[
    '...kkkkk...','..kyyyggk..','.kWyygyygk.','kWygkkkgygk','kyygkWkgygk',
    'kyygkWkgygk','kgygkkkgyok','.kgyyyyyok.','..kggggok..','...kkkkk...'
  ]);
  add('heart',['.kk.kk.','kRWkRRk','kRRRRrk','.kRrrk.','..krk..','...k...']);
  for(const [id,rows] of Object.entries(tools))add(id,rows);
  function draw(ctx,id,x,y,scale=1){
    const f=frames.get(id);
    if(!f)return;
    const w=Math.round(f.w*scale),h=Math.round(f.h*scale);
    ctx.drawImage(sheet,f.x,f.y,f.w,f.h,Math.round(x-w/2),Math.round(y-h/2),w,h);
  }
  return {sheet,frames,draw};
}
