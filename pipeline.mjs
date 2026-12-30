// Learnway pipeline: topic -> structured course JSON via the Gemini API.
// Pure client-side: the API key lives in the learner's browser (localStorage)
// and is sent only to generativelanguage.googleapis.com.
'use strict';

export const DEFAULT_MODEL = 'gemini-3.8-flash';
export const MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.1-pro-preview',
];

export const LEVELS = [
  { id: 'beginner', label: 'Curious beginner', hint: 'Start from scratch' },
  { id: 'highschool', label: 'High school', hint: 'Grades 9–12' },
  { id: 'intermediate', label: 'Intermediate', hint: 'I know the basics' },
  { id: 'advanced', label: 'Advanced', hint: 'I’m ready for the finer points' },
  { id: 'expert', label: 'Expert', hint: 'Focus on open questions' },
];

export const DEPTHS = [
  { id: 'quick', label: 'Quick', sections: 3, hint: '3 sections' },
  { id: 'standard', label: 'Standard', sections: 5, hint: '5 sections' },
  { id: 'deep', label: 'Deep dive', sections: 7, hint: '7 sections' },
];

const API_HOST = 'https://generativelanguage.googleapis.com';

export class PipelineError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

/**
 * Parse model JSON robustly. Models sometimes wrap the payload in markdown
 * fences or add leading/trailing chatter; try the raw text, then a fenced
 * block, then the outermost {...} span, and finally a repair pass for a
 * response cut off mid-JSON (token limit) before giving up.
 */
export function parseJsonLoose(text) {
  const attempts = [() => JSON.parse(text)];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) attempts.push(() => JSON.parse(fenced[1].trim()));
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start !== -1 && end > start) attempts.push(() => JSON.parse(text.slice(start, end + 1)));
  let last;
  for (const attempt of attempts) {
    try { return attempt(); } catch (e) { last = e; }
  }
  const salvaged = repairTruncatedJson(fenced ? fenced[1] : text);
  if (salvaged !== undefined) return salvaged;
  throw last;
}

/**
 * Last-resort repair for a response truncated mid-JSON: scan the payload
 * once, keep everything up to the last complete value, drop the dangling
 * partial fragment (an unfinished string, key, or scalar), and close the
 * containers still open at that point. Returns undefined when no complete
 * element or pair survived — a bare husk like '{"a":' is not a salvage.
 * The result is not trusted: callers still run schema validation, which
 * reports whatever the truncation cost the course.
 */
function repairTruncatedJson(text) {
  const start = text.search(/[{[]/);
  if (start === -1) return undefined;
  const src = text.slice(start);
  const stack = [];      // closers owed by open containers, innermost last
  let i = 0;             // scan position
  let cut = 0;           // src index just past the last complete value
  let cutStack = [];     // stack snapshot at cut
  let completed = 0;     // complete values kept anywhere in the payload
  let expect = 'value';  // value | valueOrClose | key | keyOrClose | colon | afterValue

  const scanString = () => {
    let j = i + 1;
    while (j < src.length) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === '"') return j + 1;
      j++;
    }
    return -1;
  };
  const scanScalar = () => {
    const m = src.slice(i).match(/^(?:-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|true|false|null)/);
    return m ? i + m[0].length : -1;
  };
  const noteValue = () => { completed++; cut = i; cutStack = stack.slice(); expect = 'afterValue'; };

  while (i < src.length) {
    const ch = src[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i++; continue; }
    if (expect === 'value' || expect === 'valueOrClose') {
      if (ch === ']' && expect === 'valueOrClose') {
        if (stack.pop() !== ']') break;
        i++; noteValue(); continue;
      }
      if (ch === '{' || ch === '[') {
        stack.push(ch === '{' ? '}' : ']');
        expect = ch === '{' ? 'keyOrClose' : 'valueOrClose';
        i++; continue;
      }
      if (ch === '"') { const end = scanString(); if (end === -1) break; i = end; noteValue(); continue; }
      const end = scanScalar();
      if (end === -1) break;
      i = end; noteValue(); continue;
    }
    if (expect === 'key' || expect === 'keyOrClose') {
      if (ch === '}' && expect === 'keyOrClose') {
        if (stack.pop() !== '}') break;
        i++; noteValue(); continue;
      }
      if (ch !== '"') break;
      const end = scanString();
      if (end === -1) break;
      i = end; expect = 'colon'; continue;
    }
    if (expect === 'colon') {
      if (ch !== ':') break;
      i++; expect = 'value'; continue;
    }
    // afterValue: a comma, the innermost container's closer, or end of input.
    if (!stack.length) break;
    if (ch === ',') { i++; expect = stack[stack.length - 1] === '}' ? 'key' : 'value'; continue; }
    if (ch === stack[stack.length - 1]) { stack.pop(); i++; noteValue(); continue; }
    break;
  }
  if (!completed) return undefined;
  const fixed = src.slice(0, cut) + cutStack.slice().reverse().join('');
  try { return JSON.parse(fixed); } catch { return undefined; }
}

