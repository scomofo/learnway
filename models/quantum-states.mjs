import { dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

const ice = '#68f4ed', peach = '#ffb872', white = '#f3f8ff', mist = '#b6c9e4';
const center = (c,s,x,y,color,size) => label(c,s,x,y,color,size,'center');

function bench(c) {
  rect(c,0,0,960,480,gradient(c,0,0,960,480,'#132c44','#0a1427','#201d3c'));
  for (let y=0; y<480; y+=20) for (let x=0; x<960; x+=20) dot(c,x,y,1,'#98baff1c');
}

// Separate ensembles. Store standard normal draws so a seek or change of width
// can replay the same trials without inventing a joint (x,p) observation.
function normalDraws(seed) {
  return Array.from({ length:2048 }, (_,i) => {
    const j = seed+2*i;
    return Math.sqrt(-2*Math.log(1-noise(j))) * Math.cos(tau*noise(j+1));
  });
}
const positions = normalDraws(41), momenta = normalDraws(7401);
const decimals = v => v.toFixed(3).replace(/0$/,'');

function distribution(c,cx,sigma,limit,samples,count,color) {
  const isX = samples === positions;
  const spread = sigma * 200 / limit;
  const units = isX ? 'nm' : 'ℏ/nm';
  const bars = new Uint16Array(81);
  center(c,isX?'Position':'Momentum',cx,35,color,29);
  center(c,(isX?'σx = ':'σp = ')+decimals(sigma)+' '+units,cx,76,white,27);
  glow(c,cx,121,175,color+'15');
  rect(c,cx-202,105,404,43,'#030d1e',8,color+'66');

  // Each dot is one detection. Vertical jitter just separates the marks.
  for (let i=0; i<count; i++) {
    const dx = spread*samples[i];
    const bin = Math.round(dx/5)+40;
    if (bin>=0 && bin<bars.length) bars[bin]++;
    if (Math.abs(dx)>199) continue;
    const y = 111 + 31*noise(i+(isX?203:4900));
    dot(c,cx+dx,y,1.4,color+'77');
    if (count-i<=4) dot(c,cx+dx,y,2.3,white);
  }

  const base = 358, pixelsPerHit = .51;
  for (let k=-4; k<=4; k++) {
    const x = cx+k*50;
    line(c,[[x,160],[x,base]],k?'#9fc0f023':'#bde4ff5e',1);
    if (k%2===0) center(c,String(k*limit/4).replace('-','−'),x,381,mist,19);
  }
  for (let k=1; k<=3; k++) {
    const y = base-100*k*pixelsPerHit;
    line(c,[[cx-200,y],[cx+200,y]],'#b0cefa24',1);
  }
  // Fixed vertical scale too. The line gives expected counts per 5 px bin
  // at the final sample size, using density times bin width.
  const peak = pixelsPerHit*samples.length*5/(spread*Math.sqrt(tau));
  const curve = [];
  for (let dx=-200; dx<=200; dx+=2) {
    curve.push([cx+dx, base-peak*Math.exp(-.5*(dx/spread)**2)]);
  }
  polygon(c,[[cx-200,base],...curve,[cx+200,base]],gradient(c,0,base-peak,0,base,color+'46',color+'08'));
  for (const s of [-1,1]) {
    const x = cx+s*spread;
    line(c,[[x,base],[x,base-peak*Math.exp(-.5)]],white,1.6,[4,5]);
    dot(c,x,base-peak*Math.exp(-.5),3.5,white);
  }
  const fill = gradient(c,0,base,0,base-peak,color+'74',color);
  bars.forEach((n,j) => {
    if (n) rect(c,cx+(j-40)*5-2,base-pixelsPerHit*n,4,pixelsPerHit*n,fill);
  });
  line(c,curve,color,3);
  line(c,[[cx-202,base],[cx+202,base]],mist,1.5);
  line(c,[[cx-spread,402],[cx-spread,408],[cx+spread,408],[cx+spread,402]],color,3);
}

function packet(c,p,width) {
  bench(c);
  const momentum = 1/(2*width);
  const count = 128+Math.floor(1920*p);
  line(c,[[480,28],[480,407]],'#c3d4ff36',1);
  distribution(c,240,width,8,positions,count,ice);
  distribution(c,720,momentum,2,momenta,count,peach);
  center(c,'Separate groups   ·   '+count+' measurements each   ·   Brackets span ±1σ',480,448,mist,22);
  return 'σx = '+decimals(width)+' nm   ·   σp = '+decimals(momentum)+' ℏ/nm   ·   σx σp = ℏ/2';
}

function analyzer(c,x,theta,color) {
  c.save();
  c.translate(x,148);
  const rim = gradient(c,-70,-70,60,70,'#7386ad','#243859','#65829d','#14213b');
  dot(c,0,5,88,'#030916');
  dot(c,0,0,87,rim,'#8ea3be',1.5);
  dot(c,0,0,80,'#061427');
  for (let i=0; i<72; i++) {
    const co=Math.cos(i*tau/72), si=Math.sin(i*tau/72), r=i%3?74:69;
    line(c,[[co*r,si*r],[co*78,si*78]],i%3?'#64829c':white,1.5);
  }
  dot(c,0,0,64,gradient(c,-45,-45,40,40,color+'73','#15395d','#0d152d'),color,2);
  line(c,[[-62,0],[62,0]],'#fbfbff98',2,[5,5]);
  c.rotate(-theta);
  for (let i=-5; i<=5; i++) {
    const y=i*11, edge=Math.sqrt(61**2-y*y);
    line(c,[[-edge,y],[edge,y]],i?color+'9a':white,i?2:4);
  }
  polygon(c,[[66,0],[81,-7],[81,7]],color);
  c.restore();
}

function apparatus(c,angle,phase) {
  const theta=angle*tau/360;
  center(c,'Left   '+angle+'°',173,31,white,25);
  center(c,'Right   '+angle+'°',787,31,white,25);
  center(c,'Pair source',480,31,mist,22);
  for (const side of [-1,1]) {
    const color = side<0?ice:peach;
    line(c,[[480,148],[480+side*230,148]],color+'32',8);
    line(c,[[480,148],[480+side*230,148]],color+'ac',1.5);
    const x=480+side*(52+158*phase);
    glow(c,x,148,36,color+'9a');
    const wave=[];
    for(let u=-39;u<=39;u++) wave.push([x+u,148+17*Math.cos(u*.36)*Math.exp(-.002*u*u)]);
    line(c,wave,white,2.8);
    analyzer(c,480+side*307,theta,color);
  }
  glow(c,480,148,121,'#ab69ffa1');
  const crystal=[[480,94],[514,127],[514,169],[480,202],[446,169],[446,127]];
  polygon(c,crystal,gradient(c,450,97,499,201,'#f6d4ff','#9578ff','#413880'),'#d3c1ff',2);
  for (let i=0;i<6;i++) {
    polygon(c,[[480,148],crystal[i],crystal[(i+1)%6]],i%2?'#304d8b99':'#ede2ff29','#ece0ffa8',1);
  }
  glow(c,480,148,42,'#fffaff');
  dot(c,480,148,6,white);
}

function outcome(c,x,y,parallel) {
  dot(c,x,y,10.8,parallel?ice:peach);
  line(c,[[x-5,y],[x+5,y]],'#0d172d',2.6);
  if (parallel) line(c,[[x,y-5],[x,y+5]],'#0d172d',2.6);
}

function pairLog(c,y,count,horizontal,entangled) {
  const rate=entangled?1:horizontal**2+(1-horizontal)**2;
  let matches=0;
  for (let i=0;i<20;i++) {
    const x=282+i*26;
    if (i>=count) {
      for (const dy of [-15,15]) dot(c,x,y+dy,9,'#7da5cc16','#bacdff40');
      continue;
    }
    // For the mixture, draw a shared H/V label, then two independent results
    // conditional on it. The entangled state instead draws one joint outcome.
    const prob=noise(120+i)<.5?horizontal:1-horizontal;
    const left=entangled?noise(20+i)<.5:noise(240+i)<prob;
    const right=entangled?left:noise(380+i)<prob;
    if (left===right) {
      matches++;
      line(c,[[x,y-8],[x,y+8]],'#b8d1ec99',3);
    }
    outcome(c,x,y-15,left);
    outcome(c,x,y+15,right);
  }
  label(c,entangled?'Entangled':'H/V mixture',34,y-13,white,25);
  label(c,'Sample   '+matches+' of '+count,35,y+18,mist,20);
  center(c,'L',246,y-15,mist,19);
  center(c,'R',246,y+15,mist,19);
  const percent=Number((100*rate).toFixed(1))+'%';
  center(c,percent,867,y,entangled?ice:peach,30);
  return percent;
}

function pairs(c,p,angle) {
  bench(c);
  const ticks=6+14*p, count=Math.floor(ticks);
  apparatus(c,angle,ticks-count);
  rect(c,15,249,930,219,'#081222cf',17,'#819add48');
  label(c,'Matches',34,278,mist,20);
  center(c,'Sample pairs   ·   + along axis   /   − across',528,278,mist,20);
  center(c,'Predicted',867,278,mist,20);
  line(c,[[34,380],[926,380]],'#a3c7f435',1);
  const horizontal=Math.cos(angle*tau/360)**2;
  pairLog(c,336,count,horizontal,true);
  const mixed=pairLog(c,425,count,horizontal,false);
  return 'Predicted matches   ·   Entangled 100%   ·   Mixture '+mixed;
}

export const quantumStateModels = [
  {id:'wave-packet', file:'intro-quantum-physics', section:'qp-packet', title:'How wide is the wave packet?',
    caption:'One group of identically prepared particles gives positions. A fresh group gives momenta. The strips show individual detections. The bars build toward the Gaussian curves for 2,048 trials per group. Extreme values can fall outside the fixed axes.',
    tryIt:'Double the position spread from 1 to 2 nm. What happens to the width of the momentum curve?',
    label:'Position spread', min:.5, max:4, step:.25, initial:1, format:v=>v+' nm', draw:packet},
  {id:'photon-pairs', file:'intro-quantum-physics', section:'qp-pairs', title:'Do the photons agree?',
    caption:'Both analysers turn together. Each column records a pair of outcomes, one on each side. Both sources give a random 50/50 result locally. Only comparing records reveals how often the two sides agree.',
    tryIt:'Start at 0° and turn both analysers to 45°. Which source still gives perfect agreement?',
    label:'Shared angle from H', min:0, max:90, step:5, initial:45, format:v=>v+'°', draw:pairs},
];
