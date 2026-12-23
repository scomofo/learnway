import { dot, glow, gradient, label, line, noise, polygon, rect, tau } from './draw.mjs';

const motion = '#81caff', recovered = '#63f4c5', losses = '#ffab66', white = '#f5fbff';
const mass = 1800, startSpeed = 50, pixelsPerMetre = 108;
const kinetic = kmh => .5 * mass * (kmh / 3.6) ** 2 / 3600000;
const initialEnergy = kinetic(startSpeed);

function scenery(c, scroll) {
  rect(c,0,0,960,270,gradient(c,0,0,0,238,'#121c47','#564f8e','#da7275','#ffbd76','#ffd5a4'));
  glow(c,746,120,178,'#ff9a54bf');
  dot(c,746,120,42,'#fff2bc');
  for (let i=0; i<30; i++) {
    const x = noise(i+80)*1100 - 70 - scroll*.006;
    const y = 67 + noise(i)*82;
    line(c,[[x,y],[x+noise(i+10)*97,y]],'#ffc29d38',1+noise(i*4)*3);
  }
  // Different depths move by different fractions of the camera's travel.
  for (const [j,color] of ['#855374','#52466e','#223559'].entries()) {
    const shift = scroll*[.012,.035,.07][j], points = [[-40,260]];
    for (let i=Math.floor(shift/32)-1; i<=Math.ceil((shift+960)/32)+1; i++) {
      const x = i*32, h = 125 + 35*j + 27*Math.sin(x/95 + 1.8*j) + 24*noise(i+31*j);
      points.push([x-shift,h]);
    }
    polygon(c,[...points,[1000,260]],color);
  }
  const forest = scroll*.14;
  for (let i=Math.floor(forest/15)-1; i<=Math.ceil((forest+960)/15)+1; i++) {
    const x=i*15-forest, h=25+55*noise(i+20), color=i%2?'#142641':'#192d49';
    for (let k=0; k<3; k++) {
      const y = 242-h+k*h*.24, w=(.12+k*.05)*h;
      polygon(c,[[x,y],[x-w,y+h*.56],[x+w,y+h*.56]],color);
    }
  }
  rect(c,0,228,960,252,gradient(c,0,228,0,330,'#142236','#334056','#121d2f','#091426'));
  for (let x=-(scroll%218); x<970; x+=218) {
    rect(c,x,213,11,40,'#516075');
    rect(c,x,208,11,9,'#ffc88c',1);
  }
  rect(c,0,221,960,12,gradient(c,0,221,0,233,'#c2aec0','#465471','#263754'));
  line(c,[[0,254],[960,254]],'#a4a8b4',3);
  for (let x=-(scroll%452); x<960; x+=452) {
    polygon(c,[[x,308],[x+210,308],[x+205,315],[x-5,315]],'#b7c1ce');
  }
}

function wheel(c,x,angle,speed,heat) {
  c.save();
  c.translate(x,0);
  dot(c,0,0,42,'#080e1c','#16243b',2);
  dot(c,0,0,33,'#152032','#a0b7cc',3);
  dot(c,0,0,24,'#27384f','#516279',2);
  // Friction brakes are only one of the sources of dissipated energy.
  if (heat>0) {
    c.globalAlpha=Math.sqrt(heat);
    glow(c,0,0,53,'#ff672099');
    dot(c,0,0,25,null,'#ff8c46',4);
    c.globalAlpha=1;
  }
  c.rotate(angle);
  c.globalAlpha=1-.72*speed;
  for (let i=0; i<6; i++) {
    c.rotate(tau/6);
    polygon(c,[[-5,1],[-7,-30],[-3,-31],[1,-14],[8,-29],[12,-28],[5,0]],'#cddcea');
  }
  c.globalAlpha=1;
  dot(c,0,0,10,'#26344c','#cad9ec',2);
  dot(c,0,0,4,'#8da2b7');
  c.restore();
}

