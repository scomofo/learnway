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
