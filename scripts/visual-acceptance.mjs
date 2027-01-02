// Real desktop controls, deterministic seeking and every included SVG layout.
// Run against serve.mjs; no Gemini requests or saved-user state are needed.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [], layouts = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('https://generativelanguage.googleapis.com/**', () => { throw new Error('Included illustrations must not use an API'); });
const index = JSON.parse(await readFile(new URL('../courses/index.json', import.meta.url)));
const output = process.env.LEARNWAY_VISUAL_OUTPUT;
if (output) await mkdir(output, { recursive: true });
const openCourse = title => page.locator('.lib-card').filter({ hasText: title }).getByRole('button', { name: 'Open course', exact: true }).click();
const library = () => page.locator('.brand').click();
const cardViewports = [{ width: 1440, height: 1000 }, { width: 390, height: 844 }];

// Revisiting the deck resumes the same card. Walk back to the start so each
// viewport still checks every illustration, including the first one.
async function openDeckFromStart() {
  await page.getByRole('button', { name: 'Flashcards', exact: true }).click();
  const resumedAt = await page.locator('#fc-prev').evaluate(button => {
    const position = Number(document.getElementById('fc-idx').textContent);
    for (let i = 1; i < position; i++) button.click();
    return position;
  });
  assert.equal(await page.locator('#fc-idx').textContent(), '1');
  return resumedAt;
}

async function checkVisualCards(course) {
  const original = page.viewportSize();
  for (const viewport of cardViewports) {
    await page.setViewportSize(viewport);
    await openDeckFromStart();
    const checked = await page.locator('#fc-card').evaluate(card => {
      const next = document.getElementById('fc-next');
      const mastered = document.getElementById('fc-mastered-btn');
      const index = document.getElementById('fc-idx');
      let count = 0;
      while (true) {
        if (card.querySelector('.fc-diagram')) {
          card.click();
          if (!card.classList.contains('flipped')) throw new Error('Visual card did not flip');
          for (const button of [next, mastered]) {
            button.scrollIntoView({ block: 'center' });
            const { x, y, width, height } = button.getBoundingClientRect();
            const hit = document.elementFromPoint(x + width / 2, y + height / 2);
            if (!button.contains(hit)) {
              throw new Error(`${document.querySelector('h1').textContent}, card ${index.textContent}, ${innerWidth}px: ${button.id} blocked by ${hit?.className}`);
            }
          }
          count++;
        }
        if (next.disabled) return count;
        const before = index.textContent;
        next.click();
        if (index.textContent === before) throw new Error('Flashcard navigation stalled');
      }
    });
    assert.equal(checked, course.reading.sections.length, course.meta.title);
  }
  await page.setViewportSize(original);
}

async function checkRevealedCardClicks() {
  const card = page.locator('#fc-card');
  const settle = () => card.locator('.fc-card-inner').evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished));
  });
  for (const viewport of cardViewports) {
    await page.setViewportSize(viewport);
    await openDeckFromStart();
    await page.locator('#fc-next').click();
    await page.locator('#fc-next').click();
    assert.equal(await card.locator('.fc-diagram').count(), 1);
    for (const button of ['#fc-next', '#fc-mastered-btn']) {
      assert.equal(await page.locator('#fc-idx').textContent(), '3');
      await card.click();
      await settle();
      assert.match(await card.getAttribute('class'), /flipped/);
      await page.locator(button).click();
      assert.equal(await page.locator('#fc-idx').textContent(), '4');
      if (button === '#fc-next') {
        await page.locator('#fc-prev').click();
        await settle();
      }
    }
    assert.equal(await page.locator('#fc-mastered-count').textContent(), '1');
  }
}

async function checkPracticeRound() {
  await openDeckFromStart();
  await page.locator('#fc-again-btn').click();
  await page.locator('#fc-next').click();
  await page.locator('#fc-again-btn').click(); // Mark the visual card, skipping the second check-in.
  const resume = await page.locator('#fc-front').textContent();
  await page.locator('#fc-review').click();
  await page.locator('#fc-mastered-btn').click();
  await page.getByRole('button', { name: 'Read', exact: true }).click();
  await page.getByRole('button', { name: 'Flashcards', exact: true }).click();
  assert.equal(await page.locator('#fc-total').textContent(), '2');
  assert.equal(await page.locator('#fc-idx').textContent(), '2');
  assert.equal(await page.locator('.fc-card-back').getAttribute('aria-hidden'), 'true');
  assert.equal(await page.locator('.fc-diagram').count(), 1);
  await page.locator('#fc-again-btn').click();
  assert.ok(await page.locator('#fc-recap').isVisible());
  await page.locator('#fc-review').click();
  assert.equal(await page.locator('#fc-total').textContent(), '1');
  await page.locator('#fc-mastered-btn').click();
  assert.ok(await page.locator('#fc-review').isHidden());
  await page.locator('#fc-full').click();
  assert.equal(await page.locator('#fc-front').textContent(), resume);
}

