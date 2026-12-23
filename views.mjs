// Learnway views: the five Learn-Your-Way representations rendered from course JSON.
// renderView(name, course) -> HTML string. wireView(name, root) attaches interactivity.
'use strict';

import { sanitizeDiagram } from './pipeline.mjs';
import { DIAGRAM_DURATION_SECONDS, wireDiagrams } from './diagram-player.mjs';
import { circuitLab, wireCircuitLabs } from './circuit-lab.mjs';
import { modelById } from './models/index.mjs';
export { paintPreviews } from './models/index.mjs';
export { disposeDiagrams } from './diagram-player.mjs';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function courseSources(course) {
  if (!Array.isArray(course?.sources)) return [];
  return course.sources.flatMap(source => {
    if (!source || typeof source.title !== 'string' || !source.title.trim() || typeof source.url !== 'string') return [];
    try {
      const url = new URL(source.url);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return [];
      return [{ title: source.title, url: url.href }];
    } catch { return []; }
  });
}

export function renderSources(course) {
  const links = courseSources(course).map(source => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></li>`);
  return links.length ? `<section class="card course-sources" aria-label="Further reading"><h2>Further reading</h2><ul>${links.join('')}</ul></section>` : '';
}

/** Minimal Markdown, including escaped fenced diagrams with intact spacing. */
export function md(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  let html = '', inList = false;
  let fence = null, codeLines = [];
  const emitCode = () => {
    html += `<pre class="code-block" tabindex="0" role="region" aria-label="Code or diagram"><code>${esc(codeLines.join('\n'))}</code></pre>`;
    fence = null; codeLines = [];
  };
  const inline = t => esc(t)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  for (const raw of lines) {
    if (fence) {
      const end = raw.match(/^ {0,3}(`{3,}|~{3,})\s*$/);
      if (end && end[1][0] === fence[0] && end[1].length >= fence.length) emitCode();
      else codeLines.push(raw);
      continue;
    }
    const start = raw.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (start) {
      if (inList) { html += '</ul>'; inList = false; }
      fence = start[1];
      continue;
    }
    const line = raw.trim();
    if (/^#{1,3}\s/.test(line)) {
      if (inList) { html += '</ul>'; inList = false; }
      const lvl = line.match(/^#+/)[0].length;
      html += `<h${lvl + 2}>${inline(line.replace(/^#+\s*/, ''))}</h${lvl + 2}>`;
    } else if (/^[-*]\s+/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${inline(line.replace(/^[-*]\s+/, ''))}</li>`;
    } else if (/^\d+\.\s+/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${inline(line.replace(/^\d+\.\s+/, ''))}</li>`;
    } else if (line === '') {
      if (inList) { html += '</ul>'; inList = false; }
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<p>${inline(line)}</p>`;
    }
  }
  if (fence) emitCode();
  if (inList) html += '</ul>';
  return html;
}

function sectionHead(n, heading, kicker) {
  return `<div class="sec-head"><span class="sec-num">${n}</span><div><div class="sec-kicker">${esc(kicker)}</div><h3>${esc(heading)}</h3></div></div>`;
}

/**
 * Diagram-figure polish, folded in locally (this was the one genuine
 * addition of the short-lived CDN shim): caption label wrap, auto
 * "Motion study" animation flag.
 * Every transform is guarded, so applying it twice is a no-op.
 */
function enhanceFigure(html) {
  if (!html || typeof html !== 'string') return html;
  let out = html;
  if (out.includes('class="diagram-caption"') && !out.includes('diagram-caption-label')) {
    out = out
      .replace(
        '<figcaption class="diagram-caption">',
        '<figcaption class="diagram-caption"><span class="diagram-caption-label">What this shows</span><div class="diagram-caption-body">'
      )
      .replace('</figcaption>', '</div></figcaption>');
  }
  if (out.includes('Motion study') && !out.includes('data-animated')) {
    out = out.replace('data-diagram>', 'data-diagram data-animated="true">');
  }
  return out;
}

/**
 * The section's diagram as a figure. The SVG is sanitized at the render
 * boundary, so imported or hand-edited courses cannot inject scripts.
 * Falls back to the "Picture this" text card when there is no diagram yet
 * (older courses), and to nothing when there is neither.
 */
function diagramFigureRaw(s, cls = '') {
  const svg = sanitizeDiagram(s.diagram || '');
  const classes = cls ? `diagram ${cls}` : 'diagram';
  if (svg) {
    const caption = s.visual ? `<figcaption class="diagram-caption">${md(s.visual)}</figcaption>` : '';
    // Cards stay static: controls nested inside the flip button would be invalid.
    if (cls === 'fc-diagram') return `<figure class="${classes}"><div class="diagram-art">${svg}</div>${caption}</figure>`;
    const model = modelById.get(s.simulation);
    const animated = /class="[^"]*\blw-[a-z0-9-]+/.test(svg);
    const explore = model ? `<div class="model-scene">
      <div class="model-image"><canvas width="1440" height="720" role="img" aria-label="${esc(model.caption)}"></canvas></div>
      <div class="model-parameter">
        <label><span>${esc(model.label)} <b data-parameter-value></b></span>
          <input type="range" aria-label="${esc(model.label)}" min="${model.min}" max="${model.max}" step="${model.step}" value="${model.initial}" data-parameter></label>
        <span data-metric></span>
        <button type="button" class="btn ghost small" data-reset-model>Reset</button>
      </div>
    </div>` : '';
    const sequence = /class="(?:[^"]* )?lw-step(?: |")/.test(svg) ? `<div class="diagram-sequence" role="group" aria-label="Inspect sequence" hidden>
      <button type="button" class="btn ghost small" data-step-back>Previous step</button>
      <span data-step-label role="status" aria-atomic="true"></span>
      <button type="button" class="btn ghost small" data-step-next>Next step</button>
    </div>` : '';
    const motion = animated || model ? `<div class="diagram-controls" role="group" aria-label="Animation controls">
      <button type="button" class="btn diagram-play" data-diagram-play aria-pressed="false">Play</button>
      <input class="diagram-scrub" type="range" min="0" max="100" value="0" aria-label="Animation progress" aria-valuetext="0 of ${DIAGRAM_DURATION_SECONDS} seconds" data-diagram-seek>
      <span class="diagram-clock" aria-hidden="true"><b data-diagram-elapsed>0.0</b> / ${DIAGRAM_DURATION_SECONDS.toFixed(1)} s</span>
      <span class="diagram-status" data-diagram-status role="status">Paused</span>
      <div class="diagram-options">
        <label><input type="checkbox" data-loop> Loop</label>
        <select data-rate aria-label="Playback speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
      </div>
      <span class="diagram-keys"><kbd>Space</kbd> play/pause <kbd>←</kbd><kbd>→</kbd> seek</span>
    </div>` : '';
    const attrs = model ? ` data-model="${model.id}" data-reference-motion="${animated}" data-animated="true"` : '';
    const description = model ? `<figcaption class="model-caption">
      <strong>${esc(model.tryIt)}</strong><p>${esc(model.caption)}</p>
    </figcaption>` : '';
    return `<figure class="${classes}" data-diagram${attrs}>
      <div class="diagram-toolbar"><span class="diagram-kind"><span class="diagram-dot" aria-hidden="true"></span>${model ? esc(model.title) : animated ? 'Motion study' : 'Visual explanation'}</span>
      ${model ? '<button type="button" class="btn small ghost" data-model-mode>Show diagram</button>' : ''}
      <button type="button" class="btn ghost diagram-expand" data-diagram-expand aria-label="Enlarge illustration">Enlarge</button></div>
      ${explore}<div class="diagram-art">${svg}</div>${motion}${sequence}${caption}${description}</figure>`;
  }
  if (s.visual) {
    const vclasses = cls ? `visual ${cls}` : 'visual';
    return `<figure class="${vclasses}">
        <figcaption class="visual-title">Picture this</figcaption>
        <div class="visual-body">${md(s.visual)}</div>
      </figure>`;
  }
  return '';
}

/** The section's diagram as a figure, with the caption polish applied. */
export function diagramFigure(s, cls = '') {
  return enhanceFigure(diagramFigureRaw(s, cls));
}

// Gallery cards jump straight to the model within its lesson.
export function visualGallery(catalog = [], featured = false) {
  const order = ['accretion', 'breeze', 'harmonics'];
  const models = featured ? order.map(id => modelById.get(id)) : [...modelById.values()];
  const cards = models.map(model => {
    const index = catalog.findIndex(entry => entry.file === 'courses/' + model.file + '.json');
    if (index < 0) return '';
    return `<button type="button" class="model-card" data-jump="${model.id}" data-model-course="${index}">
      <canvas width="576" height="288" aria-hidden="true" data-preview="${model.id}"></canvas>
      <strong>${esc(model.title)}</strong>
      ${featured ? '' : `<span>${esc(catalog[index].title)}</span>`}
    </button>`;
  }).join('');
  if (!cards) return '';
  return `<section class="visual-gallery">
    ${featured ? '<div class="gallery-head"><h2>Interactive models</h2><button type="button" data-nav="visuals">Explore all →</button></div>' : ''}
    <div class="model-grid">${cards}</div>
  </section>`;
}

/* ---------------- Reading ---------------- */

export function courseToMarkdown(course) {
  if (!course) return '';
  const lines = [];
  lines.push(`# ${course.meta?.title || 'Course'}`);
  lines.push('');
  lines.push(`**Topic:** ${course.meta?.topic || ''}  `);
  if (course.meta?.level) lines.push(`**Level:** ${course.meta.level}  `);
  if (course.plan?.hook) {
    lines.push('');
    lines.push(`> ${course.plan.hook}`);
    lines.push('');
  }
  if (course.plan?.objectives?.length) {
    lines.push('## Learning Objectives');
    for (const obj of course.plan.objectives) lines.push(`- ${obj}`);
    lines.push('');
  }
  if (course.plan?.prerequisites?.length) {
    lines.push('## Prerequisites');
    for (const p of course.plan.prerequisites) lines.push(`- ${p}`);
    lines.push('');
  }

  if (course.reading?.sections?.length) {
    lines.push('## Course Content');
    lines.push('');
    for (const s of course.reading.sections) {
      lines.push(`### ${s.heading}`);
      lines.push('');
      lines.push(s.body);
      lines.push('');
      if (s.visual) {
        lines.push('*Visual representation:*', '', s.visual);
        lines.push('');
      }
      const cleanSvg = sanitizeDiagram(s.diagram || '');
      if (cleanSvg) {
        lines.push(cleanSvg);
        lines.push('');
      }
      if (s.questions?.length) {
        lines.push('**Check-in Questions:**');
        for (const q of s.questions) {
          lines.push(`- **Q:** ${q.q}`);
          if (q.hint) lines.push(`  - *Hint:* ${q.hint}`);
          lines.push(`  - **Answer:** ${q.answer}`);
        }
        lines.push('');
      }
    }
  }

  if (course.enrichment?.mnemonics?.length) {
    lines.push('## Memory Aids');
    for (const m of course.enrichment.mnemonics) {
      lines.push(`- **${m.for}:** ${m.aid}`);
    }
    lines.push('');
  }

  if (course.quizzes?.sections?.length) {
    lines.push('## Practice Quizzes');
    lines.push('');
    for (const s of course.quizzes.sections) {
      for (const q of s.questions) {
        lines.push(`**Q:** ${q.q}`);
        for (let i = 0; i < q.choices.length; i++) {
          const marker = i === q.answer ? '[x]' : '[ ]';
          lines.push(`- ${marker} ${q.choices[i]}`);
        }
        lines.push(`*Explanation:* ${q.explain}`);
        lines.push('');
      }
    }
  }

  if (course.slides?.sections?.length) {
    lines.push('## Lecture Slides');
    lines.push('');
    for (const s of course.slides.sections) {
      lines.push(`### ${s.title}`);
      for (const b of s.bullets) lines.push(`- ${b}`);
      if (s.notes) lines.push(`\n*Speaker Notes:* ${s.notes}`);
      if (s.visual) lines.push('', '*Visual representation:*', '', s.visual);
      lines.push('');
    }
  }

  if (course.enrichment?.turns?.length) {
    lines.push('## Audio Dialogue');
    lines.push('');
    for (const t of course.enrichment.turns) {
      const spk = t.speaker === 'teacher' ? 'Teacher' : 'Student';
      lines.push(`**${spk}:** ${t.line}`);
      lines.push('');
    }
  }

  const sources = courseSources(course);
  if (sources.length) {
    lines.push('## Further reading', '');
    for (const source of sources) lines.push(`- ${source.title.replace(/[\r\n]/g, ' ')}: <${source.url}>`);
    lines.push('');
  }
  return lines.join('\n');
}

/* ---------------- Reading ---------------- */

export function renderReading(course, notesMap = {}, unsavedNotes = {}, quizAttempt) {
  const secs = course.reading.sections.map((s, i) => `
    <section class="card reading-sec" data-sec="${esc(s.id)}" id="quiz-reading-${i}" tabindex="-1" aria-label="${esc(s.heading)}">
      ${sectionHead(i + 1, s.heading, 'Reading')}
      ${quizAttempt?.reviewSection === i ? `<button type="button" class="btn ghost small quiz-return" data-view="quiz">Back to question ${quizAttempt.lastQuestion + 1}</button>` : ''}
      <div class="prose">${md(s.body)}</div>
      ${diagramFigureRaw(s)}
      ${s.simulation === 'bell-circuit' ? circuitLab(s, i) : ''}
      ${s.questions?.length ? `<div class="checkins">
        <h4 class="checkins-title">Check yourself</h4>
        ${s.questions.map((q, qi) => `
          <div class="checkin" role="group" aria-labelledby="checkin-${i}-${qi}">
            <p class="checkin-prompt" id="checkin-${i}-${qi}"><span class="checkin-number">Q${qi + 1}</span> ${esc(q.q)}</p>
            <div class="checkin-reveals">
              <details class="checkin-hint"><summary>Hint</summary><p>${esc(q.hint)}</p></details>
              <details class="checkin-answer"><summary>Answer</summary><p>${esc(q.answer)}</p></details>
            </div>
          </div>`).join('')}
      </div>` : ''}
      <div class="sec-notes">
        <details class="notes-wrapper" ${notesMap[s.id] ? 'open' : ''}>
          <summary>My notes</summary>
          <textarea class="note-input" data-sec-note="${esc(s.id)}" placeholder="What do you want to remember?">${esc(notesMap[s.id] || '')}</textarea>
          <p class="note-status muted small" role="status">${Object.prototype.hasOwnProperty.call(unsavedNotes, s.id) ? 'Not saved. Your draft is still here. Edit it to try again or copy it before closing this tab.' : ''}</p>
        </details>
      </div>
    </section>`).join('');
  const mn = (course.enrichment.mnemonics?.length) ? `
    <section class="card"><div class="sec-kicker">Memory aids</div>
      ${course.enrichment.mnemonics.map(m => `
        <div class="mnemonic"><div class="mn-for">${esc(m.for)}</div><div class="mn-aid">${esc(m.aid)}</div></div>`).join('')}
    </section>` : '';
  return secs + mn;
}

function wireReading(root, course, onSaveNote) {
  wireCircuitLabs(root, course);
  if (!onSaveNote) return;
  root.querySelectorAll('[data-sec-note]').forEach(textarea => {
    textarea.addEventListener('input', () => {
      const secId = textarea.dataset.secNote;
      const status = textarea.parentElement.querySelector('.note-status');
      try {
        onSaveNote(secId, textarea.value);
        if (status) status.textContent = 'Saved in this browser.';
      } catch {
        if (status) status.textContent = 'Not saved. Your draft is still here. Edit it to try again or copy it before closing this tab.';
      }
    });
  });
}

/* ---------------- Quiz ---------------- */

function quizScore(questions, answers) {
  const correct = questions.filter((q, i) => answers[i] === q.answer).length;
  const answered = answers.filter(Number.isInteger).length;
  return `<strong class="quiz-score" data-score>${correct} correct</strong>
    <span data-answered>${answered} of ${questions.length} answered</span>`;
}

function quizQuestion(q, index, picked, sectionIndex, heading) {
  const answered = Number.isInteger(picked);
  const correct = picked === q.answer;
  const choices = q.choices.map((choice, ci) => {
    const mark = answered && ci === q.answer ? ' right' : answered && ci === picked ? ' wrong' : '';
    return `<button type="button" class="choice${mark}" data-ci="${ci}" ${answered ? 'disabled' : ''}><span class="choice-key">${'ABCD'[ci]}</span> ${esc(choice)}</button>`;
  }).join('');
  const feedback = answered ? `<div class="quiz-feedback ${correct ? 'quiz-correct' : 'quiz-incorrect'}" tabindex="-1" role="group" aria-labelledby="quiz-verdict-${index}" aria-describedby="quiz-result-${index} quiz-reason-${index}">
    <strong class="quiz-verdict" id="quiz-verdict-${index}">${correct ? 'Correct' : 'Incorrect'}</strong>
    <dl class="quiz-answer-summary" id="quiz-result-${index}"><dt>Your answer</dt><dd>${esc(q.choices[picked])}</dd>
      ${correct ? '' : `<dt>Correct answer</dt><dd>${esc(q.choices[q.answer])}</dd>`}</dl>
    <p class="quiz-explain" id="quiz-reason-${index}">${esc(q.explain)}</p>
    ${!correct && sectionIndex >= 0 ? `<button type="button" class="btn ghost small quiz-review" data-view="reading" data-review-section="${sectionIndex}">Review lesson · ${esc(heading)}</button>` : ''}
  </div>` : '';
  return `<p class="quiz-prompt" id="quiz-prompt-${index}">${esc(q.q)}</p><div class="quiz-choices">${choices}</div>${feedback}`;
}

export function renderQuiz(course, attempt = { answers: [] }) {
  const questions = course.quizzes.sections.flatMap(s => s.questions);
  let n = 0;
  const secs = course.quizzes.sections.map((s, si) => {
    const sectionIndex = course.reading.sections.findIndex(r => r.id === s.id);
    const heading = course.reading.sections[sectionIndex]?.heading || s.id;
    return `<section class="card quiz-sec" data-sec="${esc(s.id)}">
      ${sectionHead(si + 1, heading, 'Quiz')}
      ${s.questions.map(q => {
        const qi = n++;
        return `<div class="quiz-q" id="quiz-question-${qi}" data-qi="${qi}" data-reading-index="${sectionIndex}" role="group" aria-labelledby="quiz-prompt-${qi}" tabindex="-1">
          ${quizQuestion(q, qi, attempt.answers[qi], sectionIndex, heading)}</div>`;
      }).join('')}
    </section>`;
  }).join('');
  return `<div class="quiz-scorebar"><div class="quiz-result" role="status">${quizScore(questions, attempt.answers)}</div>
    <button type="button" class="btn ghost small" data-quiz-restart ${attempt.answers.length ? '' : 'disabled'}>Restart quiz</button></div>` + secs;
}

function wireQuiz(root, course, attempt = { answers: [] }) {
  const questions = course.quizzes.sections.flatMap(s => s.questions);
  root.addEventListener('click', e => {
    if (e.target.closest('[data-quiz-restart]')) {
      attempt.answers.length = 0;
      attempt.lastQuestion = null;
      attempt.reviewSection = null;
      root.innerHTML = renderQuiz(course, attempt);
      root.querySelector('.quiz-q')?.focus();
      return;
    }
    const btn = e.target.closest('.choice');
    if (!btn) return;
    const card = btn.closest('.quiz-q');
    const index = Number(card.dataset.qi);
    if (Number.isInteger(attempt.answers[index])) return;
    const sectionIndex = Number(card.dataset.readingIndex);
    const picked = Number(btn.dataset.ci);
    attempt.answers[index] = picked;
    attempt.lastQuestion = index;
    card.innerHTML = quizQuestion(questions[index], index, picked, sectionIndex, course.reading.sections[sectionIndex]?.heading);
    root.querySelector('.quiz-result').innerHTML = quizScore(questions, attempt.answers);
    root.querySelector('[data-quiz-restart]').disabled = false;
    const feedback = card.querySelector('.quiz-feedback');
    feedback.focus({ preventScroll: true });
    feedback.scrollIntoView({ block: 'nearest' });
  });
}

/* ---------------- Slides ---------------- */

export function renderSlides(course) {
  const readingById = new Map((course.reading?.sections || []).map(s => [s.id, s]));
  return `<div class="slides">` + course.slides.sections.map((s, i) => {
    const reading = readingById.get(s.id) || {};
    // The slide shows its reading section's diagram, captioned by the slide's own visual cue.
    const fig = diagramFigureRaw({ ...reading, visual: reading.visual || s.visual }, 'slide-visual');
    return `
    <section class="card slide">
      <div class="slide-top"><span class="sec-num">${i + 1}</span><h3>${esc(s.title)}</h3></div>
      <ul class="slide-bullets">${s.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
      ${fig}
      <details class="notes"><summary>Speaker notes</summary><p>${esc(s.notes)}</p></details>
    </section>`;}).join('') + `</div>`;
}

/* ---------------- Audio ---------------- */

export function renderAudio(course) {
  const turns = course.enrichment.turns.map((t, i) => `
    <div class="turn ${t.speaker}" data-turn="${i}">
      <span class="speaker">${t.speaker === 'teacher' ? 'Teacher' : 'Student'}</span>
      <p>${esc(t.line)}</p>
    </div>`).join('');
  return `
    <section class="card audio-card">
      <div class="audio-head">
        <div><div class="sec-kicker">Audio lesson</div><h3>${esc(course.enrichment.audioTitle)}</h3></div>
        <div class="audio-controls">
          <button class="btn" data-audio="play">Play</button>
          <button class="btn ghost" data-audio="stop">Stop</button>
        </div>
      </div>
      <p class="muted">Press Play to hear the conversation. You can follow along below.</p>
      <div class="dialogue">${turns}</div>
    </section>`;
}

function pickVoices() {
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return [null, null];
  // Prefer two distinct English voices.
  const en = voices.filter(v => v.lang.startsWith('en'));
  const pool = en.length >= 2 ? en : voices;
  const teacher = pool.find(v => /male|daniel|david|alex|fred|google uk english male/i.test(v.name)) || pool[0];
  let student = pool.find(v => v !== teacher && /female|zira|samantha|victoria|karen|moira/i.test(v.name));
  if (!student) student = pool.find(v => v !== teacher) || pool[0];
  return [teacher, student];
}

let activeAudio = null;

function finishAudio() {
  activeAudio.turn?.classList.remove('active');
  activeAudio.playBtn.disabled = false;
  activeAudio.playBtn.textContent = 'Play';
  activeAudio = null;
}

export function disposeAudio() {
  if (!activeAudio) return;
  // Invalidate this run before cancel can deliver end/error callbacks.
  finishAudio();
  speechSynthesis.cancel();
}

function wireAudio(root, course) {
  const playBtn = root.querySelector('[data-audio="play"]');
  const stopBtn = root.querySelector('[data-audio="stop"]');
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
    playBtn.disabled = stopBtn.disabled = true;
    playBtn.textContent = 'Speech unavailable';
    return;
  }
  speechSynthesis.getVoices();
  const say = (text, voice) => new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate = 1.02;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
  });
  playBtn?.addEventListener('click', async () => {
    disposeAudio();
    const playback = { playBtn, turn: null };
    activeAudio = playback;
    playBtn.disabled = true;
    playBtn.textContent = 'Playing…';
    try {
      const [teacherV, studentV] = pickVoices();
      for (const [i, t] of course.enrichment.turns.entries()) {
        playback.turn = root.querySelector(`[data-turn="${i}"]`);
        playback.turn?.classList.add('active');
        playback.turn?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        const finished = await say(t.line, t.speaker === 'teacher' ? teacherV : studentV);
        if (activeAudio !== playback || !finished) break;
        playback.turn?.classList.remove('active');
      }
    } finally {
      if (activeAudio === playback) finishAudio();
    }
  });
  stopBtn?.addEventListener('click', disposeAudio);
}

