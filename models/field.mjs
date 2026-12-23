import { arrow, dot, glow, gradient, label, line, noise, polygon, rect } from './draw.mjs';

const white = '#f4fcff', gold = '#ffce75', mint = '#62f4df', ink = '#071925';

// A local survey plan. Each square in the foreground is one metre across.
function surveyMap(c, x, y, scale) {
  rect(c, 0, 0, 960, 480, gradient(c, 0, 0, 775, 480, '#184942', '#0b2433', '#173d40'));
  // Topographic contours and the banks of a stream along the west edge.
  for (let i = -8; i < 35; i++) {
    const path = [];
    for (let j = -1; j <= 65; j++) {
      const u = j * 15, h = i * 19;
      path.push([u, h + 34 * Math.sin(u / 72 + h / 136) + 47 * Math.sin(u / 143 - h / 179)]);
    }
    line(c, path, i % 5 ? '#a7efbd1d' : '#b2efbe36', i % 5 ? 1 : 2);
  }
  const brook = Array.from({ length: 66 }, (_, i) => [26 + 43 * Math.sin(.11 * i) + 18 * Math.cos(.22 * i), i * 10 - 60]);
  for (const [width, color] of [[87, '#64a39666'], [82, '#092c43'], [68, '#15506b'], [62, '#14445e']]) {
    line(c, brook, color, width);
  }
  const shade = c.createRadialGradient(460, 240, 45, 460, 240, 475);
  shade.addColorStop(0, '#07142899');
  shade.addColorStop(1, '#07142811');
  rect(c, 0, 0, 960, 480, shade);
  for (let i = -3; i < 9; i++) {
    line(c, [[x+i*scale, 0], [x+i*scale, 480]], '#bceafa22', 1);
    line(c, [[0, y+i*scale], [960, y+i*scale]], '#bceafa22', 1);
    for (let j = -2; j <= 2; j++) {
      const u = x+i*scale, h = y+j*scale;
      line(c, [[u-4,h],[u+4,h]], '#bbecfe55', 1);
      line(c, [[u,h-4],[u,h+4]], '#bbecfe55', 1);
    }
  }
  // Compass and scale bar.
  dot(c, 881, 85, 33, '#0c2737', '#c3e6e977', 1.5);
  polygon(c, [[881,56],[894,103],[881,95],[868,103]], white);
  polygon(c, [[881,56],[894,103],[881,95]], '#65b5c1');
  label(c, 'N', 881, 32, white, 22, 'center');
  const sx = 881-scale/2;
  rect(c, sx, 427, scale, 9, white, 1);
  rect(c, sx+scale/2, 429, scale/2-2, 5, ink);
  label(c, '1 m', 881, 406, white, 21, 'center');
}

// Opposite pairs guarantee an exact mean. The eastward bias translates the
// entire set, leaving each measurement's deviation from its mean unchanged.
const offsets = [[34,-31],[-22,53],[-37,-13],[14,23],[-55,16],[9,-56],[-27,8],[58,-4],[36,38],[5,-36]];
const samples = [...offsets, ...offsets.map(([x,y]) => [-x,-y])];

function fixes(c, p, bias) {
  const x = 238, y = 233, scale = 96;
  const mean = x + bias * scale;
  surveyMap(c, x, y, scale);
  const index = Math.min(samples.length-1, Math.floor(samples.length*p));
  const [dx, dy] = samples[index];
  const sampleX = mean+dx, sampleY = y+dy;
  const pulse = p * samples.length - index;

  for (const r of [1, 2, 3, 4, 5]) {
    dot(c, x, y, scale*r, null, '#ffd78836', 1.5);
  }
  glow(c, mean, y, 129, '#12e6cd4a');
  c.setLineDash([7,5]);
  dot(c, mean, y, 73, '#46efdb13', '#6debd4a6', 2);
  c.setLineDash([]);
  line(c, [[x,y], [sampleX,sampleY]], '#ffedbcce', 2, [6,5]);
  for (const [u,h] of samples) {
    dot(c, mean+u, y+h, 6, '#58e6d3', '#002638', 2);
  }
  glow(c, sampleX, sampleY, 33, '#39f6eecc');
  dot(c, sampleX, sampleY, 14+pulse*15, null, '#e6fffe', 1.4);
  dot(c, sampleX, sampleY, 8, white, '#006961', 2);
  glow(c, x, y, 44, '#ff9d2477');
  dot(c, x, y, 18, '#462b19', gold, 3);
  for (const dir of [-1,1]) {
    line(c, [[x+dir*10,y],[x+dir*27,y]], gold, 3);
    line(c, [[x,y+dir*10],[x,y+dir*27]], gold, 3);
  }
  dot(c, x, y, 5, gold);
  polygon(c, [[mean,y-9],[mean+9,y],[mean,y+9],[mean-9,y]], ink, white, 2.5);

  // Leaders take separate routes even when the mean coincides with the mark.
  label(c, 'True position', 86, 70, gold, 25);
  line(c, [[87,93],[150,93],[x-11,y-29]], gold, 2);
  const lx = Math.max(435, mean);
  label(c, '20 GPS fixes', lx, 70, mint, 25, 'center');
  line(c, [[lx+53,93],[lx-22,93],[mean+35,y-68]], mint, 2);
  for (const u of [x,mean]) {
    line(c, [[u,y+78],[u,364]], '#eef9ffd4', 2, [4,5]);
    line(c, [[u,345],[u,368]], white, 3);
  }
  line(c, [[x,356],[mean,356]], white, 2.5);
  const center = (x+mean)/2;
  label(c, 'Mean offset  ' + bias.toFixed(1) + ' m', center, 392, white, 23, 'center');
  return 'Fix ' + (index+1) + ' of 20   ·   Error ' + Math.hypot(bias+dx/scale, dy/scale).toFixed(2) + ' m';
}