async function callGemini({ apiKey, model, system, user, schema, maxTokens, temperature = 0.7 }) {
  const url = `${API_HOST}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature,
          maxOutputTokens: maxTokens,
          // Every model in MODELS is a Gemini 3: thinking is on by default
          // and its tokens come out of the same budget as the response.
          // 'low' is the level all three accept (Pro rejects 'minimal'),
          // and pinning it leaves the budget for the course itself.
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
    });
  } catch {
    throw new PipelineError('Could not reach the Gemini API. Check your connection.', 'network');
  }
  if (res.status === 400) {
    const detail = await res.text().catch(() => '');
    if (/api key/i.test(detail)) throw new PipelineError('API key rejected. Check the key in Settings — grab a fresh one from Google AI Studio.', 'bad-key');
    throw new PipelineError(`Request rejected (400): ${detail.slice(0, 300)}`, 'bad-request');
  }
  if (res.status === 401 || res.status === 403) throw new PipelineError('API key rejected. Check the key in Settings — grab a fresh one from Google AI Studio.', 'bad-key');
  if (res.status === 429) throw new PipelineError('Rate limit hit. Wait a minute and try again.', 'rate-limit');
  if (res.status === 402) throw new PipelineError('Gemini API wants billing (402): enable billing on the Google Cloud project behind your key, or wait for the free quota to reset.', 'billing');
  if (!res.ok) throw new PipelineError(`Gemini API returned ${res.status}. Try again in a bit.`, 'api');
  const data = await res.json();
  const block = data?.promptFeedback?.blockReason;
  if (block) throw new PipelineError(`Generation was blocked (${block}). Try rephrasing the topic.`, 'blocked');
  const candidate = data?.candidates?.[0];
  const finishReason = candidate?.finishReason;
  const usage = data?.usageMetadata;
  const truncatedError = () => {
    const counts = usage
      ? ` It used ${usage.candidatesTokenCount ?? 0} output tokens and ${usage.thoughtsTokenCount ?? 0} thinking tokens against the ${maxTokens}-token output limit.`
      : '';
    return new PipelineError(`The model ran out of output room and stopped mid-response.${counts} A straight retry at the same settings will likely hit the same wall — retry, or pick a shorter course depth so the response fits.`, 'truncated');
  };
  const text = candidate?.content?.parts?.map(p => p.text || '').join('');
  if (!text) {
    if (finishReason === 'MAX_TOKENS') throw truncatedError();
    throw new PipelineError('Empty response from the model. Try again.', 'empty');
  }
  try {
    return parseJsonLoose(text);
  } catch {
    // A MAX_TOKENS finish means the JSON was cut off, not garbled — say so.
    // (A salvageable truncation never reaches here: parseJsonLoose repairs
    // it and schema validation reports the part as incomplete instead.)
    if (finishReason === 'MAX_TOKENS') throw truncatedError();
    throw new PipelineError('Model returned unparseable output (malformed JSON), not a usable response. Try again, or switch to a different model in Settings.', 'parse');
  }
}

const DESIGNER = `Write like a teacher who knows this subject well and enjoys explaining it to one curious person.
- Begin with something specific the reader can notice, try or puzzle over. Let the example lead into the idea. Vary the openings and the rhythm of the sentences across lessons.
- Use ordinary verbs. Introduce the exact technical term when the reader needs it and explain it plainly. Keep the reasoning precise. Say where a comparison or simplified model stops working.
- Leave out sales pitches, pep talks, canned praise and summaries that repeat the paragraph above. Read the lines aloud in your head. Cut anything you would feel awkward saying.
- Ask one clear question at a time. In feedback, show the detail or calculation that settles it. When an interpretation is open to debate, say what evidence supports it.`;

const DIAGRAM_BRIEF = `Illustrate each lesson with one original inline SVG. Start from the worked example. What could the learner point to, trace, count or compare to reason through a check-in? Make that evidence the focus of the image. Keep the answer itself in the lesson.
If a hint calls for a comparison, align the features the learner needs to compare. A learner following the caption should be able to distinguish two easily confused cases or trace a step in the reasoning. Keep changed conditions from practice questions separate from the worked example.

Choose a form suited to each question. Vary the illustrations across the course while keeping recurring objects and colour roles consistent.
- For a mechanism, draw the actual parts in context. Use a cutaway to show hidden connections, such as a piston joined to its crank, or a magnified detail of the contact that transmits a force.
- For a change, draw two or three stages of the same scene. Hold the viewpoint and scale fixed so the one changing condition is visible. For a journey, map the route and its landmarks.
- For a quantity, draw the worked example to scale. Align comparisons on shared axes with units, check slopes and proportions, and distinguish measured data from illustrative values. In music, show how notes line up on a beat grid or how a waveform changes.
- For an interpretation, draw the evidence the learner would inspect. Use a dated timeline, a reconstruction of an object or a marked-up excerpt supported by the lesson. Never invent a quotation, measurement or historical detail.

Check that the picture still teaches with its words covered. Avoid generic icons, rows of labelled boxes, decorative arrows and paragraphs in the drawing. Verify counts, directions, connections and units against the caption and lesson. State important simplifications such as a schematic scale in the description.

Drawing requirements
- Exactly one <svg> element per diagram, with viewBox="0 0 800 400" and NO width or height attributes (it scales to its container). Include a <title> and <desc> explaining the mechanism and the model's limits.
- Only these elements: rect, circle, ellipse, line, polyline, polygon, path, text, tspan, g, title, desc. No style blocks, CSS, gradients, filters, masks, clip paths, or SVG animations.
- Flat fills only, from this palette: #161b22 (panel), #7cc7ff (light blue), #b39dff (lavender), #7ee2a8 (green), #ffd479 (amber), #ff9d9d (soft red), #e8ecf1 (off-white), #9aa6b8 (muted gray). Assume a near-black #0e1116 background — never use pure black fills or pure white strokes.
- Use short, direct labels near the parts they identify, font-family="sans-serif", font-size 17-24, fill #e8ecf1 or #9aa6b8. Leave clear space around text and at least 28 units of outer padding. Use shape or position as well as colour to distinguish alternatives.
- Absolutely no <script>, no event-handler attributes (onclick etc.), no href/xlink:href, no <foreignObject>, no <image>, no external references of any kind.
- Keep each SVG under 12KB. Make the primary mechanism large; use supporting labels and quantities only when the section warrants them.

The viewer adds playback. Keep the complete image legible as a still on a flashcard. When the learner needs to follow change, choose the appropriate class below. Keep words, keys and axes still.
- Trace a route, ray or signal with class="lw-trace" on a solid, stroked path, polyline or line drawn from source to destination. The moving tip follows its full length. Give it a continuous route with no jumps, dashes or arrowheads. Draw any arrowhead separately. All traces start and finish together.
- Compare quantities over time with <polyline class="lw-time-series" fill="none" stroke="..." points="..."/> on each data curve. The shared cursor tracks simultaneous values. Use sibling polylines without transforms on a shared horizontal time scale, points ordered left to right. Repeat x for a vertical step.
- For a sequence, mark at least two shapes or groups in teaching order with class="lw-step" and a short aria-label describing what changes at each stage. The learner can inspect each step.
- For continuous flow use class="lw-flow" on a stroked path or line. For rotation about the centre of a symmetric wheel, group the wheel and its spokes with class="lw-rotate".
- Leave static comparisons unmarked. Use only these classes, at most one per element.`;

const LEVEL_SUPPORT = {
  beginner: 'Start with a familiar observation. Show each step of the first example before asking the learner to try one.',
  highschool: 'Connect a concrete example to a general rule. Explain how to read any new symbols or scales.',
  intermediate: 'Build from a familiar method. Give a case where a small difference changes which method fits.',
  advanced: 'Compare plausible approaches and test the assumptions that determine when each works.',
  expert: 'Weigh competing explanations against the evidence. Distinguish established results from open questions.',
};

function personalization(level, interests) {
  const lvl = LEVELS.find(l => l.id === level) || LEVELS[1];
  return `AUDIENCE
- Level: ${lvl.label} — ${lvl.hint}. ${LEVEL_SUPPORT[lvl.id]}
- The learner's interests: ${interests || '(none given — use vivid everyday analogies)'}. Weave analogies and examples from these interests through explanations and quiz scenarios wherever they genuinely fit. Never force them.`;
}