/* ---------------- Mind map ---------------- */

export function renderMindmap(course) {
  const nodes = course.enrichment.nodes;
  const byParent = new Map();
  for (const n of nodes) {
    const key = n.parent;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(n);
  }
  const roots = byParent.get(null) || [];
  // Avoid a reserved string root id and recursion limits for valid deep trees.
  const stack = [];
  for (let i = roots.length - 1; i >= 0; i--) stack.push({ n: roots[i], depth: 0 });
  let tree = '';
  while (stack.length) {
    const item = stack.pop();
    if (typeof item === 'string') { tree += item; continue; }
    const { n, depth } = item;
    tree += `<li class="mnode" style="--d:${depth}"><details ${depth < 2 ? 'open' : ''}>
      <summary><span class="mlabel">${esc(n.label)}</span></summary><p class="mnote">${esc(n.note)}</p>`;
    stack.push('</details></li>');
    const children = byParent.get(n.id) || [];
    if (children.length) {
      tree += '<ul>';
      stack.push('</ul>');
      for (let i = children.length - 1; i >= 0; i--) stack.push({ n: children[i], depth: depth + 1 });
    }
  }
  return `<section class="card">
    <div class="sec-kicker">Mind map</div>
    <p class="muted">Select a topic to read the short explanation underneath.</p>
    <ul class="mindmap">${tree}</ul>
  </section>`;
}