function cropRows(c, boundary) {
  rect(c, 0, 0, 960, 480, gradient(c,0,0,0,480,'#23341b','#47522c','#1d3829'));
  // Parallel rows meet a perpendicular headland. All texture stays in world space.
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) { c.translate(960,0); c.rotate(Math.PI/2); }
    const length = i ? 480 : boundary, height = i ? 960-boundary : 480;
    rect(c,0,0,length,height,i ? '#243d34' : '#334321');
    c.clip();
    for (let y = 9; y < height+14; y+=21) {
      line(c, [[0,y+3],[length,y+3]], '#0c18097a', 16);
      line(c, [[0,y],[length,y]], i ? '#386049' : '#5a7028', 12);
      line(c, [[0,y-4],[length,y-4]], i ? '#84ba6744' : '#c0da5c44', 2);
      for (let u = 0; u < length; u+=7) {
        const seed = y * 511+u;
        const v = y+noise(seed)*9-5;
        line(c, [[u,v],[u+4,v+noise(seed+1)*6-3]], noise(seed+2) < .45 ? '#d2ee8a54' : '#10170866', 3);
      }
    }
    c.restore();
  }
}

function tractor(c, x, y, p, spraying) {
  c.save();
  c.translate(x,y);
  // The rear boom is the reference for the cut-off, ahead of the spray trail.
  rect(c, 1,-164,15,337,'#040a0b85');
  for (const side of [-1,1]) {
    line(c, [[5,side*55],[53,0]], '#182323', 8);
    line(c, [[5,side*55],[53,0]], '#cfdfd9', 3);
    for (const axle of [86,147]) {
      const rear = axle===86, w=rear?52:37, h=rear?19:15;
      const u=axle-w/2, v=side*(rear?30:26)-h/2;
      rect(c,u+4,v+4,w,h,'#090e13aa',5);
      rect(c,u,v,w,h,gradient(c,u,v,u,v+h,'#34404a','#10171b','#20292d'),5,'#07121a',2);
      for (let i = (p*560)%7; i < w-5; i+=7) {
        line(c, [[u+i,v+2],[u+i+4,v+h/2],[u+i,v+h-2]], '#596467', 2.5);
      }
    }
  }
  rect(c,-6,-168,12,336,'#0c2732',3,'#e7ebd7',2);
  for (let j = -168; j < 168; j += 24) {
    line(c,[[-5,j],[5,j+12],[-5,j+24]],'#bed6d7',2);
  }
  for (let j = -161; j <=161; j += 14) {
    if (spraying) {
      const length=30+7*Math.sin(p*98+j);
      polygon(c,[[-7,j],[-length,j-9],[-length,j+9]],gradient(c,-7,0,-length,0,'#b9fff7ce','#93f4ea00'));
    }
    dot(c,-7,j,3,spraying ? '#befffe' : '#c5cdd2','#253843',1);
  }
  const yellow = gradient(c,0,-22,0,22,'#fff2a6','#f2b929','#bf6e0c');
  rect(c,1,-13,65,26,'#122634',4);
  rect(c,12,-22,43,44,gradient(c,0,-22,0,22,'#b7c9b7','#ffffff','#9dafac','#52665d'),10,'#203438',2);
  for (const u of [19,44]) rect(c,u,-22,4,44,'#45555b',1);
  dot(c,32,0,7,'#314658','#bdd5ca',2);
  rect(c,56,-22,111,44,yellow,7,'#403116',2);
  rect(c,112,-17,58,34,yellow,8,'#50421e',1.5);
  for (let i=0; i<4; i++) rect(c,145+i*4,-12,2,24,'#655731',1);
  rect(c,74,-26,45,52,'#122230',6);
  rect(c,81,-22,35,44,gradient(c,89,-17,111,26,'#9fe5f4','#285367','#10232f'),4);
  rect(c,73,-20,31,40,yellow,4,'#573d1c',1.5);
  rect(c,82,-9,12,18,white,4,'#a28742');
  for (const side of [-1,1]) {
    dot(c,112,side*26,3.5,gold,'#995800',1);
    rect(c,165,side*11-3,5,6,white,1);
    rect(c,109,side*36-4,8,8,'#14212c',2);
    line(c,[[106,side*24],[113,side*34]], '#131b22', 3);
  }
  c.restore();
}