const SCHEMAS = {
  plan: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      hook: { type: 'string', description: 'Open with a specific puzzle or observation a reader can picture. One or two sentences.' },
      objectives: { type: 'array', items: { type: 'string' }, description: '3-5 things the learner will be able to do.' },
      prerequisites: { type: 'array', items: { type: 'string' } },
      sections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            heading: { type: 'string' },
            points: { type: 'array', items: { type: 'string' }, description: 'The 3-5 ideas this section will teach.' },
          },
          required: ['id', 'heading', 'points'],
        },
      },
    },
    required: ['title', 'hook', 'objectives', 'prerequisites', 'sections'],
  },
  reading: {
    type: 'object',
    properties: {
      sections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            heading: { type: 'string' },
            body: { type: 'string', description: 'Markdown narrative, 250-450 words. Subheadings allowed. No quiz content here.' },
            visual: { type: 'string', description: 'Caption for this section\'s diagram: the one concrete scene, analogy, or labeled sketch the diagram shows, in 1-2 sentences. Every section should have one.' },
            diagram: { type: 'string', description: 'Inline SVG diagram illustrating this section\'s key idea. Optional at generation time — the diagram step fills it in.' },
            questions: {
              type: 'array',
              description: '2 embedded check-in questions tied to this section.',
              items: {
                type: 'object',
                properties: {
                  q: { type: 'string' },
                  answer: { type: 'string', description: 'A 1-2 sentence answer.' },
                  hint: { type: 'string', description: 'Nudge toward the answer without giving it.' },
                },
                required: ['q', 'answer', 'hint'],
              },
            },
          },
          required: ['id', 'heading', 'body', 'questions'],
        },
      },
    },
    required: ['sections'],
  },
  quizzes: {
    type: 'object',
    properties: {
      sections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            questions: {
              type: 'array',
              description: '3 questions: test application, not recall. Distractors must be plausible.',
              items: {
                type: 'object',
                properties: {
                  q: { type: 'string' },
                  choices: { type: 'array', items: { type: 'string' }, description: '4 options.' },
                  answer: { type: 'integer', description: 'Index of the correct choice.' },
                  explain: { type: 'string', description: 'Why the answer is right and the distractors are wrong.' },
                },
                required: ['q', 'choices', 'answer', 'explain'],
              },
            },
          },
          required: ['id', 'questions'],
        },
      },
    },
    required: ['sections'],
  },
  slides: {
    type: 'object',
    properties: {
      sections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            bullets: { type: 'array', items: { type: 'string' }, description: '5-7 tight bullets, the lecture skeleton.' },
            notes: { type: 'string', description: 'Speaker notes: the 60-second spoken version, conversational.' },
            visual: { type: 'string', description: 'Caption for this slide\'s diagram: the one scene or visual analogy the learner sees while hearing these bullets. 1-2 sentences. Every slide should have one.' },
          },
          required: ['id', 'title', 'bullets', 'notes'],
        },
      },
    },
    required: ['sections'],
  },
  diagrams: {
    type: 'object',
    properties: {
      diagrams: {
        type: 'array',
        description: 'One SVG diagram per section, in the same order as the sections given.',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'The section id this diagram illustrates.' },
            svg: { type: 'string', description: 'A complete, self-contained inline <svg> diagram.' },
          },
          required: ['id', 'svg'],
        },
      },
    },
    required: ['diagrams'],
  },
  enrichment: {
    type: 'object',
    properties: {
      audioTitle: { type: 'string' },
      turns: {
        type: 'array',
        description: 'Teacher/student dialogue, 14-20 turns, Socratic: the student asks sharp questions and holds misconceptions the teacher corrects.',
        items: {
          type: 'object',
          properties: {
            speaker: { type: 'string', enum: ['teacher', 'student'] },
            line: { type: 'string' },
          },
          required: ['speaker', 'line'],
        },
      },
      nodes: {
        type: 'array',
        description: 'Mind-map nodes. Exactly one root (parent null). Every other node names its parent id.',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            label: { type: 'string' },
            parent: { type: 'string', nullable: true, description: 'Parent node id; null for the single root node.' },
            note: { type: 'string', description: 'One clarifying sentence.' },
          },
          required: ['id', 'label', 'parent', 'note'],
        },
      },
      mnemonics: {
        type: 'array',
        description: 'Memory aids for the hardest-to-retain facts. Empty array is fine if nothing needs one.',
        items: {
          type: 'object',
          properties: { for: { type: 'string' }, aid: { type: 'string' } },
          required: ['for', 'aid'],
        },
      },
      application: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'A new, self-contained situation requiring a decision and justification.' },
          hint: { type: 'string', description: 'One concrete first move that leaves the decision to the learner.' },
          example: { type: 'string', description: 'A worked response showing how to reason from the evidence and check the result.' },
        },
        required: ['prompt', 'hint', 'example'],
      },
    },
    required: ['audioTitle', 'turns', 'nodes', 'mnemonics'],
  },
};

