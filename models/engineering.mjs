import { arrow, dot, glow, gradient, grid, label, line, rect } from './draw.mjs';

const blue='#77deff', gold='#ffd18c', mint='#62e7bb', ink='#e6f5ff', pale='#a4bed4';
function pistons(c,p,flow) {
  grid(c);
  label(c,'Equal flow  /  different areas',38,40,ink,25);
  label(c,(5*p).toFixed(1)+' s',917,40,blue,26,'right');
  for(const [i,area] of [20,40].entries()){
    const y=149+i*196, r=40*Math.sqrt(area/20), color=i?gold:blue;
    // 12 L/min is 200 cm³/s. The visible stroke represents 50 cm.
    const speed=flow*1000/60/area;
    const distance=speed*p*5;
    const head=215+distance*5;
    const steel=gradient(c,0,y-r,0,y+r,'#23334b','#b5ccd8','#7b99ad','#43576b','#162336');
    rect(c,152,y-r-12,363,2*r+24,steel,12,'#b5c6d4',1);
    rect(c,170,y-r,326,2*r,'#0d1929',3);
    rect(c,21,y-15,159,30,'#1d394b',5,color);
    rect(c,24,y-12,154,24,color+'45');
    for(let j=0;j<4;j++){
      const x=36+((j/4+p*flow/8)%1)*125;
      line(c,[[x-6,y-7],[x,y],[x-6,y+7]],color,3);
    }
    rect(c,170,y-r,head-170,r*2,gradient(c,0,y-r,0,y+r,color+'33',color+'bc',color+'45'));
    rect(c,head,y-13,330,26,gradient(c,0,y-13,0,y+13,'#68819d','#e7fbff','#779099','#39516b'),3);
    rect(c,head-3,y-r,26,2*r,steel,3,ink,1.5);
    for(const offset of [3,14]) rect(c,head+offset,y-r,4,2*r,'#102137');
    rect(c,head+314,y-25,16,50,steel,4,ink);
    for(let j=0;j<=10;j++) line(c,[[215+j*25,y+r+15],[215+j*25,y+r+15+(j%2?5:10)]],pale);
    label(c,area+' cm²',86,y-40,color,22,'center');
    label(c,distance.toFixed(1)+' cm',921,y-8,color,26,'right');
    label(c,speed.toFixed(1)+' cm/s',921,y+23,pale,18,'right');
  }
  label(c,'0',215,454,pale,18,'center');
  label(c,'50 cm stroke',465,454,pale,18,'right');
  return 'Volume per cylinder  '+(flow*p*5/60).toFixed(2)+' L';
}

function circuit(c,p,resistance) {
  grid(c);
  const current=12/resistance, power=current*12;
  const loop=[[171,198],[171,103],[728,103],[728,377],[171,377],[171,281]];
  line(c,loop,'#06121f',18);
  line(c,loop,'#437995',9);
  // Equal spacing, rate proportional to conventional current.
  const segments=loop.slice(1).map(([x,y],i)=>Math.hypot(x-loop[i][0],y-loop[i][1]));
  const length=segments.reduce((a,b)=>a+b,0);
  for(let i=0;i<38;i++){
    let d=((i/38+p*current*.24)%1)*length;
    let j=0;
    while(d>segments[j]) d-=segments[j++];
    const t=d/segments[j], x=loop[j][0]*(1-t)+loop[j+1][0]*t, y=loop[j][1]*(1-t)+loop[j+1][1]*t;
    glow(c,x,y,19,'#34cbffa9'); dot(c,x,y,4.5,'#a8f4ff');
  }
  for(const y of [103,377]) arrow(c,y===103?399:483,y-25,y===103?483:399,y-25,blue);
  rect(c,127,177,88,126,gradient(c,127,0,215,0,'#194a55','#4b8686','#21404c'),10,'#85efcb',2);
  rect(c,127,177,88,36,mint,5);
  rect(c,153,168,36,9,ink,2);
  label(c,'+',171,194,'#0f2839',28,'center');
  label(c,'−',171,281,ink,27,'center');
  label(c,'12 V',171,241,ink,24,'center');
  const r=98+power*1.8;
  glow(c,728,240,r,'#ff5714b3');
  rect(c,696,165,64,150,gradient(c,696,0,760,0,'#ba5d35','#ffdd95','#f68a44','#9c3b22'),16,gold,2);
  for(let i=0;i<7;i++)rect(c,694,185+i*17,68,5,'#401d17aa',2);
  label(c,resistance+' Ω',796,240,gold,26);
  label(c,'CONVENTIONAL CURRENT',441,179,pale,17,'center');
  label(c,current.toFixed(2)+' A',441,235,ink,54,'center');
  label(c,'P = VI = '+Number(power.toFixed(1))+' W',441,298,gold,23,'center');
  label(c,'Ideal DC loop',36,38,blue,22);
  label(c,'Resistor heating',924,443,gold,20,'right');
  return 'Current  '+current.toFixed(2)+' A  ·  Power  '+Number(power.toFixed(1))+' W';
}

