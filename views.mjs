// Learnway views: the five Learn-Your-Way representations rendered from course JSON.
// renderView(name, course) -> HTML string. wireView(name, root) attaches interactivity.
'use strict';

import { sanitizeDiagram } from './pipeline.mjs';
import { DIAGRAM_DURATION_SECONDS, wireDiagrams } from './diagram-player.mjs';
import { circuitLab, wireCircuitLabs } from './circuit-lab.mjs';
import { modelById } from './models/index.mjs';
import { localDay, markRevealed, practiceRound, recallScore, recordAnswer, restoreCards } from './practice.mjs';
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
      <p class="model-predict"><strong>Predict, then test</strong> ${esc(model.tryIt)}</p>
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
      <details><summary>What the model shows</summary><p>${esc(model.caption)}</p></details>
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
  const checkKey = [], quizKey = [];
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
          const n = checkKey.length + 1;
          lines.push(`- **Check ${n}.** ${q.q}`);
          if (q.hint) lines.push(`  - *Hint:* ${q.hint}`);
          checkKey.push(`${n}. ${q.answer}`);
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
        const n = quizKey.length + 1;
        lines.push(`**Question ${n}.** ${q.q}`);
        for (let i = 0; i < q.choices.length; i++) {
          lines.push(`- ${'ABCD'[i]}. ${q.choices[i]}`);
        }
        quizKey.push(`${n}. **${'ABCD'[q.answer]}. ${q.choices[q.answer]}** — ${q.explain}`);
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

  const task = course.enrichment?.application;
  if (task) lines.push('## Final challenge', '', task.prompt, '', '*Hint:* ' + task.hint, '');
  if (checkKey.length || quizKey.length || task) lines.push('## Answer key', '');
  if (checkKey.length) lines.push('### Reading check-ins', '', ...checkKey, '');
  if (quizKey.length) lines.push('### Quiz explanations', '', ...quizKey, '');
  if (task) lines.push('### One way to solve the challenge', '', task.example, '');
  const sources = courseSources(course);
  if (sources.length) {
    lines.push('## Further reading', '');
    for (const source of sources) lines.push(`- ${source.title.replace(/[\r\n]/g, ' ')}: <${source.url}>`);
    lines.push('');
  }
  return lines.join('\n');
}

/* ---------------- Reading ---------------- */

const responseWarning = 'Only in this tab. Copy your answer before reloading or closing.';

function writtenResponse(id, labelId, responses) {
  const { text, unsaved } = responses?.read(id) || {};
  return `<div class="written-response">
    <textarea rows="2" aria-labelledby="${labelId}" data-response="${esc(id)}" placeholder="Your reasoning (optional)…">${esc(text)}</textarea>
    <small role="status" class="muted">${unsaved ? responseWarning : text ? 'Saved in this browser.' : ''}</small>
  </div>`;
}

function application(task, responses) {
  if (!task) return '';
  return `<section class="card application" id="course-application" tabindex="-1" aria-labelledby="application-title">
    <div class="sec-kicker">Final challenge</div>
    <h3 id="application-title">Put it to work</h3>
    <p id="application-prompt">${esc(task.prompt)}</p>
    ${writtenResponse(JSON.stringify(['application', task.prompt]), 'application-prompt', responses)}
    <div class="checkin-reveals">
      <details><summary>Hint</summary><p>${esc(task.hint)}</p></details>
      <details class="checkin-answer"><summary>Compare with a worked example</summary>
        <p>${esc(task.example)}</p>
        <p>Which step supports your conclusion? Revise your answer if you missed a condition or made a different assumption.</p>
      </details>
    </div>
  </section>`;
}

