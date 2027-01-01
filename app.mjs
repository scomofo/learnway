// Learnway app shell: library, generation wizard, settings, view switching.
'use strict';
import { DEFAULT_MODEL, MODELS, LEVELS, DEPTHS, generatePlan, generateCourse, validateCourse, PipelineError } from './pipeline.mjs';
import { VIEWS, renderView, wireView, courseToMarkdown, renderSources, esc, disposeDiagrams, disposeAudio } from './views.mjs';
import { createReadAlongs } from './read-along.mjs';
import { visualGallery, paintPreviews } from './views.mjs';
import { cardProgress, dueQuestions, localDay, markRevealed, practiceRound, restoreQuiz } from './practice.mjs';

const LS = { key: 'learnway:key', model: 'learnway:model', courses: 'learnway:courses', notes: 'learnway:notes' };
const $ = sel => document.querySelector(sel);
const noteDrafts = new Map();
const responseDrafts = new Map();
const practiceDrafts = new Map();
const unsavedCourses = new Map();
let screenRevision = 0;
let libraryDay;
let study;
const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const searchText = value => typeof value === 'string' ? value.toLowerCase() : '';

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  // Throws if the write fails or doesn't stick, so the UI can say so
  // instead of showing a fake "Saved."
  set(k, v) {
    const raw = JSON.stringify(v);
    localStorage.setItem(k, raw);
    if (localStorage.getItem(k) !== raw) throw new Error('storage write did not stick');
  },
};

const readingRoom = createReadAlongs(store);

let state = {
  screen: 'library',       // library | read-along | visuals | wizard | course | settings | details
  course: null,            // loaded course object
  courseSource: null,      // saved | included | sample | unsaved, never read from JSON
  practiceId: null,        // included file path or a saved course key
  view: 'reading',
  draft: null,             // approved plan awaiting generation
  searchQuery: '',
  levelFilter: '',
};

/* ---------------- library ---------------- */

function getCourses() {
  // Never overwrite the library with one new course if we failed to read it.
  const raw = localStorage.getItem(LS.courses);
  if (raw === null) return [];
  const list = JSON.parse(raw);
  if (!Array.isArray(list)) throw new Error('Could not read the saved library.');
  return list;
}
function saveCourses(list) { store.set(LS.courses, list); }

function courseKey(course) {
  const meta = course?.meta;
  return typeof meta?.topic === 'string' && typeof meta.createdAt === 'string'
    ? meta.topic + '|' + meta.createdAt : null;
}

function upsertCourse(course) {
  const problems = validateCourse(course);
  if (problems.length) throw new Error('Course failed validation: ' + problems.slice(0, 3).join('; '));
  const list = getCourses();
  const key = courseKey(course);
  const i = list.findIndex(c => courseKey(c) === key);
  if (i >= 0) list[i] = course; else list.unshift(course);
  saveCourses(list);
}

function saveGeneratedCourse(course) {
  const key = courseKey(course);
  try {
    upsertCourse(course);
    unsavedCourses.delete(key);
    return 'saved';
  } catch {
    // The completed result stays available even while the learner frees space.
    unsavedCourses.set(key, course);
    return 'unsaved';
  }
}

function openCourse(course, source, { details, reviewStarted, file } = {}) {
  state.course = course;
  state.courseSource = source;
  state.practiceId = file || 'saved:' + courseKey(course);
  state.view = 'reading';
  state.screen = details ? 'details' : 'course';
  if (reviewStarted != null) {
    const session = studySession(course);
    const original = session.quizAttempt;
    const due = dueQuestions(original);
    if (!due.length) {
      // The included course may have changed since its last visit.
      session.onQuizChange();
      return refreshLibrary('These questions are no longer due for review.');
    }
    const questions = course.quizzes.sections.flatMap(s => s.questions);
    const retry = practiceRound(questions, original, due);
    retry.daily = true;
    // Only the schedule changes during daily review. Resume a learner’s
    // original quiz or manual practice round when they leave it.
    session.quizAttempt = { ...original, retry, lastQuestion: due[0] };
    state.view = 'quiz';
  }
  render();
  if (reviewStarted != null) {
    $('.quiz-q').focus();
    const elapsed = Math.round(performance.now() - reviewStarted);
    study.regularQuiz.resumeMs = elapsed;
    study.quizAttempt.resumeMs = elapsed;
    $('[data-resume-time]').textContent = `Last review opened in ${elapsed} ms`;
    study.onQuizChange();
  }
}

function refreshLibrary(message) {
  state.course = null;
  state.courseSource = null;
  state.screen = 'library';
  render();
  if (message) showErr('library-err', message);
}

