import { dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

const white = '#f1f8ff', muted = '#abc5de', zero = '#63efd8', one = '#ffc275';
const violet = '#c8a3ff', sky = '#8acaff';
const radians = degrees => degrees*tau/360;
const chanceOfOne = degrees => degrees===360 ? 0 : Math.sin(radians(degrees)/2)**2;
const percent = p => Number((100*p).toFixed(1))+'%';
const center = (c,s,x,y,color,size) => label(c,s,x,y,color,size,'center');

function bench(c) {
  rect(c,0,0,960,480,gradient(c,0,0,900,480,'#162c46','#071627','#111b34'));
  for (let x=10;x<960;x+=24) for (let y=12;y<480;y+=24) dot(c,x,y,1,'#a1d1ff1c');
}

function arc(c,x,y,r,a,b,ink,width) {
  c.beginPath();
  c.arc(x,y,r,a,b,b<a);
  c.strokeStyle=ink;
  c.lineWidth=width;
  c.stroke();
}

function vector(c,x,y,dx,dy,ink,width=5) {
  const length=Math.hypot(dx,dy);
  if (length<.1) return;
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(dy,dx));
  const head=Math.min(12+width,length*.45);
  line(c,[[0,0],[length-head*.55,0]],ink,width);
  polygon(c,[[length,0],[length-head,head*.52],[length-head*.77,0],[length-head,-head*.52]],ink);
  c.restore();
}

function odds(c,x,y,w,p1) {
  label(c,'P(0)  '+percent(1-p1),x,y,zero,24);
  label(c,'P(1)  '+percent(p1),x+w,y,one,24,'right');
  const a=w*(1-p1), b=w*p1;
  rect(c,x-4,y+20,w+8,29,'#040e1c',5,'#47647e');
  if (a>0) rect(c,x,y+24,a,21,gradient(c,0,y+24,0,y+45,zero,'#39c6be'));
  if (b>0) rect(c,x+a,y+24,b,21,gradient(c,0,y+24,0,y+45,one,'#ed8957'));
  if (a>0 && b>0) line(c,[[x+a,y+23],[x+a,y+46]],'#091727',2);
}

// Orthographic view of the x-z meridian. The relative height down the
// diameter is (1 − cos θ)/2, exactly the probability of measuring 1.
function meridian(c,degrees) {
  const x=207, y=235, r=151, angle=radians(degrees);
  const dx=r*Math.sin(angle), dy=-r*Math.cos(angle);
  glow(c,x,y,232,'#4797d956');
  const glass=c.createRadialGradient(x-56,y-80,9,x,y,r);
  for (const [stop,color] of [[0,'#376996'],[.48,'#174163'],[.86,'#0b213f'],[1,'#1c5278']]) {
    glass.addColorStop(stop,color);
  }
  dot(c,x,y,r,glass,'#93c9fa',2);
  for (let i=1;i<6;i++) {
    const a=i*tau/12, w=r*Math.sin(a), h=r*Math.cos(a);
    line(c,[[x-w,y+h],[x+w,y+h]],i===3?'#b5defe9e':'#83b5e23f',1.5);
    if (i<3) {
      c.beginPath();
      c.ellipse(x,y,h,r,0,0,tau);
      c.strokeStyle='#a9d7ff70';
      c.lineWidth=1.5;
      c.stroke();
    }
  }
  for (let i=0;i<=36;i++) {
    const a=i*tau/72;
    const at=d=>[x+d*Math.sin(a),y-d*Math.cos(a)];
    line(c,[at(r+4),at(r+(i%6?9:15))],muted,i%6?1:2);
  }
  line(c,[[x,y-r],[x,y+r]],'#ccebffac',2,[6,6]);
  arc(c,x,y,r,-tau/4,angle-tau/4,violet,4);
  arc(c,x,y,51,-tau/4,angle-tau/4,'#faf0ff',3);
  const gauge=430;
  rect(c,gauge-14,y-r-5,28,2*r+10,'#071322',6,'#436481',1.5);
  rect(c,gauge-9,y-r,18,r+dy,one);
  rect(c,gauge-9,y+dy,18,r-dy,zero);
  line(c,[[x+dx,y+dy],[gauge-14,y+dy]],'#f1eeffca',2,[5,6]);
  line(c,[[gauge-16,y+dy],[gauge+16,y+dy]],white,5);
  vector(c,x,y,dx,dy,violet,7);
  dot(c,x,y,7,white);
  glow(c,x+dx,y+dy,36,'#ebbaffdf');
  dot(c,x+dx,y+dy,5,white);
  center(c,'|0⟩',x,41,zero,29);
  center(c,'|1⟩',x,429,one,29);
  center(c,'P(1)',gauge,45,one,23);
  center(c,percent((1+dy/r)/2),gauge,429,one,24);
  label(c,'θ = '+degrees+'°',26,42,white,24);
}