function car(c,x,travel,speed,fraction) {
  c.save();
  c.translate(x,247);
  c.beginPath();
  c.ellipse(0,41,266,11,0,0,tau);
  c.fillStyle='#050a14c7';
  c.fill();

  // Body panels, wheel arches and the front light beam.
  polygon(c,[[229,-47],[381,-34],[414,18],[253,-27]],gradient(c,244,0,405,0,'#e9fbff70','#b6fbff00'));
  c.beginPath();
  c.moveTo(-249,-65);
  c.lineTo(-201,-78);
  c.bezierCurveTo(-152,-99,-133,-127,-48,-131);
  c.bezierCurveTo(29,-134,65,-121,136,-74);
  c.bezierCurveTo(194,-69,238,-59,250,-40);
  c.lineTo(257,-4);
  c.lineTo(248,6);
  c.lineTo(198,9);
  c.bezierCurveTo(197,-57,109,-60,105,9);
  c.lineTo(-105,9);
  c.bezierCurveTo(-106,-58,-197,-58,-198,9);
  c.lineTo(-248,3);
  c.lineTo(-260,-17);
  c.closePath();
  c.fillStyle=gradient(c,0,-132,0,8,'#fff4ce','#9fcbde','#f0f8ff','#a6c2d7','#3b6991','#162f52');
  c.fill();
  c.strokeStyle='#142842';
  c.lineWidth=3;
  c.stroke();
  c.beginPath();
  c.moveTo(-178,-74);
  c.bezierCurveTo(-129,-108,-108,-122,-42,-123);
  c.bezierCurveTo(27,-125,57,-113,118,-74);
  c.lineTo(-126,-67);
  c.closePath();
  c.fillStyle=gradient(c,0,-125,15,-67,'#152443','#27456d','#746281','#db8b79');
  c.fill();
  c.strokeStyle='#192c44';
  c.lineWidth=4;
  c.stroke();
  polygon(c,[[-110,-70],[-83,-119],[-60,-122],[-90,-69]],'#b0e2fa32');
  polygon(c,[[-29,-69],[-24,-123],[-13,-123],[-16,-69]],'#0c1d36');
  line(c,[[-136,-64],[106,-70],[117,-45]],'#466582',1.7);
  line(c,[[-22,-67],[-21,-30]],'#466582',1.7);
  for (const u of [-93,-9]) rect(c,u,-58,21,4,'#274663',2);
  rect(c,73,-80,27,11,'#244660',5,'#d1e7f3',2);
  line(c,[[119,-70],[183,-65],[225,-56]],'#ffefd2',3);
  polygon(c,[[201,-52],[240,-47],[247,-35],[226,-37]],'#dffffd','#37506c',2);
  line(c,[[211,-7],[250,-12],[248,-24]],'#0e233d',6);
  polygon(c,[[-255,-55],[-205,-52],[-225,-38],[-258,-40]],'#a21636');
  line(c,[[-251,-50],[-219,-47]],'#ffe5be',5);
  glow(c,-243,-47,43,'#ff3618ed');
  glow(c,238,-42,36,'#d6faffab');

  // The underfloor cutaway indicates energy flow, not battery state of charge.
  rect(c,-106,-30,212,37,'#0c233a',8,'#5f94a6',2);
  rect(c,-83,-25,112,27,'#102736',4,'#9fecdf',2);
  rect(c,30,-17,5,11,'#9fecdf',1);
  const flow=speed*fraction;
  for (let i=0;i<9;i++) {
    const wave=.5+.5*Math.cos(i*.7+travel*.015);
    rect(c,-78+i*11.5,-21,9,19,fraction ? recovered : '#3a6d72',1);
    if (flow) rect(c,-78+i*11.5,-21,9,19,'rgba(7,42,58,'+(.55*(1-wave)*Math.sqrt(flow))+')',1);
  }
  if (flow>0) {
    const phase=travel/62%1;
    for (let i=0;i<3;i++) {
      const u=92-(i+phase)*17;
      c.globalAlpha=.45+.55*Math.sqrt(flow);
      line(c,[[u+8,-18],[u,-11],[u+8,-4]],recovered,4);
    }
    c.globalAlpha=1;
    glow(c,-18,-11,72,'#1efba535');
  }
  for (const hub of [-152,152]) wheel(c,hub,travel/42,speed,speed*(1-fraction));
  c.restore();
}

function draw(c,p,percent) {
  const speed=startSpeed*(1-p), fraction=percent/100;
  const moving=kinetic(speed), spent=initialEnergy-moving;
  const stored=spent*fraction, dissipated=spent-stored;
  // Constant deceleration over eight seconds. Wheel rotation and road markings
  // use the same integrated distance, including the camera's follow movement.
  const travel=(startSpeed+speed)/2/3.6*(8*p)*pixelsPerMetre;
  const advance=110*p*(2-p);
  scenery(c,travel-advance);
  car(c,410+advance,travel,1-p,fraction);

  label(c,speed.toFixed(1)+' km/h',34,43,white,35,'left',700);
  label(c,'1,800 kg',36,83,'#fae6fb',23);
  label(c,'At start   '+initialEnergy.toFixed(3)+' kWh',924,39,white,24,'right');

  // An energy budget, so the full bar always represents the same initial K.
  const parts=[
    ['Motion',moving,motion], ['To battery',stored,recovered], ['Heat & losses',dissipated,losses],
  ];
  let left=36;
  for (const [i,[name,energy,color]] of parts.entries()) {
    const w=888*energy/initialEnergy;
    if (w>0) rect(c,left,339,w,20,color);
    left+=w;
    const x=37+i*303;
    dot(c,x+7,393,7,color);
    label(c,name,x+26,393,color,23);
    label(c,energy.toFixed(3)+' kWh',x+25,436,white,30);
  }
  return 'Stored '+stored.toFixed(3)+' kWh   ·   At stop '+(initialEnergy*fraction).toFixed(3)+' kWh';
}

export const vehicleModels = [
  { id:'regen', file:'hybrid-electric-vehicles', section:'motor-regeneration', title:'Where braking energy goes',
    caption:'A 1,800 kg car slows steadily from 50 km/h. The bar tracks its initial kinetic energy as motion, energy returned to the battery and losses. The recovery fraction is illustrative.',
    tryIt:'At 60% recovery, pause at 25 km/h. What fraction of the original motion energy remains?',
    label:'Recovery fraction', min:0, max:90, step:5, initial:60, format:v=>v+'%', draw },
];
