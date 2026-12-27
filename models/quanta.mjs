import { arrow, dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

const hc = 1240;  // eV nm
const work = 2.30;  // eV
const silver = '#a6c3d9', ice = '#edfbff', gold = '#ffd78e', cyan = '#6df6e2';

// Display colours only. The violet end includes near UV, which the eye cannot see.
const colours = [
  [350,'#835dd2'], [400,'#ae80ff'], [440,'#708eff'], [485,'#4be4ff'],
  [530,'#4cf0a3'], [570,'#f7ee79'], [595,'#ffb955'], [655,'#ff525c'], [750,'#b63156'],
];
function hue(wavelength) {
  for (let i = 1; i < colours.length; i++) {
    const [end,b] = colours[i], [start,a] = colours[i-1];
    if (wavelength > end) continue;
    const f = (wavelength-start)/(end-start);
    return '#' + [1,3,5].map(j => {
      const channel = s => parseInt(s.slice(j,j+2),16);
      return Math.round(channel(a)*(1-f)+channel(b)*f).toString(16).padStart(2,'0');
    }).join('');
  }
}

function chamber(c) {
  rect(c,0,0,960,480,gradient(c,0,0,840,350,'#16354d','#0b1830','#061120'));
  for (let i=0; i<100; i++) dot(c,noise(i)*960,noise(i+170)*338,noise(i+320)*1.3,'#dcf3ff36');
  rect(c,0,340,960,140,gradient(c,0,340,0,480,'#19384c','#0c192b','#112136'));
  line(c,[[0,340],[960,340]],'#7fb5c8a8');
  for (let x=18;x<960;x+=924) {
    dot(c,x,357,6,'#07101a','#436179');
    line(c,[[x-2,359],[x+2,355]],'#8193ae');
  }
}

// A calibrated strip, shared by the incident-light dial and the emission spectrum.
function scale(c, min, max, emission) {
  const x = w => 58+844*(w-min)/(max-min);
  const rainbow = c.createLinearGradient(58,0,902,0);
  for (let w=min; w<=max; w+=5) rainbow.addColorStop((w-min)/(max-min),hue(w));
  rect(c,47,386,866,39,'#030b18',8,'#496781',1.5);
  c.save();
  c.globalAlpha = emission ? .17 : .96;
  rect(c,58,393,844,25,rainbow,2);
  c.restore();
  for (let w=min;w<=max;w+=10) {
    const major = (w-min)%100 === 0 || w===max;
    line(c,[[x(w),426],[x(w),major?437:431]],silver,major?2:1);
    if (major) label(c,w+(w===max?' nm':''),x(w),454,silver,20,'center');
  }
  return x;
}

// Tapered wave packet. Its size and travel time are illustrative.
function packet(c, x, y, w, color, angle=0) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  const points = Array.from({length:97},(_,i) => {
    const u = i/96 - .5;
    return [106*u, Math.sin(tau*u*1400/w)*Math.cos(Math.PI*u)**2*24];
  });
  glow(c,0,0,65,color+'a0');
  line(c,points,color+'44',14);
  line(c,points,color,7);
  line(c,points,ice,2.5);
  c.restore();
}

// A turned metal barrel, drawn along the local x-axis.
function barrel(c,x,y,angle,color) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  for (const [a,b,r,metal] of [[-201,120,55,false],[-107,17,58,true],[-90,54,47,false],[-39,26,36,false],[-15,18,41,true]]) {
    const palette = metal ? ['#a46a45','#fce0a1','#b97447','#523132','#b9704b']
      : ['#425f70','#8caabd','#374e6a','#111d32','#243245'];
    rect(c,a,-r,b,r*2,gradient(c,0,-r,0,r,...palette),5,'#051329',2);
  }
  for (let i=0; i<6; i++) line(c,[[-83+i*8,-39],[-83+i*8,39]],'#07131e9f',4);
  c.scale(.32,1);
  dot(c,6,0,39,'#0c182a',gold,3);
  dot(c,8,0,29,gradient(c,0,-24,0,24,color,'#20334b',color),silver,2);
  glow(c,10,0,30,color);
  c.restore();
}

