import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { quickGeneratedSample } from '../test-support/generated-sample.mjs';
import { generatePlan, generateCourse, generateDiagrams, parseJsonLoose, validateCourse, PipelineError } from '../pipeline.mjs';

const sample = JSON.parse(await readFile(new URL('../sample-course.json', import.meta.url)));
const fixture = quickGeneratedSample(sample);
const input = { apiKey: 'test-key', model: 'test-model', topic: 'Filters', level: 'highschool', interests: 'music', depth: 'quick' };
const response = text => ({ status: 200, ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

test('the illustration step cannot silently omit an approved section', async t => {
  t.mock.method(globalThis, 'fetch', async () => response(JSON.stringify({ diagrams: [{ id: 'one', svg: '<svg viewBox="0 0 800 400"><circle cx="40" cy="80" r="15"/><text x="40" y="40">One</text></svg>' }] })));
  await assert.rejects(generateDiagrams({ ...input, sections: [{id:'one'}, {id:'two'}] }), error => error.code === 'validation' && /missing section ids two/.test(error.message));
});

test('a background and text alone get a corrective retry without changing import compatibility', async t => {
  const sections = [{ id: 'route' }, { id: 'steps' }];
  const backgrounds = ['width="800" height="400"', 'width="100%" height="100%"'];
  const labelsOnly = sections.map(({ id }, i) => ({
    id, svg: `<svg viewBox="0 0 800 400"><rect ${backgrounds[i]} fill="#161b22"/><text x="40" y="60">Signal path</text></svg>`,
  }));
  const older = structuredClone(sample);
  older.reading.sections[0].diagram = labelsOnly[0].svg;
  assert.deepEqual(validateCourse(older), []);

  const illustrated = [
    { id: 'route', svg: '<svg viewBox="0 0 800 400"><title>Signal path</title><path class="lw-trace" d="M40 200H700" stroke="#7cc7ff"/></svg>' },
    { id: 'steps', svg: '<svg viewBox="0 0 800 400"><title>Pulse widths</title><rect class="lw-step" aria-label="Input" x="40" y="200" width="60" height="100"/><rect class="lw-step" aria-label="Output" x="300" y="200" width="120" height="100"/></svg>' },
  ];
  const replies = [labelsOnly, illustrated];
  const prompts = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    prompts.push(JSON.parse(init.body).contents[0].parts[0].text);
    return response(JSON.stringify({ diagrams: replies.shift() }));
  });
  const diagrams = await generateDiagrams({ ...input, sections });
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /diagrams\[0\].svg: draw the idea/);
  assert.match(prompts[1], /diagrams\[1\].svg: draw the idea/);
  assert.deepEqual([...diagrams.values()], illustrated.map(d => d.svg));
});

test('diagram generation retries with feedback for missing artwork or labels after sanitization', async t => {
  const [first, second, third] = fixture.plan.sections;
  const validDiagram = { id: third.id, svg: '<svg><title>Response curve</title><path d="M10 20H30L60 80"/></svg>' };
  const incomplete = { diagrams: [
    { id: first.id, svg: '<svg><text>Filter response</text></svg>' },
    { id: second.id, svg: '<svg><circle cx="30" cy="30" r="10"/><text><tspan>&#32;</tspan></text></svg>' },
    validDiagram,
  ] };
  const corrected = { diagrams: [
    { id: first.id, svg: '<svg><title>Filter response above cutoff</title><path d="M10 10H40L80 70"/></svg>' },
    { id: second.id, svg: '<svg><circle cx="30" cy="30" r="10"/><text x="10" y="60"><tspan>&#x0394;</tspan></text></svg>' },
    validDiagram,
  ] };
  const replies = [fixture.reading, fixture.quizzes, fixture.slides, fixture.enrichment, incomplete, corrected];
  const prompts = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    prompts.push(JSON.parse(init.body).contents[0].parts[0].text);
    return response(JSON.stringify(replies.shift()));
  });
  const progress = [];
  const course = await generateCourse({ ...input, plan: fixture.plan }, input, message => progress.push(message));
  assert.equal(prompts.length, 6);
  assert.match(prompts.at(-1), /diagrams\[0\]\.svg: draw the idea/);
  assert.match(prompts.at(-1), /diagrams\[1\]\.svg: include a readable title or text label/);
  assert.equal(progress.length, 6);
  assert.match(progress[4], /5 of 5/);
  assert.match(progress[5], /diagrams.*asking once more/);
  assert.deepEqual(course.reading.sections.map(s => s.diagram), corrected.diagrams.map(d => d.svg));
});

