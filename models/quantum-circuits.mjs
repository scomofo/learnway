import { arrow, dot, glow, gradient, label, line, noise, rect, tau } from './draw.mjs';

const mint = '#71f7db', amber = '#ffc16c', violet = '#c7a3ff', blue = '#7dcaff';
const light = '#f7fbff', muted = '#bccde3', ink = '#081627';
const center = (c,s,x,y,color=light,size=22) => label(c,s,x,y,color,size,'center');
const bits = n => n.toString(2).padStart(2,'0');
// State indices use AB order. A is the high bit. XOR only changes B.
const toggle = n => n ^ (n>>1);

function board(c,accent) {
  rect(c,0,0,960,480,gradient(c,0,0,960,270,accent,'#0b192e','#07121e'));
  for (let x=12;x<960;x+=24) for (let y=12;y<228;y+=24) dot(c,x,y,1.15,'#a7d9ff26');
  rect(c,0,229,960,251,gradient(c,0,229,0,480,'#132940','#081322'));
  line(c,[[0,229],[960,229]],'#698baa7a');
}

function wire(c,start,end,y,head,color) {
  line(c,[[start,y],[end,y]],'#41546e',3);
  line(c,[[start,y],[head,y]],color+'83',4);
  const tail=Math.max(start,head-62);
  line(c,[[tail,y],[head,y]],gradient(c,tail-1,y,head,y,color+'00',color,light),5);
  glow(c,head,y,36,color+'ad');
  dot(c,head,y,6,light);
}

// A filled control and a circled plus are one two-qubit gate.
function gate(c,x,color,signal) {
  const y=87, b=174;
  line(c,[[x,y],[x,b]],color+'2e',15);
  line(c,[[x,y],[x,b]],color,4);
  glow(c,x,y,42,color+'63');
  dot(c,x,y,13,color,'#10233b',2);
  dot(c,x-3,y-3,5,'#ffffff7a');
  glow(c,x,b,46,color+'52');
  dot(c,x,b,23,ink,color,4);
  line(c,[[x-22,b],[x+22,b]],color,3);
  line(c,[[x,b-22],[x,b+22]],color,3);
  if (signal>=0 && signal<=1) {
    const py=y+signal*(b-y);
    glow(c,x,py,43,color);
    dot(c,x,py,6,light);
  }
}

function bit(c,x,y,value,color,active) {
  const on=value==='1';
  if (active) glow(c,x,y,58,color+'9a');
  const surface=on?gradient(c,x-24,y-24,x+30,y+28,light,color,color):ink;
  rect(c,x-26,y-26,52,52,surface,12,active?light:color,active?3:2);
  center(c,value,x,y+1,on?ink:color,32);
}

const steps = [268,548,828];
function cnot(c,p,v) {
  board(c,'#123e49');
  const active=v>=2, path=[v,toggle(v),toggle(toggle(v))];
  const head=steps[0]+560*p;
  const current=Math.round(p*2);
  label(c,'A  ·  Control',32,87,mint,24);
  label(c,'B  ·  Target',32,174,amber,24);
  wire(c,steps[0],steps[2],87,head,mint);
  wire(c,steps[0],steps[2],174,head,amber);

  for (const x of [408,688]) {
    const color=active?amber:muted;
    center(c,'CNOT',x,30,color,20);
    gate(c,x,color,active?(head-x+43)/86:-1);
  }
  for (const [j,x] of steps.entries()) {
    const pair=bits(path[j]);
    center(c,['Input','After one','After two'][j],x,30,j===current?light:muted,23);
    bit(c,x,87,pair[0],mint,j===current);
    bit(c,x,174,pair[1],amber,j===current);
  }

  label(c,'Truth table',32,269,light,24);
  for (const [j,x] of steps.entries()) center(c,['AB','One CNOT','Two CNOTs'][j],x,269,muted,21);
  for (let i=0;i<4;i++) {
    const y=312+i*41, focus=i===v;
    if (focus) {
      rect(c,19,y-19,922,38,'#203f50',10,'#70cfcb',1.5);
      rect(c,21,y-14,4,28,mint,2);
    }
    label(c,i<2?'Keep B':'Flip B',42,y,focus?light:muted,21);
    const row=[i,toggle(i),toggle(toggle(i))];
    for (const [j,x] of steps.entries()) {
      const ab=bits(row[j]);
      center(c,ab[0],x-10,y,focus?mint:muted,25);
      center(c,ab[1],x+10,y,focus?amber:muted,25);
      if (j<2) arrow(c,x+104,y,x+176,y,focus?light:'#597493',2);
    }
  }
  return path.map(bits).join(' → ')+'   ·   '+(active?'B flips twice':'B stays the same');
}