function packets(c,p,rate) {
  grid(c);
  const travel=20, duration=12/rate, t=22*p;
  const start=144, end=821, span=end-start;
  label(c,'1,500 bytes',36,41,ink,24);
  label(c,t.toFixed(2)+' ms',920,41,blue,26,'right');
  label(c,'Send',92,292,pale,21,'center');
  label(c,'Receive',874,292,pale,21,'center');
  for(let i=0;i<2;i++){
    const x=i?874:92;
    rect(c,x-46,119,92,134,'#0e2037',12,'#86acc9',2);
    for(let j=0;j<4;j++){
      rect(c,x-37,130+29*j,74,23,'#243e58',5,'#6185a5');
      dot(c,x-25,141+29*j,4,i&&t<travel?'#597999':mint);
      for(let k=1;k<=6;k++) rect(c,x-12+k*6,136+29*j,2,10,'#759bb7');
    }
  }
  rect(c,start,173,span,25,'#07293c',12,'#365f7d',2);
  // The leading and trailing edges traverse exactly the same 20 ms link.
  const arrived=Math.min(1,Math.max(0,(t-travel)/duration));
  const head=start+Math.min(1,t/travel)*span, tail=start+Math.max(0,Math.min(1,(t-duration)/travel))*span;
  if(tail<head)rect(c,tail,177,head-tail,17,blue,3);
  if(t<travel+duration)glow(c,head,185,28,'#89eaffcc');
  for(let i=0;i<=4;i++){
    line(c,[[start+i*span/4,210],[start+i*span/4,221]],pale,1);
    label(c,5*i+' ms',start+i*span/4,262,pale,17,'center');
  }
  arrow(c,320,133,643,133,blue,2);
  label(c,'Signal travel time',481,102,ink,21,'center');
  const bars=[['Packet sent',Math.min(1,t/duration),blue],['Packet received',arrived,mint]];
  bars.forEach(([name,f,color],i)=>{
    const y=351+i*61;
    label(c,name,39,y,ink,20);
    rect(c,241,y-9,570,18,'#304359',8);
    if(f)rect(c,241,y-9,f*570,18,color,8);
    label(c,Math.round(f*100)+'%',923,y,color,21,'right');
  });
  return 'Last bit arrives at '+(travel+duration).toFixed(2)+' ms';
}

export const engineeringModels=[
  {id:'current',file:'electrical-wiring-fundamentals',section:'quantities',title:'Follow the current',
   caption:'A 12 V source drives an ideal resistor. The moving markers show conventional current. Their speed represents current magnitude, not the speed of an electrical signal.',
   tryIt:'Double the resistance. What happens to the current and heating power?',label:'Resistance',
   min:3,max:24,step:1,initial:6,format:v=>v+' Ω',draw:circuit},
  {id:'hydraulics',file:'hydraulic-systems',section:'hyd-flow',title:'Race two pistons',
   caption:'Two cylinders each receive the selected flow for five seconds. The piston with twice the area travels half the distance. The ideal fluid is incompressible.',
   tryIt:'Set 6 L/min. How far does each piston move in five seconds?',label:'Flow per cylinder',
   min:2,max:12,step:1,initial:12,format:v=>v+' L/min',draw:pistons},
  {id:'latency',file:'computer-networks',section:'net-performance',title:'Chase the last bit',
   caption:'A packet crosses a link with 20 ms of propagation delay. The blue segment spans the bits in flight. Queuing and processing delays are omitted.',
   tryIt:'Compare 10 and 100 Mbit/s. Does the first bit arrive sooner?',label:'Link rate',
   min:10,max:100,step:5,initial:10,format:v=>v+' Mbit/s',draw:packets},
];