try {
  await page.goto(process.env.LEARNWAY_URL || 'http://127.0.0.1:8130');
  for (const entry of index) {
    await openCourse(entry.title);
    await page.locator('h1').filter({ hasText: entry.title }).waitFor();
    const course = JSON.parse(await readFile(new URL('../'+entry.file, import.meta.url)));
    assert.equal(await page.locator('[data-diagram]').count(), course.reading.sections.length);
    for (let i=0;i<course.reading.sections.length;i++) {
      const figure=page.locator('[data-diagram]').nth(i), svg=figure.locator('svg');
      await figure.scrollIntoViewIfNeeded();
      // Measure the actual reference SVG, including when a model opens first.
      if (await figure.getAttribute('data-model')) {
        await figure.getByRole('button', { name: 'Show diagram' }).click();
      }
      assert.ok(await svg.isVisible());
      const layout=await svg.evaluate(svg => {
        const vb=svg.viewBox.baseVal, boxes=[...svg.querySelectorAll('text')].map(el=>{
          const b=el.getBBox();return {text:el.textContent,x:b.x,y:b.y,w:b.width,h:b.height};
        });
        const outside=boxes.filter(b=>b.x<0||b.y<0||b.x+b.w>vb.width||b.y+b.h>vb.height);
        const overlap=[];
        for(let j=0;j<boxes.length;j++)for(let k=j+1;k<boxes.length;k++){
          const a=boxes[j],b=boxes[k];
          if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>2 && Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>2)overlap.push([a.text,b.text]);
        }
        return {outside,overlap};
      });
      layouts.push({course:entry.title,section:course.reading.sections[i].id,...layout});
      if(output)await figure.screenshot({path:join(output,entry.file.split('/').pop().replace('.json','')+'-'+course.reading.sections[i].id+'.png')});
    }
    await page.getByRole('button',{name:'Slides',exact:true}).click();
    assert.equal(await page.locator('[data-diagram]').count(),course.reading.sections.length);
    await page.getByRole('button',{name:'Read',exact:true}).click();
    await checkVisualCards(course);
    await library();
  }
  assert.deepEqual(layouts.filter(item=>item.outside.length||item.overlap.length),[], 'every illustration label must fit without overlapping another label');
  await openCourse('The Life & Death of Stars');
  const sequence = page.locator('[data-diagram]').nth(3);
  const stage = sequence.locator('[data-step-label]');
  const previous = sequence.getByRole('button', { name: 'Previous step' });
  const next = sequence.getByRole('button', { name: 'Next step' });
  const sequenceSlider = sequence.getByRole('slider');
  assert.equal(await stage.textContent(), 'Step 1 of 6 · Core hydrogen fusion');
  assert.equal(await previous.isDisabled(), true);
  await next.press('Enter');
  assert.equal(await stage.textContent(), 'Step 2 of 6 · Hydrogen shell burning');
  assert.equal(await sequence.locator('.lw-step').nth(1).getAttribute('opacity'), '1');
  assert.notEqual(await sequence.locator('.lw-step').first().getAttribute('opacity'), '1');
  assert.equal(await sequenceSlider.inputValue(), '17');
  assert.equal(await sequence.locator('svg text').evaluateAll(labels =>
    labels.every(label => getComputedStyle(label).opacity === '1')), true);
  await sequenceSlider.press('End');
  assert.equal(await stage.textContent(), 'Step 6 of 6 · Cooling white dwarf');
  assert.equal(await next.isDisabled(), true);
  await sequence.getByRole('button', { name: 'Replay', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-step-label]').textContent.startsWith('Step 2'));
  await previous.press('Space');
  assert.equal(await stage.textContent(), 'Step 1 of 6 · Core hydrogen fusion');
  assert.equal(await sequence.getByRole('button', { name: 'Play', exact: true }).getAttribute('aria-pressed'), 'false');
  await page.getByRole('button', { name: 'Slides', exact: true }).click();
  assert.equal(await sequence.getByRole('button', { name: 'Next step' }).isVisible(), true);
  await library();
  await openCourse(index.find(entry => entry.file === 'courses/feedback-control.json').title);
  const sampling = page.locator('[data-diagram]').nth(4);
  const sampleSlider = sampling.getByRole('slider', { name: 'Animation progress' });
  const readSample = () => sampling.locator('[data-time-overlay] circle').evaluateAll(markers =>
    markers.map(marker => [Number(marker.getAttribute('cx')), Number(marker.getAttribute('cy'))]));
  await sampleSlider.press('Home');
  for (let i = 0; i < 19; i++) await sampleSlider.press('ArrowRight');
  assert.deepEqual(await readSample(), [[214, 251.5], [214, 280]], 'the held value stays put between samples');
  await sampleSlider.press('ArrowRight');
  assert.deepEqual(await readSample(), [[220, 250], [220, 250]], 'both markers use the same time at the sampling instant');
  await library();
  await openCourse('How Engines Work: Fuel');
  const first=page.locator('[data-diagram]').first(),second=page.locator('[data-diagram]').nth(1);
  await first.scrollIntoViewIfNeeded();
  assert.match(await first.locator('[data-diagram-status]').textContent(),/reduced motion/);
  const initial=await first.locator('.lw-engine-piston').first().getAttribute('y');
  const slider=first.getByRole('slider',{name:'Animation progress'});
  const elapsed=first.locator('[data-diagram-elapsed]');
  assert.equal(await elapsed.textContent(),'0.0');
  assert.match(await first.locator('.diagram-clock').textContent(),/0\.0 \/ 8\.0 s/);
  await slider.press('End');
  assert.equal(await slider.inputValue(),'100');
  assert.equal(await elapsed.textContent(),'8.0');
  assert.equal(await slider.getAttribute('aria-valuetext'),'8.0 of 8 seconds');
  assert.notEqual(await first.locator('.lw-engine-piston').first().getAttribute('y'),initial);
  assert.equal(await second.getAttribute('data-progress'),'0','seeking one figure must not affect another');
  await first.getByRole('button',{name:'Replay',exact:true}).click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-diagram]').dataset.progress)>5);
  await first.getByRole('button',{name:'Pause',exact:true}).click();
  const frozen=await slider.inputValue();
  const frozenClock=await elapsed.textContent();
  assert.ok(Number(frozenClock)>0 && Number(frozenClock)<8);
  await page.waitForTimeout(150);
  assert.equal(await slider.inputValue(),frozen,'pause holds exact progress');
  assert.equal(await elapsed.textContent(),frozenClock,'the time readout freezes with the model');
  await slider.press('Home');
  assert.equal(await elapsed.textContent(),'0.0');
  await slider.press('Space');
  await page.waitForFunction(()=>Number(document.querySelector('[data-diagram-elapsed]').textContent)>0);
  await slider.press('Space');
  assert.equal(await first.getByRole('button',{name:'Play',exact:true}).getAttribute('aria-pressed'),'false');
  await first.getByRole('button',{name:'Enlarge illustration'}).click();
  const modal=page.getByRole('dialog',{name:'Enlarged illustration'});
  assert.equal(await modal.isVisible(),true);
  assert.equal(await modal.locator('[data-diagram]').count(),1,'focus view reuses the player');
  await page.getByRole('button',{name:'Close illustration'}).press('Escape');
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await page.locator('dialog').count(),0);
  assert.equal(await first.locator('[data-diagram-expand]').evaluate(el=>document.activeElement===el),true,'Escape restores keyboard focus');
  await first.getByRole('button',{name:'Play',exact:true}).click();
  await second.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const offscreen=await first.getAttribute('data-progress');
  await page.waitForTimeout(150);
  assert.equal(await first.getAttribute('data-progress'),offscreen,'offscreen players freeze');
  await library();
  await openCourse('How Engines Work: Fuel');
  assert.equal(await first.getAttribute('data-progress'),'0','navigation disposes the old clock');
  // Validate what the motion teaches, beyond merely checking a moving control.
  await library();
  await openCourse('Intro to Rocket Science: Push');
  const orbit=page.locator('[data-diagram]').nth(2);
  await orbit.scrollIntoViewIfNeeded();
  await orbit.getByRole('slider',{name:'Animation progress'}).press('Home');
  for(let i=0;i<25;i++)await orbit.getByRole('slider',{name:'Animation progress'}).press('ArrowRight');
  assert.equal(await orbit.getByRole('slider',{name:'Animation progress'}).inputValue(),'25','native range arrows advance one percentage point');
  assert.equal(await orbit.locator('[data-diagram-elapsed]').textContent(),'2.0');
  assert.equal(await orbit.getByRole('slider').getAttribute('aria-valuetext'),'2.0 of 8 seconds');
  const orbital=await orbit.locator('.lw-orbit').evaluate(el=>{
    const satellite=el.querySelector('circle');
    const paths=el.querySelectorAll('path');
    const vector=path=>path.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
    return {x:Number(satellite.getAttribute('cx')),y:Number(satellite.getAttribute('cy')),velocity:vector(paths[0]),gravity:vector(paths[2])};
  });
  assert.ok(Math.abs(orbital.x-393)<.1&&Math.abs(orbital.y-205)<.1,'one quarter orbit reaches the rightmost point of the circular path');
  assert.ok(Math.abs(orbital.velocity[2]-orbital.velocity[0])<.1&&orbital.velocity[3]>orbital.velocity[1],'velocity is tangent and points down at the rightmost point');
  assert.ok(orbital.gravity[2]<orbital.gravity[0]&&Math.abs(orbital.gravity[3]-orbital.gravity[1])<.1,'gravity points inward toward the centre');
  await library();
  await openCourse('Sound & Music: Waves');
  const sound=page.locator('[data-diagram]').first();
  await sound.scrollIntoViewIfNeeded();
  const particles=sound.locator('.lw-air');
  const particle=particles.nth(Math.floor(await particles.count()/2));
  const position=()=>particle.evaluate(el=>({base:Number(el.dataset.eqX),x:Number(el.querySelector('circle').getAttribute('cx')),y:Number(el.querySelector('circle').getAttribute('cy'))}));
  const soundSlider=sound.getByRole('slider',{name:'Animation progress'});
  await soundSlider.press('Home');
  const a=await position();
  for(let i=0;i<25;i++)await soundSlider.press('ArrowRight');
  const b=await position();
  assert.equal(a.base,b.base,'particle equilibrium position does not move with the wave');
  assert.equal(a.y,b.y,'longitudinal particle motion stays on the same horizontal line');
  assert.notEqual(a.x,b.x,'the local particle actually oscillates when seeking');
  assert.ok(Math.abs(a.x-a.base)<=15&&Math.abs(b.x-b.base)<=15,'local particle excursion stays bounded');
  await soundSlider.press('End');
  const c=await position();
  assert.ok(Math.abs(a.x-c.x)<.1,'one cycle returns the particle to its initial displacement');
  await library();
  await openCourse('How Engines Work: Fuel');
  const resumedAt = await openDeckFromStart();
  assert.equal(resumedAt, Number(await page.locator('#fc-total').textContent()),
    'reopening the course resumes the last card reached by the illustration checks');
  const visualIndex=courseVisualIndex(JSON.parse(await readFile(new URL('../courses/how-engines-work.json',import.meta.url))));
  for(let i=0;i<visualIndex;i++)await page.getByRole('button',{name:'Next →',exact:true}).click();
  await page.locator('#fc-card').press('Enter');
  assert.equal(await page.locator('.fc-diagram svg').count(),1);
  assert.equal(await page.locator('#fc-card button, #fc-card input').count(),0,'no nested player controls inside the flip button');
  assert.equal(await page.locator('.fc-diagram').evaluate(el=>el.getAnimations({subtree:true}).length),0,'flashcard art stays static');
  assert.equal(await page.locator('.fc-diagram .diagram-caption').isVisible(),true,'visual cards retain their explanation');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await library();
  await openCourse('The Life & Death of Stars');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await checkRevealedCardClicks();
  await checkPracticeRound();
  assert.deepEqual(errors,[]);
  console.log(`PASS: all ${layouts.length} revealed visual cards clear Next and Mastered at desktop and phone widths, including pointer clicks after animated flips`);
  console.log(`PASS: ${layouts.length} illustrations in Read/Slides; no clipped or overlapping labels; keyboard seek, independent players, pause/replay, reduced motion, offscreen freeze, focus dialog and static flashcards`);
} finally {
  if(output)await writeFile(join(output,'layout-verdict.json'),JSON.stringify({layouts,errors},null,2));
  await browser.close();
}
function courseVisualIndex(course){return course.reading.sections[0].questions.length;}