function photoelectric(c,p,w) {
  const E = hc/w, K = E-work, color = hue(w);
  chamber(c);
  // Keep the distinction between the work function and 540 nm light visible.
  const digits = Math.abs(K)<.005 ? 3 : 2;
  // Light source and a polished plate resting on an insulated mount.
  const angle = Math.atan2(178,282);
  glow(c,283,192,300,color+'37');
  polygon(c,[[122,82],[97,127],[399,296],[429,269]],color+'2a');
  const entry = [115,103], hit = [397,281];
  line(c,[entry,hit],color+'38',15);
  barrel(c,...entry,angle,color);
  label(c,w+' nm',225,59,ice,32);
  label(c,'Incident light',225,96,silver,21);
  rect(c,260,308,274,32,'#102236',4,'#64788b');
  for (let i=0;i<4;i++) rect(c,279+62*i,311,48,28,'#060e1b',3);
  polygon(c,[[254,258],[536,258],[580,296],[218,296]],
    gradient(c,252,265,535,299,'#607683','#eff7fc','#a2bbd1','#60758b','#b1c6d2'),ice);
  for (let i=0;i<10;i++) line(c,[[246-i*2,270+i*2],[550+i*2,270+i*2]],'#ecfbff66',1);
  rect(c,218,296,362,18,gradient(c,218,300,580,300,'#344053','#6a8499','#263953','#90a3b2'));
  label(c,'Metal',205,305,silver,22,'right');

  line(c,[entry,hit],color+'cc',3);
  glow(c,...hit,39,color+'bc');
  if (K>0) {
    label(c,'Electron',516,34,cyan,21,'center');
    line(c,[hit,[536,60]],cyan+'60',2,[5,8]);
  }
  // Successive absorption events. Only the upper limit of the electron speed is shown.
  for (let i=0; i<7; i++) {
    const t = p*5+1.75-i;
    if (t<0 || t>=2.2) continue;
    const [x,y] = hit;
    if (t<1.42) {
      const f = t/1.42;
      c.save();
      c.globalAlpha = Math.min(1,f*6,(1-f)*9);
      packet(c,entry[0]+(x-entry[0])*f,entry[1]+(y-entry[1])*f,w,color,angle);
      c.restore();
    } else {
      const age = t-1.42, travel = age*Math.sqrt(Math.max(0,K)/.8);
      if (age<.26) glow(c,x,y,68*(1-age/.26),color);
      if (K>0) {
        c.save();
        c.globalAlpha=Math.min(1,(.78-age)*8);
        const ex=x+147*travel, ey=y-234*travel;
        const tail = Math.min(travel,.19);
        line(c,[[ex-147*tail,ey+234*tail],[ex,ey]],cyan+'77',6);
        glow(c,ex,ey,41,cyan);
        dot(c,ex,ey,13,cyan,ice,2);
        line(c,[[ex-6,ey],[ex+6,ey]],'#102e44',3);
        c.restore();
      }
    }
  }

  // Length represents energy. The white marker stays at the work function.
  rect(c,611,24,323,291,'#0c2033',18,'#3a5771',2);
  label(c,'One photon',635,57,silver,22);
  label(c,E.toFixed(digits)+' eV',635,99,ice,36);
  rect(c,636,135,272,24,'#030d1c',4);
  rect(c,636,135,74*Math.min(E,work),24,gold,3);
  if (K>0) rect(c,636+74*work,135,74*K,24,cyan,2);
  const threshold = 636+74*work;
  line(c,[[threshold,126],[threshold,169]],ice,3);
  label(c,'Escape cost',635,193,gold,20);
  label(c,'2.30 eV',910,193,gold,20,'right');
  line(c,[[635,217],[909,217]],'#36546d',1.5);
  label(c,K>0?'Max. kinetic energy':'No emission',635,243,K>0?cyan:ice,21);
  label(c,K>0?K.toFixed(2)+' eV':(-K).toFixed(digits)+' eV short',635,282,K>0?cyan:gold,29);

  const x = scale(c,350,750,false);
  label(c,'Emission possible',60,364,cyan,21);
  label(c,'Cutoff ≈ 539 nm',x(hc/work),364,ice,21,'center');
  label(c,'No emission',902,364,silver,21,'right');
  line(c,[[x(hc/work),380],[x(hc/work),422]],ice,3,[5,4]);
  dot(c,x(w),405,13,'#091424',ice,4);
  dot(c,x(w),405,8,color);
  return E.toFixed(digits)+' eV photon · '+(K>0?K.toFixed(2)+' eV max':'no emission');
}