function meter(c,x,y,fired) {
  rect(c,x-34,y-30,68,60,'#10182e',10,blue,2);
  c.beginPath();
  c.arc(x,y+12,21,Math.PI,tau);
  c.strokeStyle=blue;
  c.lineWidth=3;
  c.stroke();
  const dx=fired?15:-15;
  line(c,[[x,y+12],[x+dx,y-18]],light,3);
  dot(c,x,y+12,4,light);
}

// Simulate the joint distribution of (|00⟩ + |11⟩)/√2, sampled in the
// computational basis. A single draw selects the pair. Rewind reuses it.
const outcomes = Array.from({length:200},(_,i)=>noise(120+i)<.5?0:3);
function bell(c,p,shots) {
  board(c,'#352e64');
  // Avoid losing a completed shot when 58% × 100 rounds just below 58.
  const n=Math.floor(p*shots+1e-9), counts=[0,0,0,0];
  for (let i=0;i<n;i++) counts[outcomes[i]]++;
  const last=n?bits(outcomes[n-1]):'··';
  // Show a representative pass rather than flashing the circuit 25 times/s.
  const phase=p===1?1:(p*4)%1;
  const head=116+528*phase;
  for (const [x,s] of [[102,'Start'],[251,'Hadamard'],[447,'CNOT'],[644,'Measure'],[837,'Last shot']]) {
    center(c,s,x,30,muted,21);
  }
  for (const [j,y] of [87,174].entries()) {
    label(c,j?'B':'A',30,y,light,24);
    wire(c,116,644,y,head,violet);
    center(c,'|0⟩',92,y,light,29);
    meter(c,644,y,phase>.92);
    for (const dy of [-4,4]) line(c,[[678,y+dy],[810,y+dy]],blue+'ba',2);
    bit(c,837,y,last[j],last[j]==='1'?amber:mint,n>0);
  }
  glow(c,251,87,59,'#9b6aff7d');
  rect(c,221,57,60,60,gradient(c,221,57,281,117,'#e5d4ff','#af81ff'),10,light,2);
  center(c,'H',251,88,ink,34);
  gate(c,447,violet,(head-402)/90);
  // The two branches are amplitudes until the meters, so no intermediate
  // classical bit values appear on either wire.
  center(c,'AB',63,265,muted,21);
  center(c,'Observed share   ·   '+n+' of '+shots+' shots',383,265,light,22);
  center(c,'Count',731,265,muted,21);
  center(c,'Ideal',871,265,muted,21);
  const x=126,w=512;
  for (let i=0;i<4;i++) {
    const y=310+42*i, color=i===0?mint:i===3?amber:muted;
    center(c,bits(i),63,y,color,24);
    rect(c,x,y-12,w,24,ink,5,'#405372');
    const span=n?w*counts[i]/n:0;
    if (span) {
      rect(c,x,y-11,span,22,gradient(c,x,y,x+span,y,color+'6e',color),4);
      line(c,[[x+span-2,y-9],[x+span-2,y+9]],light,2);
    }
    if (i===0||i===3) line(c,[[x+w/2,y-16],[x+w/2,y+16]],light,2,[3,4]);
    center(c,String(counts[i]),731,y,light,24);
    center(c,i===0||i===3?'50%':'0%',871,y,color,24);
  }
  return n+' shots   ·   00 × '+counts[0]+'   ·   11 × '+counts[3];
}

export const circuitModels = [
  {id:'cnot',file:'intro-quantum-computing',section:'qc-cnot',title:'Can a gate undo itself?',
   caption:'Read AB with the top bit first. The dot marks control A. Each circled plus flips B only when A is 1. Follow the highlighted row from the input through two identical CNOT gates.',
   tryIt:'Start with 10, then try 00. What changes when you switch the control?',
   label:'Input AB',min:0,max:3,step:1,initial:2,format:bits,draw:cnot},
  {id:'bell-circuit',file:'intro-quantum-computing',section:'qc-bell',title:'Two random bits that always match',
   caption:'Each shot starts in |00⟩. H acts on A, then CNOT links the qubits. Read the top bit first. Either bit alone is random, yet the two always match. The dashed marks show the ideal 50% shares. Without CNOT the possible readings would be 00 and 10.',
   tryIt:'Play 10 shots to the end, then increase the sample to 200. Which sample comes closer to a 50/50 split?',
   label:'Simulated shots',min:10,max:200,step:10,initial:100,format:v=>String(v),draw:bell},
];