test('approved plan generates a complete course and sends a Gemini-compatible nullable schema', async t => {
  const GOOD_SVG = `<svg viewBox="0 0 400 300"><rect x="10" y="10" width="120" height="60" fill="#7cc7ff"/><text x="20" y="45" font-family="sans-serif" font-size="12" fill="#e8ecf1">Crust</text></svg>`;
  const diagramPayload = { diagrams: fixture.reading.sections.map(s => ({ id: s.id, svg: GOOD_SVG })) };
  const reading = { sections: fixture.reading.sections.map(s => ({
    ...s, visual: `Caption written for ${s.id}`, diagram: '<svg><text>Provisional sketch</text></svg>',
  })) };
  const payloads = [fixture.plan, reading, fixture.quizzes, fixture.slides, fixture.enrichment, diagramPayload];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push(JSON.parse(init.body));
    assert.equal(init.headers['x-goog-api-key'], input.apiKey);
    assert.match(url, /test-model:generateContent$/);
    return response(JSON.stringify(payloads.shift()));
  });
  const draft = await generatePlan(input);
  const progress = [];
  const course = await generateCourse(draft, input, message => progress.push(message));
  assert.equal(requests.length, 6);
  assert.equal(progress.length, 5);
  assert.equal(course.meta.depth, input.depth);
  assert.equal(course.meta.topic, input.topic);
  assert.equal(course.meta.model, input.model);
  assert.equal(course.meta.title, fixture.plan.title);
  assert.ok(Number.isFinite(Date.parse(course.meta.createdAt)));
  for (const key of ['plan', 'quizzes', 'slides', 'enrichment']) assert.deepEqual(course[key], fixture[key]);
  // Reading sections gain their diagrams from step 5.
  assert.equal(course.reading.sections.length, fixture.reading.sections.length);
  course.reading.sections.forEach((s, i) => {
    assert.deepEqual(s, { ...fixture.reading.sections[i], visual: reading.sections[i].visual, diagram: GOOD_SVG });
  });
  assert.deepEqual(validateCourse(course), []);
  const [, writing, quiz, slides, audio, diagrams] = requests.map(request => request.contents[0].parts[0].text);
  const artBrief = requests[5].system_instruction.parts[0].text;
  assert.ok(diagrams.includes(fixture.plan.title));
  assert.ok(diagrams.includes('High school') && diagrams.includes(input.interests));
  for (const motion of ['lw-trace', 'lw-time-series', 'lw-step', 'lw-flow', 'lw-rotate']) {
    assert.ok(artBrief.includes(`class="${motion}"`), motion);
  }
  for (const goal of [...draft.plan.objectives, ...draft.plan.prerequisites]) {
    assert.ok(writing.includes(goal), 'lesson writer receives the approved goals and prerequisites');
  }
  for (const section of reading.sections) {
    for (const prompt of [quiz, slides, audio]) {
      assert.ok(prompt.includes(JSON.stringify(section.body)), 'study materials use the accepted lesson');
      assert.ok(prompt.includes(section.visual));
      assert.ok(prompt.includes(JSON.stringify(section.questions[0].q)));
      assert.ok(!prompt.includes('<svg'), 'prose requests omit SVG markup');
    }
    assert.ok(diagrams.includes(section.body) && diagrams.includes(section.visual));
    for (const { q, answer } of section.questions) assert.ok(diagrams.includes(q) && diagrams.includes(answer));
  }
  const parent = requests[4].generationConfig.responseSchema.properties.nodes.items.properties.parent;
  assert.equal(parent.type, 'string');
  assert.equal(parent.nullable, true);
  const inspect = value => {
    if (!value || typeof value !== 'object') return;
    if ('type' in value) assert.equal(typeof value.type, 'string');
    Object.values(value).forEach(inspect);
  };
  requests.forEach(request => inspect(request.generationConfig.responseSchema));
});

test('loose JSON accepts plain, fenced, and chatter-wrapped payloads', () => {
  for (const text of ['{"a":1}', '```json\n{"a":1}\n```', '```\n{"a":1}\n```', 'Here is the result: {"a":1} Thanks.']) {
    assert.deepEqual(parseJsonLoose(text), { a: 1 });
  }
  for (const text of ['garbage', '{"a":', '```json\n{"a":\n```']) assert.throws(() => parseJsonLoose(text));
});