const energy = n => -13.6/(n*n);
const wavelength = n => hc/(energy(n)-energy(2));
function hydrogen(c,p,n) {
  const gap = energy(n)-energy(2), w = wavelength(n), color = hue(w);
  const level = k => 13-86*energy(k);
  chamber(c);
  glow(c,520,272,271,color+'35');
  // True spacing for the selected part of hydrogen's energy ladder.
  for (let k=6;k>=2;k--) {
    const y = level(k), textY = [0,0,y,177,126,82,38][k];
    const ink = k===n ? gold : k===2 ? cyan : silver;
    label(c,'n = '+k,29,textY,ink,23);
    line(c,[[105,textY],[121,textY],[149,y],[160,y]],ink,1.6);
    line(c,[[160,y],[395,y]],ink,k===n||k===2?5:2);
  }
  const y0 = level(n), y2 = level(2);
  // Only the arrow grows. The moving light is a photon, never an electron
  // at an intermediate (forbidden) energy.
  const drop = Math.min(1,p/.28);
  arrow(c,264,y0+7,264,y2-10,'#435667',3);
  if (drop>.06) arrow(c,264,y0+7,264,y0+7+drop*(y2-y0-17),gold,5);
  glow(c,264,p<.28?y0:y2,46,p<.28?gold:cyan);
  dot(c,264,p<.28?y0:y2,9,ice);
  label(c,'−3.40 eV',232,278,cyan,20,'right');
  label(c,energy(n).toFixed(2).replace('-','−')+' eV',415,y0,gold,22);

  rect(c,599,25,325,138,'#0c2033',16,'#3a5771',2);
  label(c,'Hydrogen',623,57,silver,22);
  label(c,'n = '+n+' → 2',900,57,gold,23,'right');
  label(c,'Photon',623,111,ice,26);
  label(c,Math.round(w)+' nm',900,111,color,31,'right');
  label(c,'Energy gap',311,205,silver,19);
  label(c,gap.toFixed(2)+' eV',311,236,ice,26);
  // A spectroscope receives light from the transition.
  rect(c,858,276,48,64,gradient(c,858,0,906,0,'#334354','#92afbf','#182539'),4);
  barrel(c,769,252,Math.PI,color);
  label(c,'Spectroscope',820,180,silver,18,'center');
  const f = Math.max(0,Math.min(1,(p-.28)/.56));
  const x0=280, x1=765;
  const beam = [[x0,y2-5],[x1,252]];
  line(c,beam,color+'56',2,[5,8]);
  if (p>=.28 && p<.84) {
    c.save();
    c.globalAlpha=Math.min(1,f*12,(1-f)*12);
    packet(c,x0+(x1-x0)*f,(y2-5)*(1-f)+252*f,w,color,Math.atan2(257-y2,x1-x0));
    c.restore();
  }
  const arrival = Math.max(0, Math.min(1,(p-.80)/.12));
  if (arrival) glow(c,769,252,60*arrival,color+'da');
  const x = scale(c,400,700,true);
  label(c,'Wavelength',59,364,silver,21);
  label(c,'Balmer series',901,364,silver,21,'right');
  for (let k=3;k<=6;k++) {
    const mark=x(wavelength(k));
    if (k!==n) line(c,[[mark,394],[mark,417]],'#afcce69a',2);
    else {
      glow(c,mark,405,24+40*arrival,color);
      line(c,[[mark,390],[mark,421]],color,10);
      line(c,[[mark,390],[mark,421]],ice,1+4*arrival);
      polygon(c,[[mark-7,375],[mark+7,375],[mark,385]],ice);
    }
  }
  return gap.toFixed(2)+' eV · '+Math.round(w)+' nm';
}

export const quantaModels = [
  {id:'photoelectric',file:'intro-quantum-physics',section:'qp-photo',title:'When can light free an electron?',
   caption:'Each pulse represents one photon. An electron needs 2.30 eV to escape this metal. The fastest electrons carry away the rest as kinetic energy. Near-ultraviolet light appears violet here.',
   tryIt:'Try 650 nm, then shorten the wavelength until electrons escape.',label:'Light wavelength',
   min:350,max:750,step:10,initial:400,format:v=>v+' nm',draw:photoelectric},
  {id:'hydrogen',file:'intro-quantum-physics',section:'qp-atom',title:'Read the colours of hydrogen',
   caption:'The arrow shows the energy lost in a single transition to n = 2. One photon carries that energy to the spectroscope. The faint marks locate the other three lines for comparison. Timing is illustrative.',
   tryIt:'Start at n = 3, then try n = 4. Which transition gives the shorter wavelength?',label:'Starting level',
   min:3,max:6,step:1,initial:3,format:v=>'n = '+v,draw:hydrogen},
];