function openSavedCourse(key, options) {
  let course;
  try {
    course = getCourses().find(c => courseKey(c) === key);
  } catch {
    refreshLibrary();
    return;
  }
  if (!course) return refreshLibrary('This course is no longer in your library.');
  if (validateCourse(course).length) return refreshLibrary('This saved course is incomplete. Import a complete copy.');
  openCourse(course, 'saved', options);
}

/* ---------------- rendering ---------------- */

function readProgress(key) {
  return practiceDrafts.get(key)?.progress ?? store.get(key, null);
}

function practiceRecord(key) {
  const draft = practiceDrafts.get(key);
  const saved = store.get(key, null);
  let previous = draft?.previous ?? JSON.stringify(saved);
  return {
    saved: draft?.progress ?? saved,
    message: draft ? 'Progress is only in this tab.' : '',
    save(progress) {
      if (JSON.stringify(store.get(key, null)) !== previous) {
        practiceDrafts.delete(key);
        this.message = 'Progress changed in another tab. Reopen the course to use its saved progress. Your latest changes are only on this screen.';
      } else {
        try {
          store.set(key, progress);
          previous = JSON.stringify(progress);
          practiceDrafts.delete(key);
          this.message = '';
        } catch {
          practiceDrafts.set(key, { previous, progress });
          this.message = 'Progress is only in this tab. Free up browser storage and practise again to save it.';
        }
      }
      const status = $('#practice-status');
      if (status) status.textContent = this.message;
    },
  };
}

function studySession(course) {
  if (study?.course !== course) {
    const quiz = practiceRecord('learnway:quiz:' + state.practiceId);
    const cards = practiceRecord('learnway:cards:' + state.practiceId);
    const regularQuiz = restoreQuiz(course, quiz.saved);
    const flashcardSession = { saved: cards.saved };
    study = {
      course,
      regularQuiz,
      quizAttempt: regularQuiz,
      flashcardSession,
      progress: { quiz, flashcards: cards },
      onQuizChange: () => quiz.save(regularQuiz),
      onCardsChange: () => cards.save(cardProgress(flashcardSession)),
      responses: practiceResponses(course),
    };
  }
  return study;
}

function practiceResponses(course) {
  const prefix = 'learnway:response:' + JSON.stringify(courseKey(course)) + ':';
  return {
    read(id) {
      const key = prefix + id;
      if (responseDrafts.has(key)) return { text: responseDrafts.get(key), unsaved: true };
      const value = store.get(key, '');
      return { text: typeof value === 'string' ? value : '' };
    },
    save(id, text) {
      const key = prefix + id;
      responseDrafts.set(key, text);
      if (text) store.set(key, text);
      else localStorage.removeItem(key);
      responseDrafts.delete(key);
    },
  };
}

function render() {
  // A pending request must not replace the screen the learner moved to.
  screenRevision++;
  disposeAudio();
  disposeDiagrams();
  const app = $('#app');
  if (state.screen === 'library') app.innerHTML = viewLibrary();
  else if (state.screen === 'read-along') {
    app.innerHTML = header('read-along') + readingRoom.reader(state.book);
    readingRoom.wire(app.querySelector('[data-reader]'), state.book, render);
  } else if (state.screen === 'visuals') app.innerHTML = `${header('visuals')}
    <main class="wrap course-wrap">
      <button class="btn ghost small" data-nav="library">← Library</button>
      <h1>Interactive models</h1>
      <p class="muted">Pick a model to try it in the lesson. In the sea breeze model, see how far you have to cool the land before the wind turns.</p>
      <div class="err" id="library-err" role="alert" hidden></div>
      ${visualGallery(state.bundled)}
    </main>`;
  else if (state.screen === 'wizard') app.innerHTML = viewWizard();
  else if (state.screen === 'course') app.innerHTML = viewCourse();
  else if (state.screen === 'details') app.innerHTML = viewDetails();
  else if (state.screen === 'settings') app.innerHTML = viewSettings();
  // The shell's delegated handlers are installed once at boot. Only the newly
  // rendered view needs listeners here; rebinding the shell duplicates API calls.
  const viewRoot = app.querySelector('#view-root');
  if (viewRoot && state.screen === 'course' && state.course) {
    const key = courseKey(state.course) || state.course.meta.title;
    wireView(state.view, viewRoot, state.course, {
      ...studySession(state.course),
      onSaveNote: (secId, text) => saveCourseNote(key, secId, text)
    });
  }
  if (state.screen === 'library' || state.screen === 'visuals') paintPreviews(app);
  window.scrollTo(0, 0);
}

function header(active) {
  return `<header class="topbar">
    <button class="brand" data-nav="library">Learnway</button>
    <nav>
      <button data-nav="wizard" class="${active === 'wizard' ? 'active' : ''}">New course</button>
      <button data-nav="settings" class="${active === 'settings' ? 'active' : ''}">Settings</button>
    </nav>
  </header>`;
}