/* ---------------- Flashcards ---------------- */

export function getFlashcards(course) {
  const cards = [];
  if (course?.reading?.sections) {
    for (const s of course.reading.sections) {
      if (s.questions) {
        for (const q of s.questions) {
          cards.push({
            front: q.q,
            back: q.answer,
            hint: q.hint || '',
            category: s.heading || 'Check-in'
          });
        }
      }
      if (s.visual || s.diagram) {
        cards.push({
          front: `Picture this: ${s.heading || 'a key idea'}`,
          back: s.visual || '',
          backHtml: diagramFigureRaw(s, 'fc-diagram'),
          hint: '',
          category: 'Visual'
        });
      }
    }
  }
  if (course?.enrichment?.mnemonics) {
    for (const m of course.enrichment.mnemonics) {
      if (m.for && m.aid) {
        cards.push({
          front: m.for,
          back: m.aid,
          hint: '',
          category: 'Mnemonic'
        });
      }
    }
  }
  if (course?.enrichment?.nodes) {
    for (const n of course.enrichment.nodes) {
      if (n.label && n.note) {
        cards.push({
          front: n.label,
          back: n.note,
          hint: '',
          category: 'Concept'
        });
      }
    }
  }
  return cards;
}

export function renderFlashcards(course) {
  const cards = getFlashcards(course);
  if (!cards.length) {
    return `<section class="card"><p class="muted">No flashcards available for this course.</p></section>`;
  }
  return `<section class="card flashcards-card">
    <div class="fc-head">
      <div><div class="sec-kicker">This session</div><h3>Flashcards</h3></div>
      <div class="fc-stats">
        <span class="fc-counter"><span id="fc-idx">1</span> / ${cards.length}</span>
        <span class="fc-mastered-tag">Mastered: <span id="fc-mastered-count">0</span>/${cards.length}</span>
      </div>
    </div>
    <div class="fc-stage">
      <div class="fc-card-container" id="fc-card" tabindex="0" role="button" aria-label="Flashcard. Click to flip.">
        <div class="fc-card-inner">
          <div class="fc-card-front">
            <span class="tag fc-cat" id="fc-cat">${esc(cards[0].category)}</span>
            <div class="fc-content" id="fc-front">${esc(cards[0].front)}</div>
            <div class="fc-hint-box" id="fc-hint-box" hidden><span class="tag">Hint</span> <span id="fc-hint-text">${esc(cards[0].hint)}</span></div>
            <div class="fc-flip-prompt">Tap the card or press Enter to see the answer.</div>
          </div>
          <div class="fc-card-back">
            <span class="tag good fc-cat">Answer</span>
            <div class="fc-content" id="fc-back">${cards[0].backHtml || esc(cards[0].back)}</div>
            <div class="fc-flip-prompt">Tap again to see the question.</div>
          </div>
        </div>
      </div>
    </div>
    <div class="fc-controls">
      <button class="btn ghost" id="fc-prev" disabled>← Previous</button>
      ${cards[0].hint ? `<button class="btn ghost" id="fc-hint-btn">Show Hint</button>` : `<button class="btn ghost" id="fc-hint-btn" hidden>Show Hint</button>`}
      <button class="btn ghost" id="fc-shuffle">Shuffle</button>
      <button class="btn primary" id="fc-next">Next →</button>
    </div>
    <div class="fc-mastery-actions">
      <button class="btn small danger" id="fc-again-btn">Need Practice ✗</button>
      <button class="btn small primary" id="fc-mastered-btn">Mastered ✓</button>
    </div>
  </section>`;
}