export function renderReading(course, notesMap = {}, unsavedNotes = {}, quizAttempt, responses) {
  const secs = course.reading.sections.map((s, i) => `
    <section class="card reading-sec" data-sec="${esc(s.id)}" id="quiz-reading-${i}" tabindex="-1" aria-label="${esc(s.heading)}">
      ${sectionHead(i + 1, s.heading, 'Reading')}
      ${quizAttempt?.reviewSection === i ? `<button type="button" class="btn ghost small quiz-return" data-view="quiz">Back to question ${quizAttempt.lastQuestion + 1}</button>` : ''}
      <div class="prose">${md(s.body)}</div>
      ${diagramFigureRaw(s)}
      ${s.simulation === 'bell-circuit' ? circuitLab(s, i) : ''}
      ${s.questions?.length ? `<div class="checkins">
        <h4 class="checkins-title">Check yourself</h4>
        <small class="muted">Answer from memory, then compare your reasoning. Written answers stay in this browser.</small>
        ${s.questions.map((q, qi) => `
          <div class="checkin" role="group" aria-labelledby="checkin-${i}-${qi}">
            <p class="checkin-prompt" id="checkin-${i}-${qi}"><span class="checkin-number">Q${qi + 1}</span> ${esc(q.q)}</p>
            ${writtenResponse(JSON.stringify([s.id, qi, q.q]), `checkin-${i}-${qi}`, responses)}
            <div class="checkin-reveals">
              <details class="checkin-hint"><summary>Hint</summary><p>${esc(q.hint)}</p></details>
              <details class="checkin-answer"><summary>Answer</summary><p>${esc(q.answer)}</p></details>
            </div>
          </div>`).join('')}
      </div>` : ''}
      <div class="sec-notes">
        <details class="notes-wrapper" ${notesMap[s.id] ? 'open' : ''}>
          <summary>My notes</summary>
          <textarea class="note-input" data-sec-note="${esc(s.id)}" aria-label="Notes for ${esc(s.heading)}" placeholder="What changed your mind? What would you try next?">${esc(notesMap[s.id] || '')}</textarea>
          <p class="note-status muted small" role="status">${Object.prototype.hasOwnProperty.call(unsavedNotes, s.id) ? 'Not saved. Your draft is still here. Edit it to try again or copy it before closing this tab.' : ''}</p>
        </details>
      </div>
      ${course.quizzes?.sections[i] ? `<button type="button" class="btn ghost small lesson-practice" data-view="quiz" data-practice-section="${i}">Practise lesson ${i + 1} →</button>` : ''}
    </section>`).join('');
  const mn = (course.enrichment.mnemonics?.length) ? `
    <section class="card"><div class="sec-kicker">Memory aids</div>
      ${course.enrichment.mnemonics.map(m => `
        <div class="mnemonic"><div class="mn-for">${esc(m.for)}</div><div class="mn-aid">${esc(m.aid)}</div></div>`).join('')}
    </section>` : '';
  return secs + application(course.enrichment.application, responses) + mn;
}

