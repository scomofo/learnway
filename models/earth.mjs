import { arrow, dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

// Coastline cross-section. The heat contrast changes sign at night.
function shore(c,p,delta) {
  const night=delta<0;
  rect(c,0,0,960,480,gradient(c,0,0,0,350,...(night?
    ['#0c1230','#2b3772','#986693']:['#094d8e','#4ca6c9','#ffcf98'])));
  if(night)for(let i=1;i<150;i++)dot(c,noise(i)*960,noise(i+180)*235,noise(i+400)*1.5,'#ffffffac');
  glow(c,842,101,153,night?'#acd9ff7c':'#ffb144bf');
  dot(c,842,101,39,night?'#d5e7ff':'#ffed9f');
  if(night)dot(c,857,87,33,'#243060');
  for(let k=0;k<2;k++){
    const ridge=Array.from({length:81},(_,i)=>[i*12,314-Math.max(0,i-23)*1.8*(1-.22*k)*(1.2+.35*Math.sin(i*.27+k*4)-noise(i)*.26)+20*k]);
    polygon(c,[[0,360],...ridge,[960,360]],k?'#1d4961':'#456881');
  }
  // Ocean and terrain layers.
  rect(c,0,313,601,167,gradient(c,0,313,0,480,'#249ea9','#154876','#082846'));
  for(let i=0;i<135;i++){
    const x=noise(i)*540, y=316+noise(i+374)*157;
    line(c,[[x,y],[x+noise(i+97)*38,y]],'#9febff56',noise(i)*2+.5);
  }
  const coast=[[461,350],[497,314],[620,299],[760,305],[885,271],[960,274],[960,480],[295,480]];
  polygon(c,coast,gradient(c,0,283,0,480,'#deb278','#955847','#412f40'));
  polygon(c,[[510,318],[613,290],[758,298],[892,265],[960,263],[960,286],[731,317],[628,307]],'#487854');
  for(let i=0;i<37;i++){
    const x=747+noise(i)*210,y=302-.17*(x-747),h=12+noise(i+30)*43;
    polygon(c,[[x-9,y],[x,y-h],[x+10,y]],i%2?'#193e49':'#1a524f');
  }
  for(let i=0;i<4;i++) {
    const x=581+i*41,y=299-noise(i)*4;
    rect(c,x-15,y-24,30,26,'#f4d9b7');
    polygon(c,[[x-19,y-22],[x,y-40],[x+19,y-22]],'#ad5042');
    rect(c,x-5,y-15,10,17,'#643e3c');
    rect(c,x+7,y-17,6,8,night?'#ffcf67':'#536689');
  }
  if(night)rect(c,0,207,960,273,gradient(c,0,207,0,480,'#15214c00','#0d193c96'));
  // A rounded circulation cell with cooler surface air flowing toward warmer land.
  function position(a){
    const axis=v=>Math.sign(v)*Math.abs(v)**.59;
    return [420+292*axis(Math.cos(a)),156+77*axis(Math.sin(a))];
  }
  const track=Array.from({length:121},(_,i)=>position(tau*i/120));
  line(c,track,'#ffffff65',2,[5,6]);
  const cool='#91f4ff', warm='#ffca6c';
  if(delta){
    for(let i=0;i<28;i++){
      const a=tau*(i/28-p*delta/8), [x,y]=position(a);
      const color=Math.cos(a)*Math.sign(delta)>0?warm:cool;
      glow(c,x,y,16,color+'99');
      dot(c,x,y,4,color);
    }
    const sign=Math.sign(delta);
    arrow(c,420+sign*65,234,420-sign*65,234,'#d5fcff',4);
    arrow(c,420-sign*65,78,420+sign*65,78,'#fff1cc',4);
  }
  rect(c,248,125,344,58,'#071933cc',29);
  label(c,delta?(night?'Night  /  land breeze':'Day  /  sea breeze'):'No thermal contrast',420,154,'#f6fbff',25,'center');
  label(c,'Sea  ·  18 °C',115,407,'#c4f9ff',25);
  label(c,'Land  ·  '+(18+delta)+' °C',840,407,'#fff4dc',25,'right');
  return delta===0?'No local circulation':(night?'Surface air moves offshore':'Surface air moves inland');
}

function rain(c,p,rate) {
  rect(c,0,0,960,480,gradient(c,0,0,0,196,'#163554','#6c94a9'));
  for(let i=0;i<39;i++)dot(c,noise(i)*960,-12,32+noise(i+50)*60,'#132b41bf');
  const infiltrated=Math.min(20,rate)*p/2, excess=10*p-infiltrated;
  const water=193-excess*5;
  rect(c,0,water,960,193-water,'#58c8fc');
  for(let i=0;i<130;i++){
    const x=noise(i)*960, y=((noise(i+150)+p*6)%1)*water;
    line(c,[[x+3,y-11],[x,y]],'#a2ebffb8',1.8);
  }
  rect(c,0,193,960,287,gradient(c,0,193,0,480,'#925a3d','#754630','#332333'));
  for(let i=0;i<510;i++){
    const x=noise(i)*960,y=195+noise(i+550)*285;
    dot(c,x,y,1+noise(i+982)*5,i%2?'#efbd8045':'#2a16245a');
  }
  for(let i=0;i<240;i++){
    const x=noise(i)*960;
    line(c,[[x+4,194],[x+noise(i+300)*10,187-noise(i+11)*14]],i%2?'#bfcc61':'#88aa56',3);
  }
  const depth=infiltrated*21;
  rect(c,0,193,960,depth,'#098ccb66');
  for(let i=0;i<32;i++){
    const x=20+i*30;
    const y=193+depth*((noise(i)+2*p)%1);
    if(depth>1) dot(c,x,y,3.5,'#7bddff');
  }
  for(let i=0;i<7;i++){
    const x=90+i*158;
    line(c,[[x-3,193],[x+17,248],[x,262],[x+12,339]],'#e9b886a8',3);
    for(let j=0;j<6;j++)line(c,[[x+8,209+j*18],[x+26*(j%2?1:-1),246+j*18]],'#e9b886a8',1.5);
    line(c,[[x,192],[x,120]],'#315839',5);
    for(let j=0;j<4;j++){
      const a=j%2?1:-1,y=182-j*12;
      polygon(c,[[x,y],[x+24*a,y-7],[x+39*a,y-31],[x+19*a,y-26]],j%2?'#bace66':'#619949');
    }
  }
  rect(c,25,18,328,55,'#0a1a30ea',10);
  label(c,'Rainfall  ·  '+(10*p).toFixed(1)+' mm',47,45,'#c6efff',24);
  rect(c,380,18,556,55,'#0a1a30ea',10);
  label(c,'Surface storage + runoff  ·  '+excess.toFixed(1)+' mm',403,45,'#ffdb95',22);
  rect(c,25,403,405,56,'#171321d9',10);
  label(c,'Infiltrated  ·  '+infiltrated.toFixed(1)+' mm',47,431,'#a3ebff',24);
  label(c,(p*30).toFixed(1)+' min',924,431,'#fff7ea',23,'right');
  return 'Surface excess  '+excess.toFixed(1)+' mm';
}

export const earthModels=[
  {id:'breeze',file:'weather-fundamentals',section:'wind',title:'Turn the sea breeze around',
   caption:'The surface flow heads toward the warmer side and returns aloft. This idealized coast has no background wind. The flow speed is illustrative.',
   tryIt:'Make the land cooler than the sea. Which way does the surface wind go?',label:'Land minus sea temperature',
   min:-8,max:8,step:1,initial:6,format:v=>(v>0?'+':'')+v+' °C',draw:shore},
  {id:'rain',file:'soil-water-management',section:'soil-infiltration',title:'Where does the rain go?',
   caption:'Rain falls at 20 mm/h for 30 minutes. Blue shading represents cumulative water entry. Surface water includes possible runoff. Depths are schematic and evaporation is ignored.',
   tryIt:'Try 8 mm/h. After 30 minutes, how much water has entered the soil?',label:'Maximum entry rate',
   min:0,max:24,step:1,initial:8,format:v=>v+' mm/h',draw:rain},
];