function remapSectionIds(returnedSections, approvedSections) {
  if (!Array.isArray(returnedSections) || !approvedSections || returnedSections.length !== approvedSections.length) return;
  const returnedIds = returnedSections.map(section => section?.id);
  if (returnedIds.some(id => typeof id !== 'string' || !id.trim()) || new Set(returnedIds).size !== returnedIds.length) return;

  const positions = new Map(approvedSections.map((section, index) => [section.id, index]));
  const unknown = returnedSections.filter(section => !positions.has(section.id));
  if (unknown.length === returnedSections.length) {
    // Models sometimes re-slug the entire ordered response.
    returnedSections.forEach((section, index) => { section.id = approvedSections[index].id; });
    return;
  }
  // A single renamed section can be identified by elimination. Leave a mixed
  // response with multiple unknowns intact for validation and corrective retry.
  if (unknown.length > 1) return;
  if (unknown.length === 1) {
    unknown[0].id = approvedSections.find(section => !returnedIds.includes(section.id)).id;
  }
  returnedSections.sort((a, b) => positions.get(a.id) - positions.get(b.id));
}

function correctionNote(problems, ids) {
  const idLine = ids?.length
    ? ` — and return exactly these section ids, in this order: ${ids.join(', ')}`
    : '';
  return `\n\nYour previous attempt failed these checks: ${problems.join('; ')}. Return the complete part again, fixing exactly these issues${idLine}.`;
}

// New lessons and assessments have a stricter contract than saved courses.
// Preserve case and symbols: e.g. "mW" and "MW" are different choices.
function checkGeneratedLessons(kind, value, plan, reading) {
  if (kind !== 'reading' && kind !== 'quizzes') return [];
  const problems = [];
  const quiz = kind === 'quizzes';
  const expected = quiz ? 3 : 2;
  const normalize = text => text.normalize('NFC').trim().replace(/\s+/g, ' ');
  const lessonBodies = new Map();
  // Renumbering s1,s2,s3 as s0,s1,s2 can rotate the lessons during ID
  // recovery. A unique approved heading gives us an independent check.
  const headingIds = new Map();
  if (!quiz) {
    for (const { heading, id } of plan.sections) {
      const key = normalize(heading);
      headingIds.set(key, headingIds.has(key) ? null : id);
    }
  }
  for (const section of value.sections) {
    const where = `${kind} section "${section.id}"`;
    if (!quiz) {
      const approvedId = headingIds.get(normalize(section.heading));
      if (approvedId && approvedId !== section.id) {
        problems.push(`${where}: heading "${section.heading}" belongs to approved section "${approvedId}". Keep each lesson with its approved heading and id`);
      }
      const body = normalize(section.body);
      if (lessonBodies.has(body)) problems.push(`${where}: repeats the lesson from "${lessonBodies.get(body)}"; teach this section's approved points with its own example`);
      else lessonBodies.set(body, section.id);
    }
    if (section.questions.length !== expected) {
      problems.push(`${where}: expected exactly ${expected} questions, received ${section.questions.length}`);
    }
    const checkins = reading?.sections.find(s => s.id === section.id)?.questions || [];
    const readingStems = new Set(checkins.map(question => normalize(question.q)));
    const seen = new Set();
    section.questions.forEach((question, i) => {
      const label = `${where}, question ${i + 1}`;
      if (!quiz && normalize(question.hint) === normalize(question.answer)) {
        problems.push(`${label}: the hint gives the answer verbatim; point to a first step the learner can try`);
      }
      const stem = normalize(question.q);
      if (seen.has(stem)) problems.push(`${label}: repeats an earlier question in this section`);
      if (readingStems.has(stem)) problems.push(`${label}: repeats a reading check-in; write a new application question`);
      seen.add(stem);
      if (quiz && (question.choices.length !== 4 || new Set(question.choices.map(normalize)).size !== 4)) {
        problems.push(`${label}: provide exactly 4 distinct choices`);
      }
    });
  }
  return problems;
}

/**
 * Generate one part of a course with a single corrective retry. A part that
 * fails validation is requested once more, with its problems (and, for
 * sectioned parts, the exact ids it must return) appended to the prompt;
 * only a second failure throws. Errors thrown by the API call itself —
 * network, quota, truncation — are not retried: repeating them helps
 * nothing. `call` receives the feedback text to append ('' first time).
 */
async function generatePart({ kind, plan, planDepth, reading, retryNote, onProgress, call }) {
  const attempt = async (feedback) => {
    const value = await call(feedback);
    remapSectionIds(value?.sections, plan?.sections);
    const problems = validatePart(kind, value, plan);
    if (planDepth && Array.isArray(value?.sections) && value.sections.length !== planDepth.sections) {
      problems.unshift(`plan.sections: ${planDepth.label} requires exactly ${planDepth.sections} sections (received ${value.sections.length})`);
    }
    if (!problems.length) problems.push(...checkGeneratedLessons(kind, value, plan, reading));
    return { value, problems };
  };
  let { value, problems } = await attempt('');
  if (!problems.length) return value;
  onProgress?.(retryNote);
  ({ value, problems } = await attempt(correctionNote(problems, plan?.sections.map(s => s.id))));
  if (problems.length) throw validationError(kind, problems);
  return value;
}