function wireReading(root, course, onSaveNote, responses) {
  wireCircuitLabs(root, course);
  if (responses) root.querySelectorAll('[data-response]').forEach(field => {
    field.addEventListener('input', () => {
      const status = field.nextElementSibling;
      try {
        responses.save(field.dataset.response, field.value);
        status.textContent = field.value ? 'Saved in this browser.' : '';
      } catch {
        status.textContent = responseWarning;
      }
    });
  });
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

// Keep original question numbers and first answers intact during a retry.
function quizRound(questions, attempt) {
  const answers = attempt.retry?.answers ?? attempt.answers;
  const indices = attempt.retry?.indices ?? questions.map((_, i) => i);
  const answered = indices.filter(i => Number.isInteger(answers[i]));
  const missed = answered.filter(i => answers[i] !== questions[i].answer);
  return { answers, indices, missed, count: answered.length, correct: answered.length - missed.length };
}

function quizBar(round, attempt) {
  const { correct, count, indices, missed } = round;
  const today = localDay();
  const weekly = recallScore(attempt);
  return `<div class="quiz-result" role="status">
    ${attempt.retry ? `<span>${attempt.retry.daily ? 'Daily review' : 'Practice round'}</span>` : ''}
    <strong class="quiz-score" data-score>${correct} correct</strong>
    <span data-answered>${count} of ${indices.length} answered</span>
    ${attempt.reviews?.some(item => item?.missed === today) ? '<span class="small">Review today’s misses in the library tomorrow.</span>' : ''}
    ${weekly.due ? `<span class="small" data-recall-score>Day 7 · ${weekly.correct} correct on the first choice · ${weekly.tested} of ${weekly.due} original misses tested</span>` : ''}
    <span class="small" data-resume-time>${attempt.resumeMs != null ? `Last review opened in ${attempt.resumeMs} ms` : ''}</span>
  </div>
  <div class="quiz-round">
    ${attempt.retry ? `<span class="small">First try · ${attempt.retry.firstCorrect} of ${attempt.retry.firstCount} answered correctly</span>
      ${attempt.retry.daily ? '<button type="button" class="btn ghost small" data-action="end-review">Back to quiz</button>' :
        '<button type="button" class="btn ghost small" data-quiz-original>Back to original quiz</button>'}` : `
      <label><input type="checkbox" data-quiz-recall ${attempt.recall ? 'checked' : ''}> Hide choices until I’m ready</label>
      ${missed.length ? `<button type="button" class="btn primary small" data-quiz-retry>Practise missed (${missed.length})</button>` : ''}
      <button type="button" class="btn ghost small" data-quiz-restart title="Clear this quiz and its scheduled reviews" ${count ? '' : 'disabled'}>Restart quiz</button>`}
  </div>`;
}

function quizFinish(round, course, retry) {
  if (!round.indices.length || round.count !== round.indices.length) return '';
  const n = round.missed.length;
  return `<strong>${round.correct} of ${round.count} correct${retry ? ' in practice' : ' on the first try'}.</strong>
    ${n ? `<span>Explain the reasoning before looking at the choices.</span>
      <button type="button" class="btn primary small" data-quiz-retry>Try the ${n} missed ${n === 1 ? 'question' : 'questions'} again</button>` :
      course.enrichment?.application ? '<button type="button" class="btn primary small" data-view="reading" data-application>Try the final challenge →</button>' :
      '<button type="button" class="btn ghost small" data-view="flashcards">Practise with flashcards →</button>'}
    ${retry?.daily ? '<button type="button" class="btn ghost small" data-nav="library">Back to library</button>' :
      retry ? '<button type="button" class="btn ghost small" data-quiz-original>Return to first attempt</button>' : ''}`;
}

function quizQuestion(q, index, picked, sectionIndex, heading, recall) {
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
  const options = `<div class="quiz-choices">${choices}</div>`;
  return `<p class="quiz-prompt" id="quiz-prompt-${index}">${esc(q.q)}</p>
    ${recall && !answered ? `<details class="quiz-recall"><summary>Show choices</summary>${options}</details>` : options}${feedback}`;
}

export function renderQuiz(course, attempt = { answers: [] }) {
  const questions = course.quizzes.sections.flatMap(s => s.questions);
  const round = quizRound(questions, attempt);
  const visible = new Set(round.indices);
  let n = 0;
  const secs = course.quizzes.sections.map((s, si) => {
    const sectionIndex = course.reading.sections.findIndex(r => r.id === s.id);
    const heading = course.reading.sections[sectionIndex]?.heading || s.id;
    const items = s.questions.map(q => {
      const qi = n++;
      if (!visible.has(qi)) return '';
      return `<div class="quiz-q" id="quiz-question-${qi}" data-qi="${qi}" data-reading-index="${sectionIndex}" role="group" aria-labelledby="quiz-prompt-${qi}" tabindex="-1">
        ${quizQuestion(q, qi, round.answers[qi], sectionIndex, heading, attempt.recall || attempt.retry)}</div>`;
    }).join('');
    return items ? `<section class="card quiz-sec" data-sec="${esc(s.id)}">
      ${sectionHead(si + 1, attempt.recall || attempt.retry ? 'Recall the reasoning' : heading, attempt.retry ? 'Practice round' : 'Quiz')}${items}
    </section>` : '';
  }).join('');
  return `<div class="quiz-scorebar">${quizBar(round, attempt)}</div>${secs}
    <div class="quiz-finish" role="status">${quizFinish(round, course, attempt.retry)}</div>`;
}

function wireQuiz(root, course, attempt = { answers: [] }, onChange) {
  const questions = course.quizzes.sections.flatMap(s => s.questions);
  function refresh(focus) {
    attempt.reviewSection = null;
    markRevealed(attempt);
    onChange?.();
    root.innerHTML = renderQuiz(course, attempt);
    root.querySelector(focus)?.focus();
  }
  root.addEventListener('change', e => {
    if (!e.target.matches('[data-quiz-recall]')) return;
    attempt.recall = e.target.checked;
    refresh('[data-quiz-recall]');
  });
  root.addEventListener('click', e => {
    if (e.target.closest('[data-quiz-retry]')) {
      const round = quizRound(questions, attempt);
      if (!round.missed.length) return;
      const daily = attempt.retry?.daily;
      attempt.retry = practiceRound(questions, attempt, round.missed);
      if (daily) attempt.retry.daily = true;
      attempt.lastQuestion = round.missed[0];
      return refresh('.quiz-q');
    }
    if (e.target.closest('[data-quiz-original]')) {
      attempt.retry = null;
      attempt.lastQuestion = null;
      return refresh('.quiz-q');
    }
    if (e.target.closest('[data-quiz-restart]')) {
      attempt.answers.length = 0;
      attempt.reviews = [];
      delete attempt.resumeMs;
      attempt.lastQuestion = null;
      attempt.retry = null;
      return refresh('.quiz-q');
    }
    const btn = e.target.closest('.choice');
    if (!btn) return;
    const card = btn.closest('.quiz-q');
    const index = Number(card.dataset.qi);
    const answers = attempt.retry?.answers ?? attempt.answers;
    if (Number.isInteger(answers[index])) return;
    const sectionIndex = Number(card.dataset.readingIndex);
    const picked = Number(btn.dataset.ci);
    recordAnswer(attempt, index, picked, questions[index].answer);
    onChange?.();
    card.innerHTML = quizQuestion(questions[index], index, picked, sectionIndex, course.reading.sections[sectionIndex]?.heading);
    const round = quizRound(questions, attempt);
    root.querySelector('.quiz-scorebar').innerHTML = quizBar(round, attempt);
    root.querySelector('.quiz-finish').innerHTML = quizFinish(round, course, attempt.retry);
    const feedback = card.querySelector('.quiz-feedback');
    feedback.focus({ preventScroll: true });
    feedback.scrollIntoView({ block: 'nearest' });
  });
}

/* ---------------- Slides ---------------- */

function recallOption(label, cue) {
  return `<div class="recall-option">
    <label><input type="checkbox" data-recall aria-describedby="recall-cue"> ${label}</label>
    <span id="recall-cue">${cue}</span>
  </div>`;
}

// Each reveal uses a native disclosure. Restore open branches and notes
// when the learner returns to ordinary reading.
function wireRecall(root) {
  const toggle = root.querySelector('[data-recall]');
  const previouslyOpen = new Set();
  toggle?.addEventListener('change', () => {
    root.classList.toggle('recalling', toggle.checked);
    for (const answer of root.querySelectorAll('[data-recall-answer]')) {
      if (toggle.checked && answer.open) previouslyOpen.add(answer);
      answer.open = !toggle.checked && previouslyOpen.has(answer);
    }
    if (!toggle.checked) previouslyOpen.clear();
  });
}

export function renderSlides(course) {
  const readingById = new Map((course.reading?.sections || []).map((s, index) => [s.id, { reading: s, index }]));
  const recall = recallOption('Hide key points', 'Explain each slide from memory, then reveal the key points to check.');
  return `<div class="slides">${recall}` + course.slides.sections.map((s, i) => {
    const { reading = {}, index } = readingById.get(s.id) || {};
    const fig = diagramFigureRaw({ ...reading, visual: reading.visual || s.visual }, 'slide-visual');
    return `
    <section class="card slide">
      <div class="slide-top"><span class="sec-num">${i + 1}</span><h3>${esc(s.title)}</h3></div>
      <details class="slide-points" data-recall-answer open>
        <summary class="recall-summary">Key points</summary>
        <ul class="slide-bullets">${s.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
      </details>
      ${fig}
      <div class="slide-tools">
        <details class="notes" data-recall-answer><summary>Speaker notes</summary><p>${esc(s.notes)}</p></details>
        ${index === undefined ? '' : `<button type="button" class="btn small ghost" data-view="reading" data-lesson="${index}">Read lesson ${index + 1}</button>`}
      </div>
    </section>`;}).join('') + `</div>`;
}

/* ---------------- Audio ---------------- */

export function renderAudio(course) {
  let hasReplies = false;
  const turns = course.enrichment.turns.map((t, i, dialogue) => {
    const speaker = t.speaker === 'teacher' ? 'Teacher' : 'Student';
    const turn = `<div class="turn ${t.speaker}" data-turn="${i}">
      <span class="speaker">${speaker}</span><p>${esc(t.line)}</p>
    </div>`;
    if (!i || !/[?？]/.test(dialogue[i - 1].line)) return turn;
    hasReplies = true;
    return `<details data-recall-answer data-reply="${i}" open>
      <summary class="recall-summary">${speaker}’s reply</summary>${turn}
    </details>`;
  }).join('');
  return `
    <section class="card audio-card">
      <div class="audio-head">
        <div><div class="sec-kicker">Audio lesson</div><h3>${esc(course.enrichment.audioTitle)}</h3></div>
        <div class="audio-controls">
          <button class="btn" data-audio="play">Play</button>
          <button class="btn ghost" data-audio="stop">Stop</button>
        </div>
      </div>
      ${hasReplies ? recallOption('Hide replies', 'Predict each reply before opening it. Playback pauses at hidden replies.') : ''}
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
  activeAudio.resume?.();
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

function waitForReply(playback, reply) {
  playback.playBtn.textContent = 'Paused';
  const summary = reply.querySelector('summary');
  const label = summary.textContent;
  summary.textContent = 'Show reply and continue';
  summary.focus();
  return new Promise(resolve => {
    const reveal = () => { if (reply.open) playback.resume(); };
    // Stop and navigation must also release the loop if the reply stays closed.
    playback.resume = () => {
      reply.removeEventListener('toggle', reveal);
      summary.textContent = label;
      playback.resume = null;
      resolve();
    };
    reply.addEventListener('toggle', reveal);
  });
}

function wireAudio(root, course) {
  const playBtn = root.querySelector('[data-audio="play"]');
  const stopBtn = root.querySelector('[data-audio="stop"]');
  const recall = root.querySelector('[data-recall]');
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
        const reply = recall?.checked && root.querySelector(`[data-reply="${i}"]`);
        if (reply && !reply.open) {
          await waitForReply(playback, reply);
          if (activeAudio !== playback) break;
          playBtn.textContent = 'Playing…';
        }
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
    tree += `<li class="mnode" style="--d:${depth}"><details data-recall-answer ${depth < 2 ? 'open' : ''}>
      <summary><span class="mlabel">${esc(n.label)}</span></summary><p class="mnote">${esc(n.note)}</p></details>`;
    stack.push('</li>');
    const children = byParent.get(n.id) || [];
    if (children.length) {
      tree += '<ul>';
      stack.push('</ul>');
      for (let i = children.length - 1; i >= 0; i--) stack.push({ n: children[i], depth: depth + 1 });
    }
  }
  return `<section class="card">
    <div class="sec-kicker">Mind map</div>
    ${recallOption('Hide explanations', 'Describe each connection in your own words, then select a topic to check.')}
    <ul class="mindmap">${tree}</ul>
  </section>`;
}

/* ---------------- Flashcards ---------------- */

export function getFlashcards(course) {
  const cards = [];
  if (course?.reading?.sections) {
    for (const [index, s] of course.reading.sections.entries()) {
      if (s.questions) {
        for (const q of s.questions) {
          cards.push({
            front: q.q,
            back: q.answer,
            hint: q.hint || '',
            // A lesson heading often states the answer to its own check-in.
            category: `Lesson ${index + 1} · Check-in`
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

function flashcardStudy(course, session) {
  if (session.course !== course) {
    // Keep card identity across shuffles, review rounds and study tabs.
    // Two cards with the same prompt can have different answers.
    Object.assign(session, restoreCards(getFlashcards(course), session.saved), { course });
    delete session.saved;
  }
  return session;
}

function recallCue(card) {
  if (card.category === 'Visual') return 'Sketch the key parts from memory. How do they fit together?';
  if (card.category === 'Concept') return 'Explain this in your own words and give an example.';
  if (card.category === 'Mnemonic') return 'Recall the memory aid. What does each part stand for?';
  return 'Try answering from memory before you use a hint or flip the card.';
}

function flashcardProgress({ deck, round, mastered, practice }) {
  const unrated = deck.cards.length - mastered.size - practice.size;
  const reviewing = round !== deck;
  let recap = '';
  if (round.complete) {
    const next = practice.size ? 'Take a short break, then try the marked cards without hints.'
      : unrated ? 'Pick up with the first card you skipped.'
      : 'Try explaining a key idea from memory tomorrow.';
    recap = `You marked ${mastered.size} of ${deck.cards.length} mastered. ${practice.size} for practice, ${unrated} unrated. ${next}`;
  }
  return { reviewing, recap, showReview: practice.size && (!reviewing || round.complete), showUnrated: round.complete && unrated };
}

export function renderFlashcards(course, session = {}) {
  const { deck, round, mastered, practice } = flashcardStudy(course, session);
  const card = round.cards[round.index];
  if (!card) {
    return `<section class="card"><p class="muted">No flashcards available for this course.</p></section>`;
  }
  const { reviewing, recap, showReview, showUnrated } = flashcardProgress(session);
  return `<section class="card flashcards-card">
    <div class="fc-head">
      <div><div id="fc-mode" class="sec-kicker">${reviewing ? 'Practice round' : 'Full deck'}</div><h3>Flashcards</h3></div>
      <div class="fc-stats" role="status">
        <span class="fc-counter">Card <span id="fc-idx">${round.index + 1}</span> / <span id="fc-total">${round.cards.length}</span></span>
        <span class="fc-mastered-tag">Mastered <span id="fc-mastered-count">${mastered.size}</span> / ${deck.cards.length}</span>
        <span><span id="fc-practice-count">${practice.size}</span> for practice</span>
      </div>
    </div>
    <div class="fc-stage">
      <div class="fc-card-container" id="fc-card" tabindex="0" role="button" aria-labelledby="fc-cat fc-front fc-cue fc-flip">
        <div class="fc-card-inner">
          <div class="fc-card-front">
            <span class="tag fc-cat" id="fc-cat">${esc(card.category)}</span>
            <div class="fc-content" id="fc-front">${esc(card.front)}</div>
            <div class="fc-hint-box" id="fc-hint-box" role="status" hidden><span class="tag">Hint</span> <span id="fc-hint-text">${esc(card.hint)}</span></div>
            <div class="fc-flip-prompt"><span id="fc-cue">${recallCue(card)}</span> <span id="fc-flip">Tap or press Enter to check.</span></div>
          </div>
          <div class="fc-card-back" aria-hidden="true">
            <span class="tag good fc-cat">Answer</span>
            <div class="fc-content" id="fc-back">${card.backHtml || esc(card.back)}</div>
            <div class="fc-flip-prompt" id="fc-compare">What did you miss? Mark it for practice if you needed help. Tap again to see the question.</div>
          </div>
        </div>
      </div>
    </div>
    <div class="fc-controls">
      <button class="btn ghost" id="fc-prev" ${round.index ? '' : 'disabled'}>← Previous</button>
      <button class="btn ghost" id="fc-hint-btn" aria-expanded="false" aria-controls="fc-hint-box" ${card.hint ? '' : 'hidden'}>Show Hint</button>
      <button class="btn ghost" id="fc-shuffle">Shuffle</button>
      <button class="btn primary" id="fc-next" ${round.index === round.cards.length - 1 ? 'disabled' : ''}>Next →</button>
    </div>
    <div class="fc-mastery-actions">
      <button class="btn small danger" id="fc-again-btn" aria-pressed="${practice.has(card)}">Need Practice ✗</button>
      <button class="btn small primary" id="fc-mastered-btn" aria-pressed="${mastered.has(card)}">Mastered ✓</button>
    </div>
    <div class="fc-round-actions">
      <p id="fc-recap" tabindex="-1" ${recap ? '' : 'hidden'}>${recap}</p>
      <button class="btn small ghost" id="fc-review" ${showReview ? '' : 'hidden'}>Practise marked cards</button>
      <button class="btn small ghost" id="fc-unrated" ${showUnrated ? '' : 'hidden'}>First unrated card</button>
      <button class="btn small ghost" id="fc-full" ${reviewing ? '' : 'hidden'}>Back to full deck</button>
    </div>
  </section>`;
}

function wireFlashcards(root, course, session = {}, onChange) {
  const { deck, mastered, practice } = flashcardStudy(course, session);
  if (!deck.cards.length) return;
  const find = selector => root.querySelector(selector);
  const cardEl = find('#fc-card');
  const hint = find('#fc-hint-box');
  const hintBtn = find('#fc-hint-btn');
  const masteredBtn = find('#fc-mastered-btn');
  const againBtn = find('#fc-again-btn');
  const recapEl = find('#fc-recap');
  let flipped = false;

  function showFace(back) {
    flipped = back;
    find('.fc-card-front').setAttribute?.('aria-hidden', String(back));
    find('.fc-card-back').setAttribute?.('aria-hidden', String(!back));
    cardEl.setAttribute?.('aria-labelledby', back ? 'fc-back fc-compare' : 'fc-cat fc-front fc-cue fc-flip');
    hintBtn.hidden = back || !session.round.cards[session.round.index].hint;
  }

  function updateCard(focus = true) {
    const { round } = session;
    const { reviewing, recap, showReview, showUnrated } = flashcardProgress(session);
    const card = round.cards[round.index];
    // Reset instantly so the next answer never flashes during a reverse flip.
    cardEl.classList.add('fc-fresh');
    cardEl.classList.remove('flipped');
    showFace(false);
    find('#fc-cat').textContent = card.category;
    find('#fc-front').textContent = card.front;
    find('#fc-cue').textContent = recallCue(card);
    const back = find('#fc-back');
    if (card.backHtml) back.innerHTML = card.backHtml;
    else back.textContent = card.back;
    hint.hidden = true;
    hintBtn.textContent = 'Show Hint';
    hintBtn.setAttribute?.('aria-expanded', 'false');
    find('#fc-hint-text').textContent = card.hint;
    find('#fc-mode').textContent = reviewing ? 'Practice round' : 'Full deck';
    find('#fc-idx').textContent = String(round.index + 1);
    find('#fc-total').textContent = String(round.cards.length);
    find('#fc-mastered-count').textContent = String(mastered.size);
    find('#fc-practice-count').textContent = String(practice.size);
    find('#fc-prev').disabled = round.index === 0;
    find('#fc-next').disabled = round.index === round.cards.length - 1;
    masteredBtn.setAttribute?.('aria-pressed', String(mastered.has(card)));
    againBtn.setAttribute?.('aria-pressed', String(practice.has(card)));
    if (mastered.has(card)) masteredBtn.classList.add('good');
    else masteredBtn.classList.remove('good');
    recapEl.hidden = !recap;
    recapEl.textContent = recap;
    find('#fc-review').hidden = !showReview;
    find('#fc-unrated').hidden = !showUnrated;
    find('#fc-full').hidden = !reviewing;
    if (focus) {
      onChange?.();
      (recap ? recapEl : cardEl).focus?.();
    }
  }

  function flip() {
    cardEl.classList.remove('fc-fresh');
    cardEl.classList.toggle('flipped', !flipped);
    showFace(!flipped);
  }

  cardEl.addEventListener('click', flip);
  cardEl.addEventListener('keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      flip();
    }
  });

  hintBtn.addEventListener('click', () => {
    hint.hidden = !hint.hidden;
    hintBtn.textContent = hint.hidden ? 'Show Hint' : 'Hide Hint';
    hintBtn.setAttribute('aria-expanded', String(!hint.hidden));
  });

  function go(index) {
    const { round } = session;
    if (index < 0 || index >= round.cards.length) return;
    round.index = index;
    round.complete = false;
    updateCard();
  }

  find('#fc-prev').addEventListener('click', () => go(session.round.index - 1));
  find('#fc-next').addEventListener('click', () => go(session.round.index + 1));
  find('#fc-shuffle').addEventListener('click', () => {
    const { cards } = session.round;
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    go(0);
  });

  function rate(keep, clear) {
    const { round } = session;
    const card = round.cards[round.index];
    clear.delete(card);
    keep.add(card);
    if (round.index < round.cards.length - 1 && mastered.size < deck.cards.length) go(round.index + 1);
    else {
      round.complete = true;
      updateCard();
    }
  }

  masteredBtn.addEventListener('click', () => rate(mastered, practice));
  againBtn.addEventListener('click', () => rate(practice, mastered));
  find('#fc-review').addEventListener('click', () => {
    // A round is a snapshot. Rating a card never moves the next one away.
    if (!practice.size) return;
    session.round = { cards: deck.cards.filter(card => practice.has(card)), index: 0 };
    updateCard();
  });
  find('#fc-unrated').addEventListener('click', () => {
    session.round = deck;
    go(deck.cards.findIndex(card => !mastered.has(card) && !practice.has(card)));
  });
  find('#fc-full').addEventListener('click', () => {
    session.round = deck;
    updateCard();
  });
  updateCard(false);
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
    case 'reading': return renderReading(course, options.notesMap, options.unsavedNotes, options.quizAttempt, options.responses);
    case 'quiz': return renderQuiz(course, options.quizAttempt);
    case 'slides': return renderSlides(course);
    case 'audio': return renderAudio(course);
    case 'mindmap': return renderMindmap(course);
    case 'flashcards': return renderFlashcards(course, options.flashcardSession);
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
  if (name === 'reading') wireReading(root, course, options.onSaveNote, options.responses);
  if (name === 'quiz') wireQuiz(root, course, options.quizAttempt, options.onQuizChange);
  if (name === 'slides' || name === 'mindmap' || name === 'audio') wireRecall(root);
  if (name === 'audio') wireAudio(root, course);
  if (name === 'flashcards') wireFlashcards(root, course, options.flashcardSession, options.onCardsChange);
  if (name === 'reading' || name === 'slides') wireDiagrams(root);
}
