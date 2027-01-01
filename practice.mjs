// Keep progress separate from course content. Stored card references always
// resolve to freshly generated cards, never markup from browser storage.
function itemIds(items) {
  const seen = new Map();
  return items.map(item => {
    const text = JSON.stringify(item);
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    const key = text.length + '-' + (hash >>> 0).toString(36);
    const occurrence = seen.get(key) || 0;
    seen.set(key, occurrence + 1);
    return key + '-' + occurrence;
  });
}

export function localDay(date = new Date()) {
  // Count local calendar days even through a daylight-saving change.
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function dueQuestions(attempt, now) {
  const day = localDay(now);
  const due = [];
  if (Array.isArray(attempt?.reviews)) {
    attempt.reviews.forEach((item, i) => {
      if (!item) return;
      const daily = Number.isInteger(item.missed) && item.missed < day;
      const weekly = item.first + 7 === day && item.week == null;
      if (daily || weekly) due.push(i);
    });
  }
  return due;
}

// An exposed original answer is no longer eligible for a first-choice check.
export function markRevealed(attempt, now) {
  const day = localDay(now);
  const answers = attempt.retry?.answers ?? attempt.answers;
  let changed = false;
  attempt.reviews?.forEach((item, i) => {
    if (item?.first + 7 === day && item.week == null && Number.isInteger(answers[i])) {
      item.week = 'seen';
      changed = true;
    }
  });
  return changed;
}

export function recallScore(attempt, now) {
  const day = localDay(now);
  const due = (attempt.reviews ?? []).filter(item => item && item.first + 7 <= day);
  const tested = due.filter(item => typeof item.week === 'boolean');
  return { correct: tested.filter(item => item.week).length, tested: tested.length, due: due.length };
}

export function recordAnswer(attempt, index, picked, correct, now) {
  const answers = attempt.retry?.answers ?? attempt.answers;
  answers[index] = picked;
  attempt.lastQuestion = index;
  const day = localDay(now);
  attempt.reviews ??= [];
  if (picked !== correct && !attempt.reviews[index]) attempt.reviews[index] = { first: day };
  const item = attempt.reviews[index];
  if (!item) return;
  if (day === item.first + 7 && item.week == null) item.week = picked === correct;
  if (picked !== correct) item.missed = day;
  // Same-day practice cannot retire tomorrow's review.
  else if (item.missed < day) delete item.missed;
}

export function practiceRound(questions, attempt, indices) {
  const firstCount = questions.filter((_, i) => Number.isInteger(attempt.answers[i])).length;
  const firstCorrect = questions.filter((q, i) => attempt.answers[i] === q.answer).length;
  return { indices, answers: [], firstCorrect, firstCount };
}

export function restoreQuiz(course, saved) {
  const questions = course.quizzes.sections.flatMap(s => s.questions);
  const ids = itemIds(questions.map(q => [q.q, q.choices, q.answer]));
  const attempt = { ids, answers: [], reviews: [], lastQuestion: null, reviewSection: null, recall: saved?.recall === true };
  if (Number.isFinite(saved?.resumeMs) && saved.resumeMs >= 0) attempt.resumeMs = saved.resumeMs;
  if (!Array.isArray(saved?.ids) || !Array.isArray(saved.answers)) return attempt;
  const previous = new Map(saved.ids.map((id, i) => [id, i]));
  const retry = saved.retry;
  const retryIndices = new Set(Array.isArray(retry?.indices) ? retry.indices : []);
  const indices = [];
  const retryAnswers = [];
  questions.forEach((q, i) => {
    const old = previous.get(ids[i]);
    if (old === undefined) return;
    if (saved.lastQuestion === old) attempt.lastQuestion = i;
    const valid = choice => Number.isInteger(choice) && choice >= 0 && choice < q.choices.length;
    const answer = saved.answers[old];
    if (!valid(answer)) return;
    attempt.answers[i] = answer;
    if (answer === q.answer) return;
    const item = saved.reviews?.[old];
    if (Number.isInteger(item?.first)) {
      const review = { first: item.first };
      if (Number.isInteger(item.missed)) review.missed = item.missed;
      if (typeof item.week === 'boolean' || item.week === 'seen') review.week = item.week;
      attempt.reviews[i] = review;
    }
    if (retryIndices.has(old)) {
      indices.push(i);
      if (valid(retry.answers?.[old])) retryAnswers[i] = retry.answers[old];
    }
  });
  if (indices.length) {
    attempt.retry = practiceRound(questions, attempt, indices);
    attempt.retry.answers = retryAnswers;
    if (!indices.includes(attempt.lastQuestion)) attempt.lastQuestion = indices[0];
  }
  return attempt;
}

export function restoreCards(cards, saved) {
  const ids = itemIds(cards);
  const byId = new Map(ids.map((id, i) => [id, cards[i]]));
  function resolve(list) {
    return Array.isArray(list) ? [...new Set(list.map(id => byId.get(id)).filter(Boolean))] : [];
  }
  function round(data, ordered) {
    const index = Math.max(0, ordered.indexOf(byId.get(data?.current)));
    const complete = data?.complete === true && ordered.length === data.order?.length
      && ordered.every((card, i) => byId.get(data.order[i]) === card);
    return { cards: ordered, index, complete };
  }
  const order = resolve(saved?.deck?.order);
  const seen = new Set(order);
  const deck = round(saved?.deck, order.concat(cards.filter(card => !seen.has(card))));
  const reviewing = resolve(saved?.review?.order);
  const mastered = new Set(resolve(saved?.mastered));
  return {
    ids: new Map(cards.map((card, i) => [card, ids[i]])),
    deck,
    round: reviewing.length ? round(saved.review, reviewing) : deck,
    mastered,
    practice: new Set(resolve(saved?.practice).filter(card => !mastered.has(card))),
  };
}

export function cardProgress({ ids, deck, round, mastered, practice }) {
  const references = cards => Array.from(cards, card => ids.get(card));
  function position({ cards, index, complete }) {
    return { order: references(cards), current: ids.get(cards[index]), complete };
  }
  return {
    deck: position(deck),
    review: round === deck ? null : position(round),
    mastered: references(mastered),
    practice: references(practice),
  };
}