/** Step 1: a tight plan the learner approves before the expensive calls. */
export async function generatePlan({ apiKey, model, topic, level, interests, depth }, onProgress) {
  onProgress?.('Sketching the course plan…');
  const planDepth = DEPTHS.find(d => d.id === depth) || DEPTHS[1];
  const plan = await generatePart({
    kind: 'plan', planDepth,
    retryNote: 'The outline needs a correction. Trying again…',
    onProgress,
    call: (feedback) => callGemini({
      apiKey, model,
      system: DESIGNER,
      user: `${personalization(level, interests)}

Design a course on this topic: "${topic}"

For ${planDepth.label} depth, return exactly ${planDepth.sections} sections. Use the hook to pose a concrete puzzle the learner can solve by the end. Each objective should name an action and what would count as success, such as choosing between two explanations using a specific observation. List only the prerequisites the course actually assumes.

Work backwards from the puzzle. Introduce each idea before a later section needs it. Start with a worked example, then contrast cases that are easy to confuse. In each section's points, identify what the learner will practise and the evidence they will use. Revisit earlier ideas with less guidance as the course progresses. End with a new situation that calls for combining those ideas. Check that every objective gets practice.` + feedback,
      schema: SCHEMAS.plan, maxTokens: 2048, temperature: 0.6,
    }),
  });
  return { topic, level, interests, depth, model, plan };
}

/** Steps 2-5: the full course pack, built on the approved plan. */
export async function generateCourse(draft, creds, onProgress) {
  requireValidPart('plan', draft?.plan);
  const { apiKey, model } = creds;
  const { topic, level, interests, depth, plan } = draft;
  const pers = personalization(level, interests);
  const approvedPlan = JSON.stringify({
    hook: plan.hook, objectives: plan.objectives, prerequisites: plan.prerequisites,
    sections: plan.sections.map(({ id, heading, points }) => ({ id, heading, points })),
  });

  onProgress?.('Writing the lessons… (1 of 5)');
  const reading = await generatePart({
    kind: 'reading', plan,
    retryNote: 'A lesson needs a correction. Learnway is asking once more…',
    onProgress,
    call: (feedback) => callGemini({
      apiKey, model,
      system: DESIGNER,
      user: `${pers}

Write the lessons for the course "${plan.title}" on "${topic}".
Teach the approved objectives. Assume only the listed prerequisites and explain new terms when first needed. Use these section ids, headings and points in order:

${approvedPlan}

Write a 250–450 word markdown lesson for each section. Begin the first lesson with the hook's puzzle. In later lessons, give the learner a reason to recall an earlier idea before using it again. By the end, resolve the puzzle using the evidence the learner can now interpret.

Walk through a concrete case in each lesson. Show how to choose the next step, carry it out and check the result. Contrast a tempting mistake with the observation or calculation that exposes it. Give relevant units and assumptions for quantities. For interpretations, connect specific evidence to an inference and acknowledge a plausible alternative. Label hypothetical cases and never invent quotations or references.

Write exactly two check-ins per lesson. Each question also appears alone on a shuffled flashcard, so include the givens needed to answer it without a diagram or surrounding text.
1. Ask the learner to reconstruct a key step from memory and explain why it works.
2. Change a condition and ask for a prediction or decision. Leave the choice of method to the learner. In the final lesson, use a fresh case that combines earlier ideas.
Write a hint for each question with one concrete first move the learner can reveal. Save the conclusion for the answer, with the reasoning and a way to check it in one or two sentences.

Write a one- or two-sentence "visual" caption for the learner. Name a concrete scene from the worked example and direct attention to the feature that explains the result. Give a specific comparison or path to follow and include the relevant quantities and units. Vary the visual approach to suit each lesson. Omit the "diagram" property because the illustration step supplies it.` + feedback,
      schema: SCHEMAS.reading, maxTokens: 32768,
    }),
  });

  // Supply the actual lessons without repeating SVG markup or unrelated export fields.
  const lessonSource = JSON.stringify(reading.sections.map(({ id, heading, body, visual, questions }) => ({
    id, heading, body, visual, checkIns: questions.map(({ q, answer }) => ({ q, answer })),
  })));
  const studySource = `Approved plan:\n${approvedPlan}\n\nLessons the learner will read:\n${lessonSource}`;

  onProgress?.('Writing the quiz questions… (2 of 5)');
  const quizzes = await generatePart({
    kind: 'quizzes', plan, reading,
    retryNote: 'A quiz needs a correction. Trying again…',
    onProgress,
    call: (feedback) => callGemini({
      apiKey, model,
      system: DESIGNER,
      user: `${pers}

Write section quizzes for the course "${plan.title}" on "${topic}".
${studySource}

Assess every approved objective across the quiz. Give each section three independent questions based on its lesson. Apply the idea to a fresh case, diagnose a plausible mistake, then decide what follows when a condition changes. In later sections, bring back an earlier idea where it helps make the decision. Supply all new facts in the stem. Avoid repeating check-ins or giving away another question's answer.

Give four distinct choices with one defensible answer. Base each distractor on a specific likely error. Match the choices in length, detail and grammatical form so the right answer has no giveaway clues. Vary its position without a repeating pattern. Verify the zero-based answer index after ordering the choices.

In the explanation, show the decisive evidence or calculation. Briefly explain the mistake behind each distractor and give a concrete check the learner can use next time. Refer to choices by meaning so feedback works in any order.` + feedback,
      schema: SCHEMAS.quizzes, maxTokens: 16384,
    }),
  });

  onProgress?.('Drafting slides and narration… (3 of 5)');
  const slides = await generatePart({
    kind: 'slides', plan,
    retryNote: 'The slides need a correction. Trying again…',
    onProgress,
    call: (feedback) => callGemini({
      apiKey, model,
      system: DESIGNER,
      user: `${pers}

Write the lecture version of the course "${plan.title}" on "${topic}".
${studySource}

For each section, write a slide title and 5–7 short bullets that move from the example's givens through the key reasoning. Use the final bullet to ask for a prediction about one small change. Let the learner try before opening the speaker notes. Keep the solution to that prediction in the notes.

In the 60-second notes, talk through the worked example and explain the prediction. Direct attention to a specific feature of the shared reading diagram. Keep the lesson's terminology, quantities, assumptions and visual labels consistent.` + feedback,
      schema: SCHEMAS.slides, maxTokens: 16384,
    }),
  });

  onProgress?.('Writing the conversation and study aids… (4 of 5)');
  const enrichment = await generatePart({
    kind: 'enrichment',
    retryNote: 'The conversation or study aids need a correction. Trying again…',
    onProgress,
    call: (feedback) => callGemini({
      apiKey, model,
      system: DESIGNER,
      user: `${pers}

Create the enrichment pack for the course "${plan.title}" on "${topic}".
${studySource}

1. Write a 14–20 turn audio dialogue that works without a screen. Let the student make a plausible prediction about the opening puzzle and explain it. Have the teacher offer evidence from a worked example and ask what it changes. Let the student challenge an assumption, revise their reasoning and try a new case without prompting. Keep the lessons' assumptions. Respond to each other's ideas and skip routine praise.
2. Connect ideas from every section in a mind map with exactly one root. Each other node names its parent id. Each label doubles as a flashcard prompt. Use a specific term or short question that makes sense alone. Its note should explain the relationship to the parent in one concrete sentence using the lesson's terms.
3. Save mnemonics for genuinely hard-to-remember facts. Pair each with a clear recall prompt that works on its own. An empty array is fine.
4. Include an "application" exercise. Invent a fresh situation where the learner must combine ideas from two lessons to make and justify a decision. Give all the facts needed in the prompt and let the learner choose the method. Offer one useful hint without revealing the decision. In the worked example, show how the evidence supports a conclusion, check it against a plausible alternative and acknowledge any important limits. Keep it short enough to compare with the learner's own attempt.

Avoid reusing the check-ins or these quiz scenarios for the application.
${JSON.stringify(quizzes.sections.flatMap(s => s.questions.map(q => q.q)))}` + feedback,
      schema: SCHEMAS.enrichment, maxTokens: 16384,
    }),
  });

  onProgress?.('Drawing the diagrams… (5 of 5)');
  const diagramSvgs = await generateDiagrams({
    apiKey, model, title: plan.title, level, interests, reportCompletion: false,
    sections: reading.sections.map(s => ({
      id: s.id, heading: s.heading,
      points: (plan.sections.find(p => p.id === s.id)?.points) || [],
      visual: s.visual || '', body: s.body, questions: s.questions,
    })),
  }, onProgress);
  for (const s of reading.sections) {
    if (diagramSvgs.has(s.id)) s.diagram = diagramSvgs.get(s.id);
  }

  const course = {
    meta: {
      topic, level, interests, depth, model,
      title: plan.title,
      createdAt: new Date().toISOString(),
      version: 1,
    },
    plan, reading, quizzes, slides, enrichment,
  };
  const problems = validateCourse(course);
  if (problems.length) throw validationError('course', problems);
  return course;
}