// Seeded simulator draws serve only to replay the same shot sequence on seek.
// Each trial starts with a fresh preparation, never a second read of a collapsed state.
const samples = Array.from({length:100},(_,i)=>noise(736+i));
function qubit(c,p,degrees) {
  const p1=chanceOfOne(degrees);
  const count=Math.round(p*samples.length);
  bench(c);
  meridian(c,degrees);
  rect(c,507,24,430,431,'#101f33',18,'#385270',2);
  label(c,'Prediction',533,60,white,25);
  odds(c,533,105,378,p1);
  line(c,[[533,178],[911,178]],'#385270',2);
  label(c,'Fresh shots',533,212,white,25);
  label(c,count+' / 100',911,212,muted,24,'right');
  rect(c,526,238,392,126,'#040f1f',9,'#35516d');
  let ones=0;
  for (let i=0;i<samples.length;i++) {
    const x=541+(i%20)*19, y=253+Math.floor(i/20)*24;
    if (i>=count) { dot(c,x,y,3,'#263d56'); continue; }
    const bit=samples[i]<p1;
    if (bit) ones++;
    if (i===count-1) {
      glow(c,x,y,19,(bit?one:zero)+'b6');
      rect(c,x-8,y-10,16,20,null,4,white,1);
    }
    if (bit) line(c,[[x,y-5],[x,y+5]],one,4);
    else dot(c,x,y,5,null,zero,3);
  }
  label(c,'Zeros   '+(count-ones),533,408,zero,25);
  label(c,'Ones   '+ones,911,408,one,25,'right');
  return 'P(1) = '+percent(p1)+' · '+(count ? ones+(ones===1?' one':' ones')+' in '+count+(count===1?' shot':' shots') : 'Ready for 100 shots');
}

function circuit(c,p,degrees) {
  rect(c,24,16,912,88,'#0b182b',15,'#3b5976',1.5);
  const start=99,end=859,x=start+(end-start)*p;
  line(c,[[start,60],[end,60]],'#415e80',4);
  line(c,[[start,60],[x,60]],sky,4);
  center(c,'|0⟩',67,58,white,30);
  for (const [u,w,name,ink] of [[232,65,'H',violet],[457,162,'φ = '+degrees+'°',one],[685,65,'H',violet],[859,78,'',zero]]) {
    if (x>=u-w/2) glow(c,u,60,57,ink+'a0');
    rect(c,u-w/2,31,w,58,gradient(c,0,31,0,89,'#304568','#142139'),11,ink,2);
    if (name) center(c,name,u,59,ink,26);
    else {
      arc(c,u,71,20,Math.PI,tau,zero,3);
      line(c,[[u,71],[u+14,43]],white,3);
      dot(c,u,71,4,white);
    }
  }
  glow(c,x,93,19,'#90ddffda');
  // Cursor runs under the wire so that no gate label is obscured.
  polygon(c,[[x,90],[x-8,100],[x+8,100]],white);
}