function wireFlashcards(root, course) {
  const cards = getFlashcards(course);
  if (!cards.length) return;
  let idx = 0;
  let isFlipped = false;
  // Card objects survive shuffling, even when two prompts have identical text.
  const mastered = new Set();

  const cardEl = root.querySelector('#fc-card');
  const catEl = root.querySelector('#fc-cat');
  const frontEl = root.querySelector('#fc-front');
  const backEl = root.querySelector('#fc-back');
  const hintBoxEl = root.querySelector('#fc-hint-box');
  const hintTextEl = root.querySelector('#fc-hint-text');
  const hintBtn = root.querySelector('#fc-hint-btn');
  const idxEl = root.querySelector('#fc-idx');
  const prevBtn = root.querySelector('#fc-prev');
  const nextBtn = root.querySelector('#fc-next');
  const shuffleBtn = root.querySelector('#fc-shuffle');
  const masteredCountEl = root.querySelector('#fc-mastered-count');
  const againBtn = root.querySelector('#fc-again-btn');
  const masteredBtn = root.querySelector('#fc-mastered-btn');

  function updateCard() {
    isFlipped = false;
    cardEl?.classList.remove('flipped');
    const card = cards[idx];
    if (catEl) catEl.textContent = card.category;
    if (frontEl) frontEl.textContent = card.front;
    if (backEl) {
      // backHtml is only ever produced by diagramFigure(), whose SVG is sanitized.
      if (card.backHtml) backEl.innerHTML = card.backHtml;
      else backEl.textContent = card.back;
    }
    if (idxEl) idxEl.textContent = String(idx + 1);

    if (hintBoxEl) hintBoxEl.hidden = true;
    if (hintBtn) {
      if (card.hint) {
        hintBtn.hidden = false;
        hintBtn.textContent = 'Show Hint';
      } else {
        hintBtn.hidden = true;
      }
    }
    if (hintTextEl) hintTextEl.textContent = card.hint || '';

    if (prevBtn) prevBtn.disabled = idx === 0;
    if (nextBtn) nextBtn.disabled = idx === cards.length - 1;

    if (masteredBtn) {
      if (mastered.has(card)) {
        masteredBtn.classList.add('good');
      } else {
        masteredBtn.classList.remove('good');
      }
    }
  }

  cardEl?.addEventListener('click', () => {
    isFlipped = !isFlipped;
    cardEl.classList.toggle('flipped', isFlipped);
  });

  cardEl?.addEventListener('keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      isFlipped = !isFlipped;
      cardEl.classList.toggle('flipped', isFlipped);
    }
  });

  hintBtn?.addEventListener('click', e => {
    e.stopPropagation();
    if (!hintBoxEl) return;
    hintBoxEl.hidden = !hintBoxEl.hidden;
    hintBtn.textContent = hintBoxEl.hidden ? 'Show Hint' : 'Hide Hint';
  });

  prevBtn?.addEventListener('click', () => {
    if (idx > 0) { idx--; updateCard(); }
  });

  nextBtn?.addEventListener('click', () => {
    if (idx < cards.length - 1) { idx++; updateCard(); }
  });

  shuffleBtn?.addEventListener('click', () => {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    idx = 0;
    updateCard();
  });

  masteredBtn?.addEventListener('click', () => {
    mastered.add(cards[idx]);
    if (masteredCountEl) masteredCountEl.textContent = String(mastered.size);
    if (idx < cards.length - 1) {
      idx++;
    }
    updateCard();
  });

  againBtn?.addEventListener('click', () => {
    mastered.delete(cards[idx]);
    if (masteredCountEl) masteredCountEl.textContent = String(mastered.size);
    if (idx < cards.length - 1) {
      idx++;
    }
    updateCard();
  });

  updateCard();
}