/**
 * Step 5: one inline-SVG diagram per section. Standalone so existing courses
 * can be backfilled without regenerating the whole pack.
 * sections: [{ id, heading, points[], visual, body?, questions? }]. Returns Map id -> svg string.
 */
export async function generateDiagrams({ apiKey, model, title, level, interests, sections, reportCompletion = true }, onProgress) {
  if (!Array.isArray(sections) || !sections.length) return new Map();
  const expectedIds = sections.map(section => section?.id);
  if (expectedIds.some(id => typeof id !== 'string' || !id.trim()) || new Set(expectedIds).size !== expectedIds.length) {
    throw validationError('diagrams', ['requested sections must have unique, nonblank string ids']);
  }
  const brief = sections.map(s =>
    `### ${s.id}: ${s.heading}\nKey points:\n${(s.points || []).map(p => `- ${p}`).join('\n')}\nDiagram caption: ${s.visual || '(none — illustrate the key points)'}` +
    (s.body ? `\nLesson text for the diagram's labels, quantities and assumptions:\n${s.body}` : '') +
    (s.questions?.length ? `\nCheck-ins for the illustrator's reference:\n${s.questions.map(({ q, hint, answer }) => `- ${q}${hint ? ' Hint: ' + hint : ''} Answer: ${answer}`).join('\n')}` : '')
  ).join('\n\n');
  const audience = level || interests ? personalization(level, interests) + '\n\n' : '';
  const attempt = async (feedback) => {
    const out = await callGemini({
      apiKey, model,
      system: DIAGRAM_BRIEF,
      user: `${audience}Illustrate each section${title ? ` of "${title}"` : ''}. Return one diagram per section in the same order, keyed by section id.\n\n${brief}` + feedback,
      schema: SCHEMAS.diagrams, maxTokens: 32768, temperature: 0.7,
    });
    const problems = validatePart('diagrams', out);
    if (!problems.length) {
      remapSectionIds(out.diagrams, sections);
      const ids = new Set(expectedIds);
      for (const d of out.diagrams) {
        if (!ids.has(d.id)) problems.push(`diagrams: unknown section id "${d.id}"`);
      }
      const present = new Set(out.diagrams.map(d => d.id));
      const missing = expectedIds.filter(id => !present.has(id));
      if (missing.length) problems.push(`diagrams: missing section ids ${missing.join(', ')}`);
    }
    return { out, problems };
  };
  let { out, problems } = await attempt('');
  if (problems.length) {
    onProgress?.('The diagrams need a correction. Learnway is asking once more…');
    ({ out, problems } = await attempt(correctionNote(problems, expectedIds)));
    if (problems.length) throw validationError('diagrams', problems);
  }
  const byId = new Map();
  for (const d of out.diagrams) {
    const clean = sanitizeDiagram(d.svg);
    if (!clean) throw new PipelineError(`Diagram for section "${d.id}" came back unusable. Try again — this is usually transient.`, 'validation');
    byId.set(d.id, clean);
  }
  if (reportCompletion) onProgress?.(`Illustrated ${byId.size} diagram${byId.size === 1 ? '' : 's'}.`);
  return byId;
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

// Reuse the API schemas at the trust boundary; valid JSON alone is not a course.
// Unknown fields remain allowed so older exports can carry extra metadata.
function checkShape(value, schema, path, problems) {
  if (value === null && schema.nullable) return;
  const matches = schema.type === 'object' ? isObject(value)
    : schema.type === 'array' ? Array.isArray(value)
    : schema.type === 'integer' ? Number.isInteger(value)
    : typeof value === schema.type;
  if (!matches) { problems.push(`${path}: expected ${schema.type}`); return; }
  if (schema.type === 'string' && !value.trim()) problems.push(`${path}: must not be blank`);
  if (schema.enum && !schema.enum.includes(value)) problems.push(`${path}: unsupported value`);
  if (schema.type === 'object') {
    for (const key of schema.required || []) {
      if (!hasOwn(value, key)) problems.push(`${path}.${key}: missing`);
    }
    for (const [key, sub] of Object.entries(schema.properties)) {
      if (hasOwn(value, key)) checkShape(value[key], sub, `${path}.${key}`, problems);
    }
  } else if (schema.type === 'array') {
    value.forEach((item, i) => checkShape(item, schema.items, `${path}[${i}]`, problems));
  }
}

function nonempty(items, path, problems) {
  if (!items.length) problems.push(`${path}: must not be empty`);
}

function uniqueIds(items, path, problems) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.id)) problems.push(`${path}: duplicate id "${item.id}"`);
    seen.add(item.id);
  }
}