// The two contributions to amplitude 0 have length 1/2, including the
// 1/√2 from each H. Place them head to tail on the complex plane.
function addition(c,p,degrees,p0) {
  const x=243, y=291, r=107, a=radians(degrees);
  const dx=r*Math.cos(a), dy=-r*Math.sin(a);
  const tipX=x+dx,tipY=y+dy;
  center(c,'Amplitude for 0',x,140,white,24);
  glow(c,x,y,158,'#8e72ff4d');
  dot(c,x,y,r,'#101e33','#708da9',1.5);
  for (let i=0;i<24;i++) {
    const v=i*tau/24;
    const at=d=>[x+d*Math.cos(v),y+d*Math.sin(v)];
    line(c,[at(r+3),at(r+(i%6?8:14))],muted,i%6?1:2);
  }
  line(c,[[x-r-24,y],[x+r+24,y]],'#92b9da80',1,[4,5]);
  line(c,[[x,y-r-11],[x,y+r+11]],'#92b9da80',1,[4,5]);
  // Show the chosen rotation as the circuit passes the phase gate.
  const sweep=Math.max(0,Math.min(1,(p-.32)/.3));
  arc(c,x,y,r,0,-a,one+'69',3);
  arc(c,x,y,r,0,-a*sweep,one,3);
  if (sweep>0 && sweep<1) dot(c,x+r*Math.cos(a*sweep),y-r*Math.sin(a*sweep),6,white);
  const flat=degrees%180===0;
  if (!flat) polygon(c,[[x-r,y],[x,y],[tipX,tipY]],zero+'1e');
  // At multiples of 180° the vectors are collinear. Separate their strokes
  // vertically with short registration marks at the shared coordinates.
  if (flat) {
    for (const u of [x-r,x,x+r]) line(c,[[u,y-23],[u,y+23]],muted,1,[3,4]);
  }
  const shift=flat?12:0;
  vector(c,x-r,y-shift,r,0,violet,5);
  const first=Math.max(0,Math.min(1,(p-.14)/.17));
  if (first>0 && first<1) {
    glow(c,x-r+r*first,y-shift,21,violet);
    dot(c,x-r+r*first,y-shift,5,white);
  }
  vector(c,x,y+(degrees===180?shift:-shift),dx,dy,one,5);
  if (p0>1e-10) {
    const alpha=Math.max(0,Math.min(1,(p-.73)/.24));
    const offset=flat?shift:0;
    vector(c,x-r,y+offset,r+dx,dy,zero,4+alpha*2);
    glow(c,tipX,tipY+offset,22+14*alpha,zero+'a0');
    if (alpha>0 && alpha<1) {
      const u=x-r+(r+dx)*alpha, v=y+offset+dy*alpha;
      glow(c,u,v,22,zero);
      dot(c,u,v,5,white);
    }
  } else {
    dot(c,x-r,y,8,'#0c1930',zero,3);
  }
  dot(c,x-r,y,3,white);
  center(c,'½',81,448,violet,26);
  center(c,'+',128,448,muted,23);
  center(c,'½ at '+degrees+'°',213,448,one,23);
  center(c,'=',303,448,muted,23);
  center(c,'sum',369,448,zero,23);
}

function phase(c,p,degrees) {
  const p1=chanceOfOne(degrees);
  bench(c);
  circuit(c,p,degrees);
  addition(c,p,degrees,1-p1);
  line(c,[[456,126],[456,455]],'#779fc353',1.5);
  label(c,'Before the final H',496,145,muted,23);
  odds(c,496,189,416,.5);
  label(c,'After the final H',496,285,white,25);
  odds(c,496,329,416,p1);
  center(c,'P(0) = cos²(φ/2)',704,413,zero,24);
  const note = p<.14 ? 'Start with |0⟩.' : p<.38 ? 'The first H gives equal odds.'
    : p<.73 ? 'Phase leaves the odds equal.'
    : degrees===180 ? 'The arrows cancel.' : degrees%360===0 ? 'The arrows line up.'
    : 'Square the length of the sum.';
  center(c,note,704,451,muted,20);
  return 'P(0) = '+percent(1-p1)+' · P(1) = '+percent(p1);
}

export const qubitModels = [
  {id:'qubit',file:'intro-quantum-computing',section:'qc-qubit',title:'Prepare a qubit and count the results',
   caption:'A rotation about the y axis tips the arrow by θ from |0⟩. The amber part of the scale gives P(1) = sin²(θ/2). The arrow carries no hidden 0 or 1. Each shot starts fresh. Replay uses the same simulated sample.',
   tryIt:'Set θ to 60°. How many of the 100 shots give a 1?',label:'Bloch angle θ',
   min:0,max:180,step:10,initial:60,format:v=>v+'°',draw:qubit},
  {id:'phase-gates',file:'intro-quantum-computing',section:'qc-phase',title:'Turn phase into a measurement',
   caption:'The first H gives equal odds. Phase turns the amber arrow. The final H adds two arrows of length ½ for outcome 0. Square the length of the turquoise sum to find P(0).',
   tryIt:'Compare 0° with 180°. At which angle do the two arrows cancel?',label:'Phase φ',
   min:0,max:360,step:15,initial:90,format:v=>v+'°',draw:phase},
];
