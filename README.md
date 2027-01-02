# Learnway

A Learn-Your-Way-style AI course pipeline: type a topic, get a full course —
immersive reading, section quizzes, slides with narration, an audio dialogue,
and a mind map — personalized to your level and interests.

Pure static site. The Gemini API is called from your browser; your key never
leaves your machine except to Google.

## Run it

```sh
node serve.mjs        # serves on http://localhost:8130
```

Open an **Included course** immediately—no key or generation required. To generate
your own course, go to **Settings**, and paste a Gemini API key from
[Google AI Studio](https://aistudio.google.com/apikey) (free tier works fine).

No build step, no dependencies.

Choose **Interactive models → Explore all** in the library to open a model
inside its lesson. Try changing the current in a circuit, reversing a sea
breeze or watching a car recover energy while braking. All models run locally.

## Practise a skill

Open **Read → Lesson guide** to check the starting knowledge, jump to a
lesson or try the final challenge. For example, **Everyday Probability**
asks whether a scanner that catches 90% of bad labels is right about 90%
of the parcels it flags. Work out which parcels to count before opening
the hint or the worked example.

- In **Read**, make a prediction before changing a model. At each check-in,
  write your reasoning and compare it with the answer. **Practise lesson**
  jumps to that lesson’s first unanswered quiz question.
- In **Quiz**, hide choices to answer from memory. After a mistake, you can
  review the lesson, return to your question and practise just the items
  you missed. Retry rounds leave the first score intact.
- In **Slides**, hide the key points and explain the illustration. Reveal the
  bullets or speaker notes to check, or jump back to the matching lesson.
- In **Audio**, choose **Hide replies** to think through the next response.
  Playback waits for you to reveal it. The transcript also works on its own.
- In **Mind map**, hide explanations and describe each link between ideas.
  Open individual topics to compare your reasoning.
- In **Flashcards**, mark **Need Practice** and then **Practise marked cards**.
  Try the smaller deck without hints and return to the full deck at your place.

Written answers, quiz attempts and flashcard rounds save in this browser
for each course. Reopen **Quiz** to resume a first attempt or a retry.
**Flashcards** restores your ratings, shuffled order and place in both decks.
After a course update, changed questions and cards start fresh. Course
exports omit personal progress. Markdown puts the answer key after the exercises.

After a miss, return to the library on the next local calendar day. Choose
**Review** under **Due for review** to practise the questions with the choices
hidden. Even a correct retry on the first day gets this delayed check.
A correct answer on a later day clears that question. A miss schedules it
again for tomorrow. **Back to quiz** resumes the original attempt or retry.
The quiz shows the elapsed time from selecting **Review** to focusing the
first question, including any course load.

Seven calendar days after each initial miss, the library offers the question
again, even if you got it right in practice. **Day 7** counts correct first
choices among questions tested and shows how many original misses reached
that date. A later retry cannot change the result. Skipped checks, late
answers and questions whose feedback you opened first on day seven stay
outside the tested count. This measures multiple-choice recall after practice.
**Restart quiz** clears the attempt, reviews and measurements. All practice
works without a Gemini request.

## Read-alongs

Find **Novel read-alongs** just below the library search box with **All levels**
selected. Search for **novels**, **read-alongs**, a title or an author to find
the guides even when a course level is selected. Bring your own copy of the
book. Both illustrated guides work without an API key.

- **Three Farmers on Their Way to a Dance** by Richard Powers uses the novel’s
  chapter sequence. A reader returning at chapter 13, “Great Personalities of
  the First War Era,” can open an optional refresher through chapter 12.
- **Time of White Horses** by Ibrahim Nasrallah follows Nancy Roberts’s English
  translation. Use the episode headings, approximate positions within each book
  and natural breaks in your edition.

Begin at the first stop or use **Set my place** to choose a starting point.
Each stop gives you a reading assignment and something to watch for. Choose
**I’ve read this section** to open just that stop’s discussion, a question
to think over and an optional quiz. **Next reading** returns to a prompt.
The guides keep book-wide sources until the end and offer a comparison when
you’ve reached both final discussions.

Use **My reading notes** to record a detail and your first interpretation.
The discussion brings those notes forward. Choose **Compare with the guide**
when you are ready, then add a reflection. **Recall an earlier reading**
lets you revisit a prior question and your notes without moving your bookmark.

Each book has three tools alongside **Reading**. You can switch views without
moving your bookmark or losing a quiz answer.

- **Character map** shows the people you have met, including the horses in
  Hadiya. Choose a name or follow a connection to see the relationship from
  another point of view. Descriptions change as the story develops.
- **Timeline** places historical events in date order and links to background
  sources. These dates describe real events. They don’t assign dates to scenes
  in either novel.
- **My words** lets you add a word and your own definition from the first page.
  After each reading, two more suggested terms appear. Save a suggestion,
  edit a definition or practise with **Review cards**. **Remove** offers an
  immediate undo. The journal includes the words visible at your bookmark.

The map, timeline and suggestions follow the last section you marked as read.
Returning to an earlier stop restores the definitions you had at that point.
For example, the prompt for chapter 13 shows the map through chapter 12.

Learnway saves a separate bookmark, vocabulary and notes for each novel in this browser.
**Download my journal** saves a text file through your current place. Moving
back hides later reflections and keeps them for when you return. If the
browser cannot save changes, download your notes before leaving the tab.

## How it works

1. **New course** — topic, your level, your interests, depth.
2. **Plan** — Quick, Standard and Deep dive outlines have 3, 5 and 7 sections respectively. Approve the outline or use **Edit course request** to revise your original choices.
3. **Generate** — five generation steps, all as structured JSON:
   - worked examples based on the approved objectives, with two check-ins per section
   - three four-choice quiz questions per section that apply concepts from the finished reading
   - slides + speaker notes
   - audio-lesson dialogue, mind map, mnemonics and a request for a new application exercise
   - labelled SVG illustrations for each section

   The quizzes, slides, audio dialogue and mind map use the completed lessons as source material. The illustrator receives each lesson and its caption. New assessments get one corrective retry if a section has the wrong question count, repeats a question, reuses a reading check-in in its quiz, or supplies duplicate answer choices.
4. **Six views** — Read, Quiz (interactive scoring), Slides, Audio
   (read aloud in-browser with two voices), Mind map, Flashcards. In Read, each check-in lets you open its hint and answer independently. After a missed quiz question, review the corresponding lesson and return to the question with your current attempt intact.
5. Courses save to the browser's localStorage. Export or import them as JSON.
   Export Markdown for a study guide including visuals and further-reading links.

If storage fills during generation, the finished course stays available in
**Unsaved in this tab**. Use **Export JSON** before closing or reloading the
tab, or free some space and click **Retry save**. Saving again makes no new
Gemini requests. Built-in and sample courses are read-only. Imported copies
belong to your library.

## Included courses

The catalog contains **40 included courses**, all available without generation
or an API key. Each has an original final challenge with a hint and a worked
example. Generated and imported courses can also provide this optional exercise
in `enrichment.application` with `prompt`, `hint` and `example` strings.

In **Introduction to Quantum Physics**, start with a bet. Can a thousand red
photons knock more electrons out of a metal than ten violet ones? Try both
colours, build up a double-slit pattern one dot at a time and see what happens
when the apparatus records the path. The last three lessons cover uncertainty,
hydrogen’s spectrum and a way to tell two sources of photon pairs apart.
Allow about an hour for the six experiments. Basic arithmetic is enough.

**Introduction to Quantum Computing** takes about an hour and works on its own.
Count the results of a qubit rotation, try different phases and follow a pair
of wires through a controlled gate. In lesson four, **Build your own circuit**
lets you add up to eight gates. Try a Z on A followed by an H on each wire.
The two likely outcomes change from 00 and 11 to 01 and 10. Changes last while
you switch views in the open course. In the last two lessons, solve a puzzle
with Deutsch’s algorithm and decide whether to pay for extra runs when a
detector makes mistakes.

In **Black Holes: Reading the Evidence**, estimate a central mass
from a star’s orbit, interpret the radio ring around Sagittarius A* and trace a
black hole merger on an interactive waveform. The six lessons take about an hour.

Each mini-course in the table below has three reading sections, visual mental models, check-in
questions, six explained quiz questions, slides with notes, an audio dialogue,
a mind map and automatically derived flashcards. They open from Library without
an API call. Search and level filters apply to the entire included catalog.

| Lesson | Focus |
| --- | --- |
| AP Biology | Membranes, enzyme catalysis, Mendelian inheritance |
| AP Chemistry | Ions, limiting reactants, dynamic equilibrium |
| Intro to Rocket Science | Thrust, ideal rocket equation, orbital motion |
| How Engines Work | Four strokes, torque and power, energy balance |
| Electrical Wiring Fundamentals | Low-voltage DC models, circuit topology, protection roles |
| How GPS Works | Signal timing, four unknowns, position quality |
| Weather | Wind, cloud formation, fronts and uncertainty |
| Plate Tectonics | Lithosphere, boundary types, earthquakes |
| Sound & Music | Waves, pitch and timbre, string resonance |
| Everyday Probability | Outcome counting, combined events, conditional evidence |

The AP lessons are focused introductions, not complete AP courses or official
College Board resources. Electrical examples are conceptual and do not give
household installation procedures. Lessons state model assumptions alongside
worked examples and include further reading from sources such as NASA, NOAA,
USGS, GPS.gov, OpenStax, CCOHS and the US Department of Energy.

### Five expanded courses

Each expanded course has six lessons, twelve reading check-ins, eighteen scored
questions with explained answers, six slides with speaker notes, a teacher/student
audio dialogue, a mind map, visual flashcards and a practical capstone. All thirty
new lessons have captioned, accessible SVG explanations. They use the same six
study views, notes and JSON/Markdown exports as the rest of the catalog, and open
without an API key. Time estimates include the suggested exercises.

| Course | Focus and final exercise | Estimated study time |
| --- | --- | --- |
| Precision Agriculture: From RTK to Automated Fieldwork | RTK quality, corrections, geometry, section timing and field data; design a whole-operation acceptance test | 65 minutes |
| Music Theory for Songwriting & Arrangement | Tonal centre, harmony, voice leading, groove and melody; write and revise an original eight-bar sketch | 70 minutes |
| How Hybrid & Electric Vehicles Work | Energy paths, power versus energy, regeneration, 12V/DC–DC roles and cold-weather loads; prepare an evidence-based service question | 60 minutes |
| The Life & Death of Stars | Pressure support, fuel, lifetimes, H–R diagrams and branching evolution; defend a Sun-like or massive-star path | 65 minutes |
| AI Agents: From Prompt to Reliable Workflow | Tool contracts, retrieval, permissions, failure recovery and evaluation; design a mocked study-plan assistant | 65 minutes |

These are conceptual courses with worked examples and explicit model limits.
The music course supplies notation to hum or play, rather than instrumental
audio. Vehicle lessons do not provide high-voltage repair procedures. The AI
course uses fictional tools and makes no live calls. Source links are available
in the course and its Markdown export. Editorial and acceptance evidence is in
[`docs/interest-courses-review.md`](docs/interest-courses-review.md).

### Ten more expanded courses

Each of these courses contains six lessons, twelve reading check-ins, eighteen
explained scored questions, six captioned SVG illustrations, slides with speaker
notes, a teacher/student dialogue, a mind map, visual flashcards and a worked
capstone. Together they add **60 lessons, 120 check-ins, 180 scored questions and
60 illustrations**. Each has an estimated 65-minute study time including exercises.

| Course | Focus and final exercise |
| --- | --- |
| Soil & Water: Infiltration, Storage & Drainage | Pores, root-zone storage, water budgets and landscape evidence; defend a field-water investigation |
| Hydraulic Systems: Pressure, Flow & Work | Cylinder areas, flow paths, force, speed and power; compare two cylinder choices |
| Feedback Control: From Error to Stable Motion | Loop sign, response, PID, saturation and sampling; write a simulated acceptance plan |
| Sensors & Electronics: From Signal to Measurement | Calibration, dividers, ADCs, filtering and output drivers; verify a fictional sensor against a held-out reference |
| Remote Sensing: From Pixels to Field Decisions | Resolution, reflectance, NDVI, quality flags and ground checks; prepare a matched scouting plan |
| Digital Audio: Sampling, Signal Flow & Mixing | Sample formats, gain, dynamics, routing and latency; document a repeatable mix and export |
| Spacecraft Systems: Power, Heat, Pointing & Data | Coupled resource budgets; distinguish an eclipse-energy pass from a sustained-data failure |
| Everyday Thermodynamics: Heat, Work & Refrigeration | Energy boundaries, heat transfer, engine efficiency and COP; compare an equal heating requirement |
| Experiments & Statistics: From Comparison to Evidence | Experimental units, blocking, uncertainty and hypothesis tests; report a randomized blocked comparison |
| Computer Networks: Packets, Names & Trust | DNS, transport, latency, TLS and permissions; diagnose a fictional service incident |

These use paper, simulated or fictional scenarios. Hardware lessons develop
conceptual reasoning; they do not provide equipment service or installation
procedures. The audio-production course supplies a written session exercise,
diagrams and speech narration. Course JSON is the canonical content, including
primary-source further reading and all worked answers. Review and acceptance
evidence is recorded in [`docs/course-expansion-review.md`](docs/course-expansion-review.md).

The restored October courses also cover Apollo guidance, ADAPT/ISOXML, harmony,
North Korean history, sleight-of-hand theory, orbital rendezvous, Canadian
personal finance, subtractive synthesis, rhythm and the Manhattan Project.

Personal section notes save in this browser. If storage fails, the app shows an
error and keeps the draft while navigating within the current tab; edit again
to retry, or copy it before closing/reloading. Notes are separate from course
JSON and Markdown exports. Flashcard mastery tracks the current study session
and resets when that view is reopened.

## Visual explanations

**28 interactive models** let you change a quantity and see its effect. The
library gallery links to the models in Read. They also appear in Slides.
Each pairs an adjustable scene with a worked example, a question and the
original reference illustration. **Show diagram** returns to the reference.

| Subject | What you can change |
| --- | --- |
| Space | Gas angular momentum, stellar orbital period, rocket mass ratio, spacecraft power demand |
| Weather and fieldwork | Land temperature, water entry rate, GPS bias, boom shutoff delay |
| Sound and music | Gain before clipping, harmonic count, swing percentage, melody transposition |
| Engineering | Resistance, hydraulic flow, link rate, regenerative braking recovery |
| Quantum physics | Wavelength, slit separation, path marker overlap, position spread, hydrogen energy level, analyser angle |
| Quantum computing | Qubit rotation, relative phase, controlled flip, Bell pair sample size, oracle table, readout error |

Across the 40 courses, 99 lessons now have a model or a playable SVG.
The model clock compresses or expands time for study. Use the units in the
scene to interpret the example. The sound and music models are visual.
These simplified demonstrations omit real-world effects described in the lessons.

All 199 included reading sections have authored SVG illustrations, shared with
their slides and visual flashcards. The new 800 × 400 drawings use consistent labels,
colour roles and model-limit annotations. They show mechanisms and quantities:
connected pistons and crank pins, supporting pulley strands, orbit vectors,
oscillating sound particles, reaction counts and probability denominators.

Reading and Slides offer **Enlarge** for a keyboard-accessible focus view with
up to 300% zoom. Motion
studies start paused; **Play** runs one eight-second demonstration, **Pause**
holds the current state, and the **Animation progress** slider seeks independently.
Choose a speed from 0.25× to 2× or enable **Loop**. On a route, the moving
tip follows the drawn path. Ordered diagrams have individual step controls.
Offscreen or background-tab playback freezes. Reduced-motion preferences pause
playback; the learner can still explicitly play or scrub. Labels stay still.
Flashcard illustrations remain static and retain their captions.

On a time-series plot, the player moves a shared cursor along the time axis and marks each curve at that instant. Try the envelope comparison in Subtractive Synthesis or the response, saturation and sampling lessons in Feedback Control. The full curves remain visible while you play or seek.

SVGs are embedded in course JSON and Markdown exports as complete static
drawings. JSON also preserves model identifiers so Learnway can reopen
interactive lessons. Markdown and flashcards use the static drawings.
New Gemini illustrations can use route traces, process steps, flow,
rotation and time-series cursors. Only built-in model identifiers can load
the local canvas demonstrations. Older text-only courses
keep their text fallback. Older embedded SVG CSS is removed at rendering time,
so old pulse effects stop but the drawings remain. The render boundary allows
only basic SVG shapes and text; it removes CSS, links, external images, scripts,
event handlers and SMIL. Generated courses receive the same spacious drawing
brief, but still require human review for subject accuracy and visual quality.

The authored SVGs and captions are stored in the course JSON and need no API calls.
To check the drawings and controls
in Chromium, run `node scripts/visual-acceptance.mjs` against the local server.
`LEARNWAY_VISUAL_OUTPUT` optionally saves the 199 figure screenshots and a layout
verdict. All five browser scripts accept `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`
for an existing Chromium binary. CI runs all five browser suites.

## Files

- `index.html`, `styles.css` — shell
- `app.mjs` — library, wizard, settings, navigation
- `circuit-lab.mjs`, `models/circuit-state.mjs` — two-qubit circuit builder and real amplitude calculations
- `read-along.mjs`, `reading-guide.mjs`, `wordbook.mjs` — book guides, maps, timelines and journal
- `courses/*.mjs`, `courses/art/` — read-along content and illustrations
- `pipeline.mjs` — Gemini client, pedagogy prompts, JSON schemas
- `views.mjs` — six renderers, study interactions and Markdown export
- `models/*.mjs` — local canvas drawings, measurements and model controls
- `diagram-player.mjs`, `trace-player.mjs`, `time-series.mjs` — shared playback and SVG motion
- `courses/index.json`, `courses/*.json` — searchable included catalog and course data
- `sample-course.json` — a fixture course (Moog ladder filter) so you can
  try every view without an API key: Library → "Try the sample course"
- `serve.mjs` — tiny static server for local use

## Notes

- Default model is `gemini-3.8-flash`; alternatives in Settings. If the API
  returns 404, try another model in Settings; the error reports the HTTP status.
- Personalization: every prompt carries your level and interests, so
  analogies come from your world. It never dumbs down — rigor is in the
  system prompt.
- The audio view uses your browser's built-in speech synthesis. No cost,
  works offline once loaded.

## Regression checks

Run `node --test` (Node 22 or newer). The dependency-free suite checks the full
generation pipeline with mocked Gemini responses, the nullable enrichment
schema, model JSON parsing and errors, and Settings storage failures. GitHub
Actions runs these checks and JavaScript syntax checks on pushes and PRs.

Course validation checks the fields consumed by every view, nonempty learning
content, unique section IDs in plan order, quiz choices and answer indices, and
a single rooted mind map without cycles or missing parents. Empty prerequisites
and mnemonics are allowed. Generation validates each step before requesting the
next one; invalid imports leave saved courses unchanged. Older incomplete saved
courses are shown as unavailable without deleting their data.

Desktop browser acceptance runs separately in GitHub Actions with Chromium at
1440 × 1000. It covers the sample and every included course in all six views,
quiz and flashcard interactions, search result identity, level filtering,
note-save failure/recovery/reload, Markdown download, valid/invalid imports,
generation failure/retry, bounded validation retries without duplicated action
handlers after repeated navigation,
and JSON export/reimport. It also checks fenced diagram whitespace and keyboard
scrolling with `toReversed` and `Object.hasOwn` disabled. That compatibility
exercise is not a complete old-browser certification. Gemini
responses are mocked: this proves browser wiring, not live API availability,
generated lesson accuracy, or audible speech quality.

To run browser acceptance locally, start `node serve.mjs` in one terminal, then:

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node scripts/read-along-acceptance.mjs
node scripts/learning-acceptance.mjs
node scripts/browser-acceptance.mjs
node scripts/interest-courses-acceptance.mjs
node scripts/visual-acceptance.mjs
node scripts/models-acceptance.mjs
```

`LEARNWAY_URL` overrides the default `http://127.0.0.1:8130` test address.
`PLAYWRIGHT_MODULE` can point to an existing Playwright installation's `index.mjs`.
No real API key is needed; the script uses a new isolated browser context.