function checkMindmap(nodes, problems) {
  const path = 'enrichment.nodes';
  nonempty(nodes, path, problems);
  uniqueIds(nodes, path, problems);
  if (nodes.filter(n => n.parent === null).length !== 1) problems.push(`${path}: must have exactly one root`);
  const byId = new Map(nodes.map(n => [n.id, n]));
  const checked = new Set();
  for (const node of nodes) {
    if (node.parent !== null && !byId.has(node.parent)) problems.push(`${path}: unknown parent "${node.parent}"`);
    // Walk parent chains iteratively, including disconnected components. A single
    // root plus known parents and no cycles proves every node reaches that root.
    const chain = new Set();
    let current = node;
    while (current && !checked.has(current.id)) {
      if (chain.has(current.id)) { problems.push(`${path}: cycle at "${current.id}"`); break; }
      chain.add(current.id);
      current = current.parent === null ? undefined : byId.get(current.parent);
    }
    for (const id of chain) checked.add(id);
  }
}

const DIAGRAM_MAX_LEN = 32000;
const SVG_TAGS = new Set(['svg', 'g', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'tspan', 'title', 'desc']);
const SVG_ATTRS = new Set(['viewBox', 'xmlns', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'transform', 'class', 'role', 'aria-label']);

/**
 * Scrub an LLM-produced inline SVG down to a safe, self-contained diagram.
 * Strips scripts, foreign content, raster images, event handlers, and external
 * references. Returns the cleaned SVG string, or '' when it is not salvageable.
 */