test('generation uses loose parsing and exposes actionable malformed-output errors', async t => {
  t.mock.method(globalThis, 'fetch', async () => response('```json\n' + JSON.stringify(fixture.plan) + '\n```'));
  assert.deepEqual((await generatePlan(input)).plan, fixture.plan);
  for (const text of ['garbage', '{"title":']) {
    globalThis.fetch = async () => response(text);
    await assert.rejects(generatePlan(input), error => error instanceof PipelineError && error.code === 'parse' && /malformed JSON/.test(error.message));
  }
});

test('HTTP 400 distinguishes request errors from rejected API keys', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ status: 400, text: async () => 'Unknown name "type"' }));
  await assert.rejects(generatePlan(input), error => error.code === 'bad-request' && /Unknown name/.test(error.message));
  globalThis.fetch = async () => ({ status: 400, text: async () => 'API key not valid' });
  await assert.rejects(generatePlan(input), error => error.code === 'bad-key');
});

test('HTTP 402 explains the billing requirement', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ status: 402, ok: false }));
  await assert.rejects(generatePlan(input), error => error instanceof PipelineError && error.code === 'billing' && /billing/i.test(error.message));
});

test('loose JSON salvages a truncated payload but still rejects husks and garbage', () => {
  assert.deepEqual(parseJsonLoose('{"a":1,"b":[1,2'), { a: 1, b: [1, 2] });
  assert.deepEqual(parseJsonLoose('{"a":"x","b":"cut off mid-str'), { a: 'x' });
  assert.deepEqual(parseJsonLoose('{"a":"he said \\"hi\\" ok","b":"cut'), { a: 'he said "hi" ok' });
  // Nothing complete survived in these, so there is nothing to salvage.
  for (const text of ['garbage', '{"a":', '{"a":{"b":', '{"q":"only an unfinished str']) {
    assert.throws(() => parseJsonLoose(text));
  }
});

test('a token-truncated response is reported as truncated, never as malformed', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({
    status: 200, ok: true,
    json: async () => ({
      candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"title": "Filters' }] } }],
      usageMetadata: { promptTokenCount: 512, candidatesTokenCount: 1900, thoughtsTokenCount: 148, totalTokenCount: 2560 },
    }),
  }));
  await assert.rejects(generatePlan(input), error =>
    error instanceof PipelineError && error.code === 'truncated'
    && /ran out of output room/.test(error.message)
    && /1900 output tokens/.test(error.message)
    && /148 thinking tokens/.test(error.message)
    && /shorter course depth/.test(error.message)
    && !/transient/.test(error.message));
});

test('a salvaged truncation fails validation as incomplete, not as a parse error', async t => {
  const full = JSON.stringify(fixture.plan);
  // Cut mid-string inside the last section's heading (the first key of that
  // section object): the repair drops the whole section, keeps the rest.
  const midHeading = full.slice(0, full.lastIndexOf('"heading"') + '"heading":"'.length + 2);
  const salvaged = parseJsonLoose(midHeading);
  assert.equal(salvaged.sections.length, fixture.plan.sections.length - 1);
  assert.equal(salvaged.hook, fixture.plan.hook);
  // Cut inside the required title instead: the salvaged plan parses, then
  // validation — not the parser, not the truncation check — reports the loss.
  const midTitle = full.slice(0, full.lastIndexOf('"title"') + '"title":"'.length + 5);
  t.mock.method(globalThis, 'fetch', async () => ({
    status: 200, ok: true,
    json: async () => ({
      candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: midTitle }] } }],
      usageMetadata: { promptTokenCount: 512, candidatesTokenCount: 2048, thoughtsTokenCount: 300, totalTokenCount: 2860 },
    }),
  }));
  await assert.rejects(generatePlan(input), error =>
    error instanceof PipelineError && error.code === 'validation' && /incomplete/.test(error.message));
});

test('re-slugged section ids are remapped onto the approved plan', async t => {
  const reslug = part => ({ ...part, sections: part.sections.map((s, i) => ({ ...s, id: `model-slug-${i}` })) });
  const GOOD_SVG = `<svg viewBox="0 0 400 300"><rect x="10" y="10" width="120" height="60" fill="#7cc7ff"/><text x="20" y="45" font-family="sans-serif" font-size="12" fill="#e8ecf1">Crust</text></svg>`;
  const diagramPayload = { diagrams: fixture.reading.sections.map(s => ({ id: s.id, svg: GOOD_SVG })) };
  const payloads = [reslug(fixture.reading), reslug(fixture.quizzes), reslug(fixture.slides), fixture.enrichment, diagramPayload];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => response(JSON.stringify(payloads[calls++])));
  const course = await generateCourse({ ...input, plan: fixture.plan }, input);
  // No retry was needed: count and order matched, so the ids were rewritten
  // in place and every part carries the plan's ids.
  assert.equal(calls, 5);
  const planIds = fixture.plan.sections.map(s => s.id);
  for (const kind of ['reading', 'quizzes', 'slides']) {
    assert.deepEqual(course[kind].sections.map(s => s.id), planIds);
  }
  assert.deepEqual(validateCourse(course), []);
});