/* ---------------- dispatch ---------------- */

export const VIEWS = [
  { id: 'reading', label: 'Read' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'slides', label: 'Slides' },
  { id: 'audio', label: 'Audio' },
  { id: 'mindmap', label: 'Mind map' },
  { id: 'flashcards', label: 'Flashcards' },
];

function renderViewRaw(name, course, options = {}) {
  switch (name) {
    case 'reading': return renderReading(course, options.notesMap, options.unsavedNotes, options.quizAttempt);
    case 'quiz': return renderQuiz(course, options.quizAttempt);
    case 'slides': return renderSlides(course);
    case 'audio': return renderAudio(course);
    case 'mindmap': return renderMindmap(course);
    case 'flashcards': return renderFlashcards(course);
    default: return '<p class="muted">Unknown view.</p>';
  }
}

/**
 * Render a view to HTML. Diagram figures in the output get the caption
 * polish (see enhanceFigure); non-string results pass through untouched.
 */
export function renderView(name, course, options = {}) {
  const html = renderViewRaw(name, course, options);
  if (typeof html !== 'string') return html;
  // Enhance every diagram caption block in the view HTML
  return html.replace(/<figure class="diagram[\s\S]*?<\/figure>/g, (block) => enhanceFigure(block));
}

export function wireView(name, root, course, options = {}) {
  if (name === 'reading') wireReading(root, course, options.onSaveNote);
  if (name === 'quiz') wireQuiz(root, course, options.quizAttempt);
  if (name === 'audio') wireAudio(root, course);
  if (name === 'flashcards') wireFlashcards(root, course);
  if (name === 'reading' || name === 'slides') wireDiagrams(root);
}