function overlap(c,p,delay) {
  // All distances use the same scale. At 2.5 m/s a pass of eight seconds spans 20 m.
  const scale=28, speed=2.5, seconds=8, width=12, boundary=428;
  const distance=speed*delay, limit=boundary+distance*scale;
  const boom=boundary+(p-.5)*seconds*speed*scale, active=boom<limit;
  const top=240-width*scale/2, bottom=480-top;
  cropRows(c,boundary);
  for (const side of [-1,1]) {
    line(c, [[0,240+side*30],[boom+90,240+side*30]], '#101d126b', 17);
  }
  rect(c,0,top,Math.min(boundary,boom),bottom-top,'#06aec84f');
  for (const y of [top,bottom]) line(c,[[0,y],[960,y]],'#c5efcdad',2,[8,6]);
  const applied=Math.max(0,Math.min(boom,limit)-boundary);
  if (delay>0) {
    rect(c,boundary,top,applied,bottom-top,'#ff9b1ce0');
    c.save();
    rect(c,boundary,top,limit-boundary,bottom-top,'#fbac2538');
    c.clip();
    for (let y=top-90; y<bottom; y+=13) line(c,[[boundary,y],[limit,y+limit-boundary]],'#ffe29abe',3);
    c.restore();
    line(c,[[limit,top],[limit,bottom]],gold,2);
  }
  line(c,[[boundary,58],[boundary,420]],'#0d2025',5);
  line(c,[[boundary,58],[boundary,420]],white,3,[10,7]);
  tractor(c,boom,240,p,active);

  for (const y of [0,416]) rect(c,0,y,960,64,'#051b21de');
  line(c,[[55,top],[34,top],[34,bottom],[55,bottom]],white,2.5);
  rect(c,8,213,90,54,ink,8);
  label(c,'12 m',53,240,white,23,'center');
  label(c,'Boom width',35,32,white,22);
  label(c,'Boundary',boundary,32,white,23,'center');
  polygon(c,[[boundary-10,54],[boundary+10,54],[boundary,68]],white);
  label(c,'2.5 m/s',822,32,white,23,'right');
  arrow(c,844,32,921,32,white,3);
  dot(c,42,448,8,active ? mint : white);
  label(c,active ? 'Flow on' : 'Flow off',65,448,active ? mint : white,22);
  label(c,'Overlap at shutoff    '+distance.toFixed(2)+' m × 12 m = '+(distance*width).toFixed(1)+' m²',925,448,gold,22,'right');
  if (boom<boundary) return 'Boom ' + ((boundary-boom)/scale).toFixed(2) + ' m before boundary';
  return 'Overlap so far  ' + (applied/scale*width).toFixed(1) + ' m²';
}

export const fieldModels = [
  { id:'fixes', file:'how-gps-works', section:'quality', title:'A tight cluster can miss',
    caption:'Each pulse highlights one of 20 simulated GPS readings. The diamond marks their average. Changing the bias moves the whole group east of the fixed survey point.',
    tryIt:'Set the bias to zero. What changes about the average and the spread?',
    label:'Eastward bias', min:0, max:5, step:.1, initial:3.5, format:v=>v.toFixed(1)+' m', draw:fixes },
  { id:'overlap', file:'precision-agriculture-rtk', section:'section-timing', title:'Time the boom shutoff',
    caption:'A 12 m boom crosses a straight boundary at 9 km/h. Hatching predicts the overlap from a late shutoff. Orange fills the strip as the boom passes.',
    tryIt:'Double the delay from 0.40 s to 0.80 s. How much more ground gets a second pass?',
    label:'Shutoff delay', min:0, max:1.2, step:.05, initial:.4, format:v=>v.toFixed(2)+' s', draw:overlap },
];