test('a part with the wrong section count is retried once with the plan ids spelled out', async t => {
  const short = { sections: [fixture.reading.sections[0]] };
  const GOOD_SVG = `<svg viewBox="0 0 400 300"><rect x="10" y="10" width="120" height="60" fill="#7cc7ff"/><text x="20" y="45" font-family="sans-serif" font-size="12" fill="#e8ecf1">Crust</text></svg>`;
  const diagramPayload = { diagrams: fixture.reading.sections.map(s => ({ id: s.id, svg: GOOD_SVG })) };
  const payloads = [short, fixture.reading, fixture.quizzes, fixture.slides, fixture.enrichment, diagramPayload];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push(JSON.parse(init.body));
    return response(JSON.stringify(payloads.shift()));
  });
  const progress = [];
  const course = await generateCourse({ ...input, plan: fixture.plan }, input, message => progress.push(message));
  assert.equal(course.reading.sections.length, fixture.plan.sections.length);
  assert.equal(requests.length, 6);
  const retryPrompt = requests[1].contents[0].parts[0].text;
  assert.match(retryPrompt, /Your previous attempt failed these checks/);
  assert.match(retryPrompt, /return exactly these section ids, in this order: s1, s2, s3/);
  assert.ok(progress.some(message => /asking once more/.test(message)));
});

test('a part that fails twice reports the expected and received section ids', async t => {
  const short = { sections: [{ ...fixture.reading.sections[0], id: 'way-off' }] };
  t.mock.method(globalThis, 'fetch', async () => response(JSON.stringify(short)));
  await assert.rejects(generateCourse({ ...input, plan: fixture.plan }, input), error =>
    error instanceof PipelineError && error.code === 'validation'
    && /expected ids in order: \[s1, s2, s3\]/.test(error.message)
    && /received: \[way-off\]/.test(error.message));
});

test('generation repairs incomplete or repeated assessments without rejecting older courses', async t => {
  assert.deepEqual(validateCourse(sample), []);
  const reading = structuredClone(fixture.reading);
  reading.sections[0].questions[1].q = '  ' + reading.sections[0].questions[0].q;
  reading.sections[0].questions[0].hint = reading.sections[0].questions[0].answer;
  reading.sections[1].body = reading.sections[0].body.replaceAll(' ', '  ');
  reading.sections[1].questions.pop();

  const quizzes = structuredClone(fixture.quizzes);
  const questions = quizzes.sections[0].questions;
  questions[0].q = fixture.reading.sections[0].questions[0].q;
  questions[1].q = questions[0].q.replaceAll(' ', '  ');
  questions[1].choices[1] = questions[1].choices[0];
  quizzes.sections[1].questions.pop();
  const fixedQuizzes = structuredClone(fixture.quizzes);
  fixedQuizzes.sections[0].questions[0].choices = ['1 mW', '1 MW', '1 kW', '1 W'];
  const diagrams = { diagrams: fixture.plan.sections.map(s => ({
    id: s.id, svg: '<svg viewBox="0 0 800 400"><path d="M40 70H80L120 100"/><text x="40" y="40">Filter</text></svg>',
  })) };
  const payloads = [reading, fixture.reading, quizzes, fixedQuizzes, fixture.slides, fixture.enrichment, diagrams];
  const prompts = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    prompts.push(JSON.parse(init.body).contents[0].parts[0].text);
    return response(JSON.stringify(payloads.shift()));
  });
  const course = await generateCourse({ ...input, plan: fixture.plan }, input);
  assert.equal(prompts.length, 7);
  assert.match(prompts[1], /reading section "s1", question 1: the hint gives the answer verbatim/);
  assert.match(prompts[1], /reading section "s2": repeats the lesson from "s1"/);
  assert.match(prompts[1], /reading section "s1", question 2: repeats an earlier question/);
  assert.match(prompts[1], /reading section "s2": expected exactly 2 questions/);
  assert.match(prompts[3], /quizzes section "s1", question 1: repeats a reading check-in/);
  assert.match(prompts[3], /quizzes section "s1", question 2: repeats an earlier question/);
  assert.match(prompts[3], /quizzes section "s1", question 2: provide exactly 4 distinct choices/);
  assert.match(prompts[3], /quizzes section "s2": expected exactly 3 questions/);
  assert.deepEqual(course.quizzes, fixedQuizzes);
});