export function sanitizeDiagram(svg) {
  if (typeof svg !== 'string') return '';
  let out = svg.trim();
  if (out.length > DIAGRAM_MAX_LEN) return '';
  if (!/^<svg[\s>]/i.test(out)) return '';
  // SVG style blocks used to leak selectors into the entire document. Motion
  // now comes only from the viewer; imported diagrams never supply CSS or SMIL.
  out = out.replace(/<(script|style|foreignObject|image|iframe|object)\b[^>]*(?:\/>|>[\s\S]*?(?:<\/\1\s*>|$))/gi, '');
  if (/<!|<\?|javascript:/i.test(out) || !/<\/svg\s*>\s*$/i.test(out)) return '';
  const stack = [], result = [];
  let roots = 0;
  for (const token of out.match(/<[^>]*>|[^<]+|</g) || []) {
    if (!token.startsWith('<')) {
      if (!stack.length && token.trim()) return '';
      result.push(token); continue;
    }
    const match = token.match(/^<(\/?)([a-z][\w:-]*)([\s\S]*?)>$/i);
    if (!match) return '';
    const [, closing, rawTag, attrs] = match, tag = rawTag.toLowerCase();
    if (!SVG_TAGS.has(tag)) continue;
    if (closing) {
      if (stack.pop() !== tag) return '';
      result.push(`</${tag}>`); continue;
    }
    if (tag === 'svg' && (++roots !== 1 || stack.length)) return '';
    if (tag !== 'svg' && !stack.length) return '';
    const clean = [];
    for (const attr of attrs.matchAll(/([\w:-]+)\s*=\s*("[^"]*"|'[^']*'|[^\s/>]+)/g)) {
      const name = attr[1];
      if (!SVG_ATTRS.has(name)) continue;
      let value = /^['"]/.test(attr[2]) ? attr[2].slice(1,-1) : attr[2];
      if (/[<>]/.test(value) || /url\s*\(|javascript:|[\u0000-\u001f]/i.test(value)) continue;
      if (['fill','stroke'].includes(name) && !/^(none|currentColor|#[a-f\d]{3,8}|[a-z]+)$/i.test(value)) continue;
      if (name === 'xmlns' && value !== 'http://www.w3.org/2000/svg') continue;
      if (name === 'class') value = value.split(/\s+/).filter(v => /^lw-[a-z0-9-]+$/.test(v)).join(' ');
      if (!value) continue;
      clean.push(`${name}="${value.replace(/"/g,'&quot;')}"`);
    }
    const selfClose = /\/\s*$/.test(attrs);
    result.push(`<${tag}${clean.length ? ' '+clean.join(' ') : ''}${selfClose ? '/' : ''}>`);
    if (!selfClose) stack.push(tag);
  }
  return roots === 1 && !stack.length ? result.join('') : '';
}

// A full-canvas background behind text is still a text-only response.
// Check newly generated drawings after sanitizing, leaving older imports alone.
function hasDiagramArtwork(svg) {
  if (/<(?:circle|ellipse|line|polyline|polygon|path)\b/.test(svg)) return true;
  const viewBox = svg.match(/^<svg\b[^>]*\bviewBox="([^"]+)"/)?.[1];
  const [left = 0, top = 0, width, height] = viewBox?.trim().split(/[\s,]+/).map(Number) || [];
  for (const [, attrs] of svg.matchAll(/<rect\b([^>]*)>/g)) {
    const rect = Object.fromEntries(Array.from(attrs.matchAll(/([\w:-]+)="([^"]*)"/g), ([, k, v]) => [k, v]));
    if (!rect.width || !rect.height) continue;
    const background = !rect.transform && Number(rect.x || 0) === left && Number(rect.y || 0) === top &&
      (rect.width === '100%' || Number(rect.width) === width) &&
      (rect.height === '100%' || Number(rect.height) === height);
    if (!background) return true;
  }
  return false;
}

function validatePart(kind, value, plan) {
  const problems = [];
  checkShape(value, SCHEMAS[kind], kind, problems);
  // Structural errors must be fixed before reading nested values below.
  if (problems.length) return problems;
  if (kind === 'enrichment') {
    nonempty(value.turns, 'enrichment.turns', problems);
    checkMindmap(value.nodes, problems);
    return problems;
  }
  if (kind === 'diagrams') {
    nonempty(value.diagrams, 'diagrams.diagrams', problems);
    const seen = new Set();
    value.diagrams.forEach((d, i) => {
      const path = `diagrams.diagrams[${i}]`;
      if (seen.has(d.id)) problems.push(`${path}: duplicate id "${d.id}"`);
      seen.add(d.id);
      const clean = typeof d.svg === 'string' ? sanitizeDiagram(d.svg) : '';
      if (!clean) {
        problems.push(`${path}.svg: not a usable inline SVG`);
        return;
      }
      if (!hasDiagramArtwork(clean)) {
        problems.push(`${path}.svg: draw the idea using shapes, lines, or paths beyond the background and labels. Show the lesson's worked example`);
      }
      const labelMarkup = clean.replace(/<[^>]*\/>/g, '');
      const labels = labelMarkup.matchAll(/<(title|text)\b[^>]*>([\s\S]*?)<\/\1>/g);
      const hasLabel = Array.from(labels).some(([, , body]) => {
        const text = body.replace(/<[^>]*>/g, '').replace(/&(?:#x([\da-f]+)|#(\d+)|\w+);/gi, (_, hex, decimal) => {
          const codePoint = hex ? parseInt(hex, 16) : Number(decimal);
          return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '';
        });
        return /[\p{L}\p{N}]/u.test(text);
      });
      if (!hasLabel) {
        problems.push(`${path}.svg: include a readable title or text label describing the drawing`);
      }
    });
    return problems;
  }
  nonempty(value.sections, `${kind}.sections`, problems);
  uniqueIds(value.sections, `${kind}.sections`, problems);
  if (plan && (value.sections.length !== plan.sections.length ||
      value.sections.some((section, i) => section.id !== plan.sections[i]?.id))) {
    problems.push(`${kind}.sections: ids must match the approved plan in order (expected ids in order: [${plan.sections.map(s => s.id).join(', ')}]; received: [${value.sections.map(s => s.id).join(', ')}])`);
  }
  if (kind === 'plan') nonempty(value.objectives, 'plan.objectives', problems);
  value.sections.forEach((section, i) => {
    const path = `${kind}.sections[${i}]`;
    if (kind === 'plan') nonempty(section.points, `${path}.points`, problems);
    if (kind === 'reading' || kind === 'quizzes') nonempty(section.questions, `${path}.questions`, problems);
    if (kind === 'slides') nonempty(section.bullets, `${path}.bullets`, problems);
    if (kind === 'reading' && hasOwn(section, 'diagram')) {
      const clean = typeof section.diagram === 'string' ? sanitizeDiagram(section.diagram) : '';
      // A diagram counts only if something drawable survived sanitizing.
      if (!clean || !/<(rect|circle|ellipse|line|polyline|polygon|path|text|g)[\s>]/i.test(clean)) {
        problems.push(`${path}.diagram: must be a usable inline SVG`);
      }
    }
    if (kind === 'quizzes') section.questions.forEach((q, qi) => {
      const question = `${path}.questions[${qi}]`;
      if (q.choices.length < 2 || q.choices.length > 4) problems.push(`${question}.choices: expected 2 to 4 choices`);
      if (q.answer < 0 || q.answer >= q.choices.length) problems.push(`${question}.answer: must index an existing choice`);
    });
  });
  return problems;
}

function validationError(stage, problems) {
  return new PipelineError(`The ${stage} is incomplete or inconsistent: ${problems.slice(0, 3).join('; ')}. Try again.`, 'validation');
}

function requireValidPart(kind, value, plan) {
  const problems = validatePart(kind, value, plan);
  if (problems.length) throw validationError(kind, problems);
}

/** Validate every field consumed by the views, plus cross-view relationships. */
export function validateCourse(c) {
  if (!isObject(c)) return ['course: expected object'];
  const problems = [];
  if (!isObject(c.meta)) problems.push('meta: expected object');
  else {
    for (const field of ['title', 'topic', 'createdAt']) {
      if (typeof c.meta[field] !== 'string' || !c.meta[field].trim()) problems.push(`meta.${field}: expected nonblank string`);
    }
    for (const field of ['level', 'model', 'interests', 'depth']) {
      if (hasOwn(c.meta, field) && typeof c.meta[field] !== 'string') problems.push(`meta.${field}: expected string`);
    }
    if (typeof c.meta.createdAt === 'string' && !Number.isFinite(Date.parse(c.meta.createdAt))) problems.push('meta.createdAt: invalid date');
  }
  const planProblems = validatePart('plan', c.plan);
  problems.push(...planProblems);
  for (const kind of ['reading', 'quizzes', 'slides', 'enrichment']) {
    problems.push(...validatePart(kind, c[kind], planProblems.length ? undefined : c.plan));
  }
  return problems;
}