function depthLabel(id) {
  return (DEPTHS.find(d => d.id === id) || {}).label || id || 'Standard';
}

function viewLibrary() {
  libraryDay = localDay();
  let allCourses = [], readError = false;
  try { allCourses = getCourses(); } catch { readError = true; }
  const q = state.searchQuery.trim().toLowerCase();
  const lFilter = state.levelFilter;

  const readAlongs = readingRoom.shelf(q, lFilter);
  const reviews = [];
  function addReview(id, title, course) {
    const saved = readProgress('learnway:quiz:' + id);
    if (!saved) return;
    const count = dueQuestions(course ? restoreQuiz(course, saved) : saved).length;
    if (!count) return;
    reviews.push(`<li><strong>${esc(title)}</strong>
      <button type="button" class="btn primary small" data-review="${esc(id)}">Review ${count} missed ${count === 1 ? 'question' : 'questions'}</button></li>`);
  }
  if (!q && !lFilter) addReview('sample-course.json', 'Sample course');

  const filteredCourses = allCourses.filter(c => {
    if (lFilter && c?.meta?.level !== lFilter) return false;
    if (!q) return true;
    const title = searchText(c?.meta?.title);
    const topic = searchText(c?.meta?.topic);
    const interests = searchText(c?.meta?.interests);
    return title.includes(q) || topic.includes(q) || interests.includes(q);
  });

  const cards = filteredCourses.map(c => {
    if (validateCourse(c).length) {
      return `
      <div class="lib-card">
        <div class="lib-title">${esc(typeof c?.meta?.title === 'string' ? c.meta.title : 'Incomplete saved course')}</div>
        <div class="lib-meta">This saved course is incomplete and cannot be opened. Import a complete copy.</div>
      </div>`;
    }
    const secCount = c.plan?.sections?.length || 0;
    const key = esc(courseKey(c));
    addReview('saved:' + courseKey(c), c.meta.title, c);
    return `
      <article class="lib-card">
        <div class="lib-title">${esc(c.meta.title)}</div>
        <div class="lib-badges">
          <span class="badge level">${esc(levelLabel(c.meta.level))}</span>
          <span class="badge depth">${esc(depthLabel(c.meta.depth))} (${secCount} ${secCount === 1 ? 'section' : 'sections'})</span>
        </div>
        <div class="lib-meta">${esc(c.meta.topic)} · ${new Date(c.meta.createdAt).toLocaleDateString()}</div>
        <div class="lib-actions">
          <button type="button" class="btn ghost small" data-details-open="${key}">Details</button>
          <button type="button" class="btn primary small" data-open="${key}">Open course</button>
        </div>
      </article>`;
  }).join('');

  const unsavedCards = Array.from(unsavedCourses, ([key, course]) => `
    <article class="lib-card">
      <div class="lib-title">${esc(course.meta.title)}</div>
      <div class="lib-meta">Save or export before closing or reloading this tab.</div>
      <div class="lib-actions">
        <button class="btn primary small" data-unsaved="${esc(key)}">Open course</button>
      </div>
    </article>`).join('');

  const bundledCards = (state.bundled || [])
    .map((b, originalIdx) => ({ b, originalIdx }))
    .filter(({ b }) => {
      if (lFilter && b.level !== lFilter) return false;
      if (!q) return true;
      return searchText(b.title).includes(q) || searchText(b.topic).includes(q);
    })
    .map(({ b, originalIdx }) => {
      addReview(b.file, b.title);
      return `
      <article class="lib-card bundled">
        <div class="lib-title">${esc(b.title)}</div>
        <div class="lib-badges"><span class="badge bundled-tag">Included</span>${b.level ? `<span class="badge level">${esc(levelLabel(b.level))}</span>` : ''}</div>
        <div class="lib-meta">${esc(b.topic)}</div>
        <div class="lib-actions">
          <button type="button" class="btn ghost small" data-details-bundled="${originalIdx}">Details</button>
          <button type="button" class="btn primary small" data-bundled="${originalIdx}">Open course</button>
        </div>
      </article>`;
    }).join('');

  const searchControls = `
    <div class="lib-filter-bar">
      <input type="search" id="lib-search" aria-label="Search courses" placeholder="Search by title, topic or author…" value="${esc(state.searchQuery)}" autocomplete="off">
      <select id="lib-level-filter" aria-label="Filter by level">
        <option value="">All levels</option>
        ${LEVELS.map(l => `<option value="${l.id}" ${state.levelFilter === l.id ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}
      </select>
    </div>`;

  return `${header('library')}
  <main class="wrap">
    <div class="err" id="library-err" role="alert" ${readError ? '' : 'hidden'}>${readError ? 'Could not read your saved library. Check site storage and try again.' : ''}</div>
    ${unsavedCards ? `<h2>Unsaved in this tab</h2><div class="lib-grid">${unsavedCards}</div>` : ''}
    <div class="hero">
      <h1>What are you curious about?</h1>
      <p class="muted">Browse the courses and read-alongs below, or make a course around a question of your own.</p>
      <div class="hero-actions">
        <button class="btn primary" data-nav="wizard">New course</button>
        <button class="btn ghost" data-sample>Try the sample course</button>
      </div>
    </div>
    ${searchControls}
    ${reviews.length ? `<section class="daily-review" aria-label="Due for review">
      <h2>Due for review</h2><ul>${reviews.join('')}</ul></section>` : ''}
    ${readAlongs}
    ${!q && !lFilter ? visualGallery(state.bundled, true) : ''}
    ${bundledCards ? `<h2>Included courses</h2><div class="lib-grid">${bundledCards}</div>` : ''}
    ${cards ? `<h2>Your courses ${filteredCourses.length < allCourses.length ? `(${filteredCourses.length} of ${allCourses.length})` : ''}</h2>
      <div class="lib-grid">${cards}</div>` : ''}
    ${cards || bundledCards || readAlongs || unsavedCards || readError ? '' : `
      <div class="empty">${q || lFilter ? 'No courses match your filter.' : 'No courses yet. Create one or try the sample course.'}</div>`}
  </main>`;
}

function levelLabel(id) { return (LEVELS.find(l => l.id === id) || {}).label || id; }

function viewDetails() {
  const c = state.course;
  if (!c) return viewLibrary();
  const secs = c.plan?.sections || [];
  const objectives = c.plan?.objectives || [];
  const prereqs = c.plan?.prerequisites || [];
  const secList = secs.map((s, i) => `
    <li>
      <strong>${esc(s.heading || s.id || ('Section ' + (i + 1)))}</strong>
      ${Array.isArray(s.points) && s.points.length
        ? `<ul class="tight muted">${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`
        : ''}
    </li>`).join('');
  return `${header('library')}
  <main class="wrap narrow">
    <div class="course-head">
      <button class="btn ghost small" data-nav="library">← Library</button>
      <h1>${esc(c.meta?.title || 'Course')}</h1>
      <p class="muted">${esc(c.meta?.topic || '')}${c.meta?.level ? ' · ' + esc(levelLabel(c.meta.level)) : ''}${c.meta?.depth ? ' · ' + esc(depthLabel(c.meta.depth)) : ''}${c.meta?.interests ? ' · ' + esc(c.meta.interests) : ''}</p>
    </div>
    ${c.plan?.hook ? `<p class="hook">${esc(c.plan.hook)}</p>` : ''}
    ${objectives.length ? `<div class="card"><div class="sec-kicker">What you’ll learn</div>
      <ul class="tight">${objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}
    ${prereqs.length ? `<div class="card"><div class="sec-kicker">What helps to know first</div>
      <ul class="tight">${prereqs.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
    ${secs.length ? `<div class="card"><div class="sec-kicker">Sections (${secs.length})</div>
      <ol class="details-sections">${secList}</ol></div>` : ''}
    <div class="form-actions">
      <button class="btn primary" data-action="open-details-course">Open course</button>
      <button class="btn ghost" data-nav="library">Back to library</button>
    </div>
  </main>`;
}

function viewWizard() {
  const key = store.get(LS.key, '');
  if (!key) return `${header('wizard')}<main class="wrap"><div class="card"><h2>Making a course with Gemini</h2>
    <p class="muted">To make a course, get a Gemini API key from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> and paste it into Settings. Everything in the library is free to read without a key.</p>
    <button class="btn primary" data-nav="settings">Open Settings</button></div></main>`;
  const d = state.draft;
  if (d?.plan) return viewPlanApproval(d);
  return `${header('wizard')}
  <main class="wrap narrow">
    <h2>New course</h2>
    <div class="card form">
      <p class="muted" id="topic-help">What do you want to be able to do? Try a specific task, such as judging whether a GPS reading is accurate.</p>
      <label>Topic
        <input id="f-topic" value="${esc(d?.topic)}" aria-describedby="topic-help" placeholder="How accurate is my phone’s GPS?" autocomplete="off">
      </label>
      <label>Your level
        <select id="f-level">${LEVELS.map(l => `<option value="${l.id}" ${d?.level === l.id ? 'selected' : ''}>${l.label} — ${l.hint}</option>`).join('')}</select>
      </label>
      <label>Your interests <span class="muted">(optional, for examples)</span>
        <input id="f-interests" value="${esc(d?.interests)}" placeholder="Guitar, gardening, hockey…" autocomplete="off">
      </label>
      <label>Depth
        <select id="f-depth">${DEPTHS.map(x => `<option value="${x.id}" ${d?.depth === x.id ? 'selected' : ''}>${x.label} — ${x.hint}</option>`).join('')}</select>
      </label>
      <div class="form-actions">
        <button class="btn primary" data-action="plan">Sketch a plan</button>
      </div>
      <p class="muted small">You’ll see the outline first. Once you’re happy with it, Gemini will write and illustrate the lessons.</p>
      <div class="err" id="wiz-err" hidden></div>
    </div>
  </main>`;
}

const buildStages = ['Reading', 'Quizzes', 'Slides', 'Audio & map', 'Diagrams'];

function showBuildProgress(panel, step, message, stopped = false) {
  const finished = step > buildStages.length;
  panel.querySelector('.build-count').textContent = finished ? '5 of 5 complete' : `Step ${step} of 5`;
  panel.querySelector('.msg').textContent = message;
  panel.querySelectorAll('.build-steps li').forEach((item, index) => {
    const number = index + 1;
    let status = 'Upcoming';
    if (number < step) status = 'Complete';
    if (number === step) status = stopped ? 'Stopped' : 'In progress';
    item.dataset.state = status;
    item.setAttribute('aria-label', `${buildStages[index]}, ${status}`);
    if (number === step && !stopped) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
    item.querySelector('.build-marker').textContent = status === 'Complete' ? '✓' : status === 'Stopped' ? '!' : number;
  });
}

function viewPlanApproval(d) {
  const p = d.plan;
  return `${header('wizard')}
  <main class="wrap narrow">
    <h2>${esc(p.title)}</h2>
    <p class="hook">${esc(p.hook)}</p>
    <p class="muted">Does this plan teach the skill you want to practise? Check the goals and starting knowledge before you approve it.</p>
    <div class="card">
      <div class="sec-kicker">What you’ll learn</div>
      <ul class="tight">${p.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
      ${p.prerequisites.length ? `<div class="sec-kicker">What helps to know first</div><ul class="tight">${p.prerequisites.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    </div>
    ${p.sections.map((s, i) => `
      <div class="card"><div class="sec-kicker">Section ${i + 1}</div><h3>${esc(s.heading)}</h3>
      <ul class="tight">${s.points.map(pt => `<li>${esc(pt)}</li>`).join('')}</ul></div>`).join('')}
    <section class="progress build-progress" id="gen-progress" aria-label="Course generation progress" hidden>
      <div class="build-heading">
        <strong class="msg" role="status"></strong><span class="build-count"></span>
      </div>
      <ol class="build-steps">
        ${buildStages.map((stage, index) => `<li><span class="build-marker" aria-hidden="true">${index + 1}</span><span>${esc(stage)}</span></li>`).join('')}
      </ol>
    </section>
    <div class="err" id="wiz-err" role="alert" hidden></div>
    <div class="form-actions sticky">
      <button class="btn primary" data-action="generate">Looks good — write it</button>
      <button class="btn ghost" data-action="replan">Edit course request</button>
    </div>
  </main>`;
}

function getCourseNotes(key) {
  if (!key) return {};
  const allNotes = record(store.get(LS.notes, {}));
  return { ...record(allNotes[key]), ...noteDrafts.get(key) };
}

function saveCourseNote(key, secId, noteText) {
  if (!key) return;
  noteDrafts.set(key, { ...noteDrafts.get(key), [secId]: noteText });
  const allNotes = record(store.get(LS.notes, {}));
  const notes = getCourseNotes(key);
  for (const id of Object.keys(notes)) if (typeof notes[id] !== 'string' || !notes[id].trim()) delete notes[id];
  store.set(LS.notes, { ...allNotes, [key]: notes });
  noteDrafts.delete(key);
}

function viewCourse() {
  const c = state.course;
  if (!c) return viewLibrary();
  const unsaved = state.courseSource === 'unsaved';
  const key = courseKey(c) || c.meta.title;
  const notesMap = getCourseNotes(key);
  const session = studySession(c);
  if (state.view === 'quiz' && markRevealed(session.quizAttempt)) session.onQuizChange();
  const tabs = VIEWS.map(v => `<button class="tab ${state.view === v.id ? 'active' : ''}" data-view="${v.id}">${v.label}</button>`).join('');
  return `${header('course')}
  <main class="wrap course-wrap">
    <div class="course-head">
      <button class="btn ghost small" data-nav="library">← Library</button>
      ${state.bundled?.length ? '<button class="btn ghost small" data-nav="visuals">Interactive models</button>' : ''}
      <h1>${esc(c.meta.title)}</h1>
      <p class="muted">${[levelLabel(c.meta.level), c.reading.sections.length + (c.reading.sections.length === 1 ? ' section' : ' sections'), Number.isFinite(c.meta.estimatedMinutes) ? 'About ' + c.meta.estimatedMinutes + ' minutes' : '', state.courseSource === 'included' ? '' : c.meta.model].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="err" role="alert" id="course-err" ${unsaved ? '' : 'hidden'}>${unsaved ? 'Your course is ready, but this browser couldn’t save it. Export JSON before closing or reloading this tab, or free up space and retry saving.' : ''}</div>
      <div class="course-actions">
        <button class="btn ghost small" data-action="export">Export JSON</button>
        ${unsaved ? '<button class="btn primary small" data-action="retry-save">Retry save</button>' : ''}
        <button class="btn ghost small" data-action="export-md">Export Markdown</button>
        ${state.courseSource === 'saved' ? '<button class="btn ghost small danger" data-action="delete">Delete</button>' : ''}
      </div>
    </div>
    ${state.view === 'reading' ? `<p class="hook">${esc(c.plan.hook)}</p>
    <div class="objectives card"><div class="sec-kicker">What you’ll learn</div>
      <ul class="tight">${c.plan.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
      <details class="study-outline">
        <summary>Lesson guide</summary>
        ${c.plan.prerequisites.length ? `<h4>What helps to know first</h4><ul class="muted">${c.plan.prerequisites.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        <ol>${c.reading.sections.map((s, i) => `<li><button type="button" data-view="reading" data-lesson="${i}">${esc(s.heading)}</button></li>`).join('')}</ol>
        ${c.enrichment.application ? '<button type="button" data-view="reading" data-application>Try the final challenge →</button>' : ''}
      </details>
    </div>` : ''}
    <div class="tabs">${tabs}</div>
    <div class="practice-status small" role="status" id="practice-status">${esc(session.progress[state.view]?.message)}</div>
    <div id="view-root">${renderView(state.view, c, { notesMap, unsavedNotes: noteDrafts.get(key), ...session })}</div>
    ${renderSources(c)}
  </main>`;
}

function viewSettings() {
  const key = store.get(LS.key, '');
  const model = store.get(LS.model, DEFAULT_MODEL);
  return `${header('settings')}
  <main class="wrap narrow">
    <h2>Settings</h2>
    <div class="card form">
      <label>Gemini API key
        <input id="s-key" type="password" value="${esc(key)}" placeholder="AIza…" autocomplete="off">
      </label>
      <p class="muted small">Get a key from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>. Learnway saves it in this browser and sends it only to Google’s Gemini API.</p>
      <p class="muted small">Use this same address next time, ${esc(location.origin)}. Clearing site data or closing a private window removes the saved key.</p>
      <label>Model
        <select id="s-model">${MODELS.map(m => `<option ${m === model ? 'selected' : ''}>${m}</option>`).join('')}</select>
      </label>
      <div class="form-actions">
        <button class="btn primary" data-action="save-settings">Save</button>
        <button class="btn ghost" data-action="import">Import course JSON</button>
        <input type="file" id="import-file" accept=".json,application/json" hidden>
      </div>
      <div class="err" id="set-err" hidden></div>
      <div class="ok" id="set-ok" hidden>Saved.</div>
    </div>
  </main>`;
}

/* ---------------- events ---------------- */

function showErr(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
}

function wire(root) {
  root.addEventListener('click', async e => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      state.screen = nav.dataset.nav;
      state.draft = null;
      state.course = null;
      state.courseSource = null;
      render();
      return;
    }

    const book = e.target.closest('[data-book]');
    if (book) {
      state.book = readingRoom.books.find(b => b.id === book.dataset.book);
      if (!state.book) return;
      state.screen = 'read-along';
      render();
      return;
    }

    const view = e.target.closest('[data-view]');
    if (view) {
      const session = studySession(state.course);
      const attempt = session.quizAttempt;
      let targetId;
      if (view.dataset.lesson !== undefined) {
        targetId = `quiz-reading-${view.dataset.lesson}`;
      } else if (view.dataset.application !== undefined) {
        targetId = 'course-application';
      } else if (view.dataset.practiceSection !== undefined) {
        const sections = state.course.quizzes.sections;
        const i = Number(view.dataset.practiceSection);
        const start = sections.slice(0, i).reduce((n, s) => n + s.questions.length, 0);
        const next = sections[i].questions.findIndex((_, k) => !Number.isInteger(attempt.answers[start + k]));
        session.quizAttempt = session.regularQuiz;
        session.regularQuiz.retry = null;
        session.regularQuiz.reviewSection = null;
        session.regularQuiz.lastQuestion = start + Math.max(next, 0);
        session.onQuizChange();
        targetId = `quiz-question-${session.regularQuiz.lastQuestion}`;
      } else if (view.dataset.reviewSection !== undefined) {
        attempt.reviewSection = Number(view.dataset.reviewSection);
        attempt.lastQuestion = Number(view.closest('.quiz-q').dataset.qi);
        targetId = `quiz-reading-${attempt.reviewSection}`;
      } else if (view.dataset.view === 'quiz' && attempt.lastQuestion !== null) {
        targetId = `quiz-question-${attempt.lastQuestion}`;
        attempt.reviewSection = null;
      }
      state.view = view.dataset.view;
      render();
      const target = targetId && document.getElementById(targetId);
      if (target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start' });
      }
      return;
    }

    const review = e.target.closest('[data-review]')?.dataset.review;
    const reviewStarted = review ? performance.now() : null;
    if (review?.startsWith('saved:')) return openSavedCourse(review.slice('saved:'.length), { reviewStarted });
    const open = e.target.closest('[data-open]');
    if (open) return openSavedCourse(open.dataset.open);
    const detailsOpen = e.target.closest('[data-details-open]');
    if (detailsOpen) return openSavedCourse(detailsOpen.dataset.detailsOpen, { details: true });
    const unsaved = e.target.closest('[data-unsaved]');
    if (unsaved) return openCourse(unsavedCourses.get(unsaved.dataset.unsaved), 'unsaved');

    const bundled = e.target.closest('[data-bundled]');
    const jump = e.target.closest('[data-jump]');
    const detailsBundled = e.target.closest('[data-details-bundled]');
    const sample = e.target.closest('[data-sample]') || review === 'sample-course.json';
    if (bundled || detailsBundled || sample || jump || review) {
      const revision = ++screenRevision;
      const index = bundled?.dataset.bundled ?? detailsBundled?.dataset.detailsBundled ?? jump?.dataset.modelCourse;
      try {
        const entry = review ? state.bundled?.find(b => b.file === review) : state.bundled?.[index];
        const file = sample ? 'sample-course.json' : entry.file;
        const res = await fetch(file);
        const course = await res.json();
        if (revision !== screenRevision) return;
        const problems = validateCourse(course);
        if (problems.length) throw new Error(problems.join('; '));
        openCourse(course, sample ? 'sample' : 'included', { details: !!detailsBundled, reviewStarted, file });
        if (jump) {
          const figure = [...root.querySelectorAll('[data-model]')].find(el => el.dataset.model === jump.dataset.jump);
          figure?.focus({ preventScroll: true });
          figure?.scrollIntoView({ block: 'start' });
        }
      } catch {
        if (revision !== screenRevision) return;
        showErr('library-err', sample ? 'Sample course failed to load.' : 'Could not load the included course.');
      }
      return;
    }

    const action = e.target.closest('[data-action]');
    if (!action) return;
    const a = action.dataset.action;

    if (a === 'end-review') {
      study.quizAttempt = study.regularQuiz;
      render();
      return;
    }

    if (a === 'plan') {
      const topic = $('#f-topic').value.trim();
      if (!topic) { showErr('wiz-err', 'Enter a topic or a question to get started.'); return; }
      const revision = ++screenRevision;
      action.disabled = true; action.textContent = 'Sketching…';
      try {
        const draft = await generatePlan({
          apiKey: store.get(LS.key, ''),
          model: store.get(LS.model, DEFAULT_MODEL),
          topic,
          level: $('#f-level').value,
          interests: $('#f-interests').value.trim(),
          depth: $('#f-depth').value,
        });
        if (revision !== screenRevision) return;
        state.draft = draft;
        render();
      } catch (err) {
        if (revision !== screenRevision) return;
        action.disabled = false; action.textContent = 'Sketch a plan';
        showErr('wiz-err', err instanceof PipelineError ? err.message : String(err));
      }
      return;
    }

    if (a === 'replan') {
      const { topic, level, interests, depth } = state.draft;
      state.draft = { topic, level, interests, depth };
      render();
      return;
    }

    if (a === 'generate') {
      if (action.disabled || !state.draft?.plan) return;
      const revision = ++screenRevision;
      $('#wiz-err').hidden = true;
      const prog = $('#gen-progress');
      prog.hidden = false;
      let step = 1;
      const setMsg = message => {
        if (revision !== screenRevision) return;
        const numbered = message.match(/\s*\(([1-5]) of 5\)$/);
        if (numbered) step = Number(numbered[1]);
        showBuildProgress(prog, step, numbered ? message.slice(0, numbered.index) : message);
      };
      action.disabled = true;
      const replan = $('[data-action="replan"]');
      replan.disabled = true;
      prog.scrollIntoView({ block: 'nearest' });
      let course;
      try {
        course = await generateCourse(state.draft, {
          apiKey: store.get(LS.key, ''),
          model: store.get(LS.model, DEFAULT_MODEL),
        }, setMsg);
        const problems = validateCourse(course);
        if (problems.length) throw new Error('Course failed validation: ' + problems.join('; '));
      } catch (err) {
        if (revision !== screenRevision) return;
        showBuildProgress(prog, step, `Generation stopped at ${buildStages[step - 1]}.`, true);
        showErr('wiz-err', err instanceof PipelineError ? err.message : String(err));
        action.disabled = false;
        replan.disabled = false;
        return;
      }
      const source = saveGeneratedCourse(course);
      if (revision !== screenRevision) {
        if (state.screen === 'library') render();
        return;
      }
      state.draft = null;
      openCourse(course, source);
      return;
    }

    if (a === 'retry-save' && state.courseSource === 'unsaved') {
      state.courseSource = saveGeneratedCourse(state.course);
      if (state.courseSource === 'saved') render();
      else showErr('course-err', 'Still couldn’t save. Check browser storage or export JSON before closing or reloading this tab.');
      return;
    }

    if (a === 'save-settings') {
      $('#set-ok').hidden = true;
      try {
        store.set(LS.key, $('#s-key').value.trim());
        store.set(LS.model, $('#s-model').value);
        $('#set-ok').hidden = false;
        $('#set-err').hidden = true;
      } catch {
        showErr('set-err', 'Could not save — this browser is blocking site storage. Check privacy settings, or use a normal (non-private) window.');
      }
      return;
    }

    if (a === 'open-details-course') {
      if (!state.course) return;
      if (state.courseSource === 'saved') return openSavedCourse(courseKey(state.course));
      return openCourse(state.course, state.courseSource, { file: state.practiceId });
    }

    if (a === 'export' && state.course) {
      const { bundled, ...course } = state.course; // Strip the legacy runtime flag.
      const blob = new Blob([JSON.stringify(course, null, 2)], { type: 'application/json' });
      const aEl = document.createElement('a');
      aEl.href = URL.createObjectURL(blob);
      aEl.download = state.course.meta.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.json';
      aEl.click();
      URL.revokeObjectURL(aEl.href);
      return;
    }

    if (a === 'export-md' && state.course) {
      const mdContent = courseToMarkdown(state.course);
      const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
      const aEl = document.createElement('a');
      aEl.href = URL.createObjectURL(blob);
      aEl.download = state.course.meta.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.md';
      aEl.click();
      URL.revokeObjectURL(aEl.href);
      return;
    }

    if (a === 'delete' && state.course && state.courseSource === 'saved') {
      if (!confirm('Delete this course?')) return;
      const key = courseKey(state.course);
      try {
        const courses = getCourses();
        const i = courses.findIndex(c => courseKey(c) === key);
        if (i < 0 || JSON.stringify(courses[i]) !== JSON.stringify(state.course)) {
          return refreshLibrary('This course changed in another tab. The library has been refreshed.');
        }
        courses.splice(i, 1);
        saveCourses(courses);
      } catch {
        showErr('course-err', 'Could not delete the course. Check browser storage and try again.');
        return;
      }
      try {
        for (const kind of ['quiz', 'cards']) {
          const progressKey = 'learnway:' + kind + ':saved:' + key;
          practiceDrafts.delete(progressKey);
          localStorage.removeItem(progressKey);
        }
      } catch {
        return refreshLibrary('The course was deleted. Browser storage kept some practice progress.');
      }
      return refreshLibrary();
    }

    if (a === 'import') { $('#import-file').click(); return; }
  });

  root.addEventListener('input', e => {
    if (e.target.id === 'lib-search') {
      state.searchQuery = e.target.value;
      render();
      const input = $('#lib-search');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
  });

  root.addEventListener('change', async e => {
    if (e.target.id === 'lib-level-filter') {
      state.levelFilter = e.target.value;
      render();
      return;
    }

    if (e.target.id === 'import-file' && e.target.files[0]) {
      const revision = ++screenRevision;
      $('#set-err').hidden = true;
      $('#set-ok').hidden = true;
      try {
        const course = JSON.parse(await e.target.files[0].text());
        if (revision !== screenRevision) return;
        const problems = validateCourse(course);
        if (problems.length) throw new Error(problems.join('; '));
        delete course.bundled;
        upsertCourse(course);
        openCourse(course, 'saved');
      } catch (err) {
        if (revision !== screenRevision) return;
        showErr('set-err', 'Import failed: ' + err.message);
      }
    }
  });
}

async function boot() {
  try {
    const res = await fetch('courses/index.json');
    if (res.ok) state.bundled = await res.json();
  } catch { /* no bundled courses — fine */ }
  wire($('#app'));
  render();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.screen === 'library' && libraryDay !== localDay()) render();
});
document.addEventListener('DOMContentLoaded', boot);
