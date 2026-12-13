// The older sample deliberately has fewer questions. Extend a copy for tests
// that simulate a newly generated course while leaving the import fixture intact.
export function withGeneratedAssessments(sample) {
  const course = structuredClone(sample);
  course.reading.sections[1].questions.push({
    q: 'Which knob moves the frequency of the resonant peak?',
    hint: 'Separate the position of the peak from its height.',
    answer: 'The cutoff knob moves the peak. Resonance changes its prominence.',
  });
  course.quizzes.sections[0].questions.push({
    q: 'A designer removes one of four identical ladder stages. What is the new far-above-cutoff slope?',
    choices: ['6 dB/octave', '12 dB/octave', '18 dB/octave', '24 dB/octave'],
    answer: 2, explain: 'Three stages remain. Each contributes 6 dB/octave, giving 18 dB/octave.',
  });
  course.quizzes.sections[1].questions.push({
    q: 'A resonant patch whistles with the input muted. Which control moves the pitch?',
    choices: ['Input level', 'Cutoff frequency', 'Output volume', 'Input oscillator shape'],
    answer: 1, explain: 'Self-oscillation follows the filter cutoff. The muted input and output level do not set its pitch.',
  }, {
    q: 'A response plot develops a narrow peak at the same frequency. Which change best explains it?',
    choices: ['Higher cutoff', 'A louder input', 'A lower output level', 'More resonance'],
    answer: 3, explain: 'Resonance emphasizes the band around cutoff. Moving cutoff shifts the peak; changing a level affects the whole signal.',
  });
  return course;
}

// Simulate a new Quick generation with all three requested sections.
export function quickGeneratedSample(sample) {
  const course = withGeneratedAssessments(sample);
  const id = 's3';
  const heading = 'Read a filter response';
  course.plan.sections.push({ heading, id, points: [
    'Locate the cutoff region', 'Identify a resonance peak', 'Compare traces under controlled conditions',
  ] });
  course.reading.sections.push({
    id, heading,
    body: 'Plot output level against frequency with the input held constant. Compare two settings. When the peak moves horizontally, the cutoff has shifted. When it grows at the same frequency, resonance has increased.',
    questions: [
      { q: 'Why hold input level steady?', hint: 'Consider what else can change the measured output.', answer: 'A different input level changes the measured output even if the filter stays the same.' },
      { q: 'What would a peak moving to the left suggest?', hint: 'Frequency increases to the right.', answer: 'The peak is at a lower frequency, consistent with a lower cutoff.' },
    ],
  });
  course.quizzes.sections.push({ id, questions: [
    { q: 'Which graph lets you compare the frequencies of two peaks?', choices: ['Level against frequency', 'Level against time', 'Time against pitch class', 'Power against time'], answer: 0, explain: 'A frequency axis locates each peak.' },
    { q: 'Every part of the second trace has risen equally. What should you check first?', choices: ['Resonance', 'Input level', 'Stage count', 'Cutoff frequency'], answer: 1, explain: 'A level change can shift the whole curve vertically.' },
    { q: 'Which comparison isolates the effect of the resonance control?', choices: ['Vary input and cutoff', 'Change both controls', 'Change resonance alone', 'Use unrelated recordings'], answer: 2, explain: 'Holding the other conditions fixed isolates the effect of resonance.' },
  ] });
  course.slides.sections.push({ id, title: heading, bullets: [
    'Read the horizontal frequency scale', 'Compare peak position and height', 'Keep the test input fixed',
  ], notes: 'Use two traces to distinguish a peak moving from a peak growing.' });
  course.enrichment.nodes.push({ id: 'comparison', parent: 'root', label: heading, note: 'Compare peak position and height while holding the input level fixed.' });
  return course;
}