test('an assessment that still has too few choices on retry stops downstream calls', async t => {
  const quizzes = structuredClone(fixture.quizzes);
  quizzes.sections[0].questions[0].choices.pop();
  const payloads = [fixture.reading, quizzes, quizzes];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => response(JSON.stringify(payloads[calls++])));
  await assert.rejects(generateCourse({ ...input, plan: fixture.plan }, input), error =>
    error instanceof PipelineError && error.code === 'validation' &&
    /quizzes section "s1", question 1: provide exactly 4 distinct choices/.test(error.message));
  assert.equal(calls, 3);
});

test('diagrams with re-slugged ids still attach to the sections they were drawn for', async t => {
  const SVG_A = `<svg viewBox="0 0 800 400"><circle cx="40" cy="80" r="15"/><text x="40" y="40">Alpha</text></svg>`;
  const SVG_B = `<svg viewBox="0 0 800 400"><rect x="40" y="80" width="30" height="30"/><text x="40" y="40">Beta</text></svg>`;
  t.mock.method(globalThis, 'fetch', async () => response(JSON.stringify({
    diagrams: [
      { id: 'first-section', svg: SVG_A },
      { id: 'second-section', svg: SVG_B },
    ],
  })));
  const byId = await generateDiagrams({ ...input, sections: [{ id: 'one' }, { id: 'two' }] });
  assert.equal(byId.get('one'), SVG_A);
  assert.equal(byId.get('two'), SVG_B);
});

test('an inconsistent plan is retried once with its problems spelled out', async t => {
  const broken = { ...fixture.plan, objectives: [] };
  const payloads = [broken, fixture.plan];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push(JSON.parse(init.body));
    return response(JSON.stringify(payloads.shift()));
  });
  const draft = await generatePlan(input);
  assert.deepEqual(draft.plan, fixture.plan);
  assert.equal(requests.length, 2);
  assert.match(requests[1].contents[0].parts[0].text, /plan\.objectives: must not be empty/);
});

for (const [depth, label, target, wrong] of [
  ['quick', 'Quick', 3, 4], ['standard', 'Standard', 5, 3], ['deep', 'Deep dive', 7, 6],
]) {
  test(`${label} plan retries an incorrect length and accepts exactly ${target} sections`, async t => {
    const sections = Array.from({ length: Math.max(target, wrong) }, (_, index) => ({
      ...fixture.plan.sections[index % fixture.plan.sections.length], id: `section-${index + 1}`,
    }));
    const plan = count => ({ ...fixture.plan, sections: sections.slice(0, count) });
    const replies = [plan(wrong), plan(target)];
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (_, init) => {
      requests.push(JSON.parse(init.body).contents[0].parts[0].text);
      return response(JSON.stringify(replies.shift()));
    });
    const draft = await generatePlan({ ...input, depth });
    assert.equal(requests.length, 2);
    assert.ok(requests[0].includes(`return exactly ${target} sections`));
    assert.ok(requests[1].includes(`${label} requires exactly ${target} sections (received ${wrong})`));
    assert.deepEqual(draft.plan, plan(target));
  });
}

test('generation requests carry raised output budgets and pinned low thinking', async t => {
  const GOOD_SVG = `<svg viewBox="0 0 400 300"><rect x="10" y="10" width="120" height="60" fill="#7cc7ff"/><text x="20" y="45" font-family="sans-serif" font-size="12" fill="#e8ecf1">Crust</text></svg>`;
  const diagramPayload = { diagrams: fixture.reading.sections.map(s => ({ id: s.id, svg: GOOD_SVG })) };
  const payloads = [fixture.plan, fixture.reading, fixture.quizzes, fixture.slides, fixture.enrichment, diagramPayload];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push(JSON.parse(init.body));
    return response(JSON.stringify(payloads.shift()));
  });
  const draft = await generatePlan(input);
  await generateCourse(draft, input);
  // plan, reading, quizzes, slides, enrichment, diagrams.
  assert.deepEqual(requests.map(r => r.generationConfig.maxOutputTokens), [2048, 32768, 16384, 16384, 16384, 32768]);
  for (const r of requests) assert.equal(r.generationConfig.thinkingConfig.thinkingLevel, 'low');
});
