import { arrow, dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

const gold = '#ffd58b', blue = '#7ee7ff', white = '#f4f7ff';
function sky(c) {
  rect(c,0,0,960,480,gradient(c,0,0,960,480,'#070917','#17162c','#020713'));
  glow(c,150,350,460,'#4450bc4d');
  glow(c,800,80,360,'#6a28735a');
  for (let i=0; i<410; i++) {
    const x=noise(i)*960, y=noise(i+430)*480;
    dot(c,x,y,.3+noise(i+805)**6*1.6,i%3?'#daedffc9':'#a3a7f69e');
    if (i%41===0) {
      glow(c,x,y,14,'#8dceff7a');
      line(c,[[x-5,y],[x+5,y]],'#beeaffb0',1);
      line(c,[[x,y-6],[x,y+6]],'#beeaffb0',1);
    }
  }
}

function disk(c,p,loss) {
  sky(c);
  c.save();
  c.translate(473,240);
  c.rotate(-.19);
  c.scale(1,.44);
  const gas=c.createRadialGradient(0,0,64,0,0,445);
  ['#fff2c2','#ff9a45','#b5421a','#802644af','#ff5c0900'].forEach((v,i)=>gas.addColorStop(i/4,v));
  dot(c,0,0,445,gas);
  c.globalCompositeOperation='lighter';
  // Differential rotation of separate circular annuli, with fixed texture for seeking.
  for(let i=0;i<630;i++) {
    const r=78+noise(i)**1.5*340;
    const angle=noise(i+650)*tau-p*5*(210/r)**1.5;
    c.beginPath();
    c.arc(0,0,r,angle,angle+.04+noise(i+918)*.9);
    c.lineWidth=.6+noise(i+1830)*3;
    c.strokeStyle=r<225 ? '#ff92402e' : i%2 ? '#ff934f25' : '#c381b12c';
    c.stroke();
  }
  c.globalCompositeOperation='source-over';
  // In a circular Newtonian orbit, specific angular momentum is proportional to √r.
  // Linear loss in this toy model gives r ∝ (1 − loss·t)² and angular rate ∝ r^(-3/2).
  const k=loss/100;
  const parcel=t=>{
    const a=.2-3.7*(k ? ((1-k*t)**-2-1)/(2*k) : t);
    const r=365*(1-k*t)**2;
    return [r*Math.cos(a),r*Math.sin(a)];
  };
  const track=Array.from({length:180},(_,i)=>parcel(i/179));
  line(c,track,'#03192fbb',8);
  line(c,track,blue,3,[9,8]);
  line(c,Array.from({length:150},(_,i)=>parcel(i*p/149)),blue,5);
  const [x,y]=parcel(p);
  c.restore();
  const px=473+x*Math.cos(.19)+y*.44*Math.sin(.19), py=240-x*Math.sin(.19)+y*.44*Math.cos(.19);
  glow(c,473,240,125,'#ff87398a');
  dot(c,473,240,54,'#050410','#fff0b2',3);
  dot(c,473,240,59,null,'#ff8e3a9a',4);
  glow(c,px,py,35,'#14eeff');
  dot(c,px,py,10,white,'#04586f',3);
  label(c,'Gas moves inward',34,42,blue,25);
  label(c,'Angular momentum moves outward',924,439,gold,22,'right');
  arrow(c,629,281,840,379,'#182034',9);
  arrow(c,629,281,840,379,gold,4);
  return 'Gas radius  ' + Math.round(100*(1-k*p)**2) + '% of starting radius';
}

// Solve Kepler's equation in eccentric anomaly for uniformly sampled time.
export function orbitAt(years,period) {
  const M=tau*years/period, e=.8;
  let E=M;
  for(let i=0;i<8;i++) E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  return [452+280*Math.cos(E),238-280*Math.sqrt(1-e*e)*Math.sin(E)];
}
function orbit(c,p,period) {
  sky(c);
  const focus=452+280*.8;
  const [x,y]=orbitAt(16*p,period);
  const path=Array.from({length:181},(_,i)=>orbitAt(period*i/180,period));
  line(c,path,'#89b9eb98',2);
  for(let i=0;i<period;i++) dot(c,...orbitAt(i,period),3.2,'#cedffa');
  line(c,[[focus,238],[x,y]],'#fecb71',2,[6,6]);
  glow(c,focus,238,45,'#f88448cf');
  dot(c,focus,238,14,'#090711',gold,2);
  line(c,[[172,238],[452,238]],blue,2);
  for(const xx of [172,452]) line(c,[[xx,229],[xx,247]],blue);
  label(c,'1,000 AU',312,211,blue,22,'center');
  label(c,'Semimajor axis',312,266,white,18,'center',500);
  for(let i=35;i>0;i--) dot(c,...orbitAt(16*p-period*i/480,period),6-.11*i,'#58daff55');
  glow(c,x,y,45,'#5edfff');
  dot(c,x,y,9,white);
  label(c,'Year '+(16*p).toFixed(1),34,38,white,26);
  label(c,'•  One year apart',34,443,'#d4e5fa',20);
  label(c,'Central mass',924,442,gold,20,'right');
  line(c,[[762,441],[focus,389],[focus,257]],gold,1.5);
  return 'Inferred mass  '+(1000/period**2).toFixed(2)+' million Suns';
}

function planet(c,x,y,r) {
  c.save();
  c.translate(x,y);
  glow(c,0,0,r*1.26,'#50e2ffb0');
  const ocean=c.createRadialGradient(-.7*r,-.45*r,2,0,0,r*1.14);
  ['#75dee9','#2665a2','#112753','#070b20'].forEach((color,i)=>ocean.addColorStop(i/3,color));
  dot(c,0,0,r,ocean,'#73cfff',2);
  c.clip();
  for(let i=0;i<38;i++){
    const yy=(noise(i)-.5)*r*2,xx=(noise(i+198)-.6)*r*2;
    const points=[];
    for(let j=0;j<14;j++) points.push([xx+r*j/23,yy+r*(noise(15*i+j)*.06+Math.sin(j*.3+i)*.05)]);
    line(c,points,i%4?'#c5fff93c':'#80e5b149',r*noise(i+17)*.09);
  }
  rect(c,-r,-r,r*2,r*2,gradient(c,-r,0,r*.6,r*.28,'#00041500','#05102520','#03091ce8'));
  c.restore();
}

function satellite(c,x,y,a) {
  c.save();
  c.translate(x,y);
  c.rotate(a);
  line(c,[[-52,0],[52,0]],white,5);
  for(const dx of [-60,19]){
    rect(c,dx,-14,41,28,'#204b96',1,'#a9d6ff',2);
    for(let j=1;j<5;j++) line(c,[[dx+j*8,-13],[dx+j*8,13]],'#9de7ffae',1);
    line(c,[[dx,0],[dx+41,0]],'#b5ddff',1);
  }
  rect(c,-12,-19,24,38,gradient(c,-12,0,12,0,'#c08a30','#fff5ca','#bf7834'),3,'#ffeda8',2);
  dot(c,0,-18,5,'#0c213f',white);
  c.restore();
}

function eclipse(c,p,load) {
  sky(c);
  const x=354,y=240,r=181,half=Math.PI*35/90, radius=r*Math.sin(half);
  const a=-half+tau*p;
  glow(c,-26,240,312,'#ff903eab');
  dot(c,-58,240,100,'#fff0b9');
  for(let i=0;i<5;i++) arrow(c,61,124+i*58,134,124+i*58,gold,2);
  rect(c,x,y-radius,606,radius*2,gradient(c,x,0,960,0,'#01030d','#020614ae'));
  planet(c,x,y,radius);
  dot(c,x,y,r,null,'#84bae6',2);
  c.beginPath(); c.arc(x,y,r,-half,half); c.strokeStyle=gold; c.lineWidth=5; c.stroke();
  satellite(c,x+r*Math.cos(a),y+r*Math.sin(a),a+Math.PI/2);
  const minutes=90*p, demand=load*35/60;
  const energy=Math.max(0,Math.min(24,24-load*Math.min(minutes,35)/60+Math.max(0,minutes-35)*(75-load)/60));
  label(c, minutes<35?'In Earth’s shadow':'Sunlit charging',635,116,minutes<35?gold:blue,25);
  label(c,'Minute '+minutes.toFixed(0)+' of 90',635,154,'#bccbe6',20);
  rect(c,636,199,246,74,'#14213a',10,'#91c6e4',3);
  rect(c,882,219,10,34,'#91c6e4',4);
  for(let i=0;i<12;i++){
    const f=Math.max(0,Math.min(1,energy/2-i));
    if(f)rect(c,644+i*19.4,207,16*f,58,energy<5?'#ff9074':'#67e5bc',3);
  }
  label(c,energy.toFixed(1)+' Wh available',635,312,white,24);
  label(c,'35 min eclipse  /  55 min sun',635,364,'#b3c2e5',18);
  return 'Eclipse margin  '+(24-demand).toFixed(1)+' Wh';
}

function burn(c,p,ratio) {
  sky(c);
  planet(c,199,945,620);
  const mass=ratio-(ratio-1)*p;
  const dv=3000*Math.log(ratio/mass);
  const x=418+180*p*p;
  c.save(); c.translate(x,205); c.rotate(-.14);
  // Expansion plume behind the bell and a transparent tank section.
  if(p<1) {
    const pulse=1+.07*Math.sin(117*p);
    c.save(); c.scale(pulse,1);
    glow(c,-207,0,130,'#507aff90');
    for(let i=0;i<120;i++){
      const t=(noise(i)+4*p)%1, yy=(noise(i+234)-.5)*(35+62*t);
      line(c,[[-141-t*224,yy],[-179-t*224,yy*1.2]],i%3?'#9eacfd72':'#ffb453b3',2);
    }
    for(let i=0;i<4;i++) polygon(c,[[-153,-24+i*5],[-378+i*45,0],[-153,24-i*5]],['#5ea9ffaa','#7ad4ff','#ffe496','#fff6e4'][i]);
    c.restore();
  }
  const metal=gradient(c,0,-43,0,43,'#8da4bd','#fbffff','#acc0da','#375273','#142441');
  polygon(c,[[-130,-14],[-162,-29],[-162,29],[-130,14]],metal);
  for(const side of [-1,1]) polygon(c,[[-139,side*78],[-77,side*35],[-128,side*26]],'#ff6954','#ff9972',2);
  rect(c,-137,-41,258,82,metal,12);
  polygon(c,[[110,-41],[143,-39],[180,-28],[234,0],[180,28],[143,39],[110,41]],metal);
  polygon(c,[[175,-30],[234,0],[175,30]],gradient(c,0,-31,0,31,'#ffae77','#fc6047','#9e2f29'));
  dot(c,134,-4,17,'#0a1937',white,4);
  dot(c,130,-9,7,'#7ad3ff');
  for(const dx of [-123,94]) rect(c,dx,-41,10,82,'#162b43');
  rect(c,-100,-26,180,52,'#061625',8,'#8797ae',3);
  rect(c,-96,-22,172*(1-p),44,gradient(c,0,-22,0,22,'#58ccff','#b7ffff','#169ce2'),4);
  for(let i=1;i<10;i++) line(c,[[-96+i*17.2,-22],[-96+i*17.2,-12]],'#344768');
  c.restore();
  label(c,'Ideal burn',36,44,white,28);
  label(c,'Exhaust speed  3,000 m/s',924,44,blue,22,'right');
  label(c,'Propellant left',918,365,'#b7c9e4',21,'right');
  label(c,Math.round(100*(1-p))+'%',920,414,white,42,'right');
  return 'Velocity change  '+Math.round(dv).toLocaleString('en-US')+' m/s';
}

export const spaceModels=[
  {id:'accretion',file:'black-holes',section:'bh-accretion', title:'Inside an accretion disk',
   caption:'Trace a glowing parcel as it loses angular momentum. In this simplified disk, inner orbits turn faster. Colors are illustrative and light bending is omitted.',
   tryIt:'Set the loss to zero. Does the parcel still spiral inward?', label:'Angular momentum lost',
   min:0,max:50,step:5,initial:45,format:v=>v+'%',draw:disk},
  {id:'kepler',file:'black-holes',section:'bh-orbits',title:'Weigh an invisible mass',
   caption:'The orbit spans 1,000 AU from center to tip. The star moves fastest near the occupied focus. The clock spans 16 years in every run.',
   tryIt:'Double the orbital period. How does the inferred mass change?',label:'Orbital period',
   min:8,max:32,step:1,initial:16,format:v=>v+' yr',draw:orbit},
  {id:'burn',file:'intro-rocket-science',section:'mass',title:'Spend propellant, gain speed',
   caption:'The tank drains at a constant rate while the lighter rocket gains speed more quickly. Velocity follows the ideal rocket equation. Travel distances are schematic.',
   tryIt:'Seek to the end. Compare mass ratios of 2 and 4.',label:'Initial / final mass',
   min:1.2,max:5,step:.1,initial:2,format:v=>v.toFixed(1)+'×',draw:burn},
  {id:'eclipse',file:'spacecraft-systems',section:'space-power',title:'Power through an eclipse',
   caption:'The spacecraft starts with 24 Wh usable. In shadow its array produces nothing. In sunlight a 75 W array runs the load and recharges the battery, up to capacity.',
   tryIt:'How much load leaves less than 1 Wh at sunrise?',label:'Constant load',
   min:10,max:41,step:1,initial:30,format:v=>v+' W',draw:eclipse},
];
