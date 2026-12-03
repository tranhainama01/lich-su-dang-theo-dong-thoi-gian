export const LETTERS = ["A", "B", "C", "D"];

export function groupIntoStages(questions, targetLength = 50) {
  if (!questions.length) return [];
  const stageCount = Math.ceil(questions.length / targetLength);
  const size = Math.floor(questions.length / stageCount);
  const extra = questions.length % stageCount;
  const stages = [];
  let start = 0;
  for (let i = 0; i < stageCount; i += 1) {
    const end = start + size + Number(i < extra);
    stages.push(questions.slice(start, end));
    start = end;
  }
  return stages;
}

export function newAttempt(questions, retryIds = null) {
  const selected = retryIds ? questions.filter(({ id }) => retryIds.includes(id)) : questions;
  return {
    mode: retryIds ? "retry" : "all",
    ids: selected.map(({ id }) => id),
    answers: [],
    cursor: 0,
  };
}

export function answerAttempt(attempt, selected) {
  if (!LETTERS[selected] || !attempt.ids[attempt.cursor] || attempt.answers.length !== attempt.cursor) {
    return attempt;
  }
  return { ...attempt, answers: [...attempt.answers, selected] };
}

export function isScorable(question) {
  return Number.isInteger(question?.answer);
}

export function finishAttempt(attempt, questions) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const wrongIds = [];
  let unscored = 0;
  attempt.ids.forEach((id, index) => {
    const question = byId.get(id);
    if (!isScorable(question)) {
      unscored += 1;
    } else if (question.answer !== attempt.answers[index]) {
      wrongIds.push(id);
    }
  });
  const total = attempt.ids.length - unscored;
  return { total, correct: total - wrongIds.length, wrongIds, unscored, mode: attempt.mode };
}

export function readRoute(hash, variants) {
  const [requested, stageMarker, stage, view] = hash.replace(/^#/, "").split("/");
  const variant = variants.includes(requested) ? requested : variants[0];
  const stageNumber = stageMarker === "chang" && /^\d+$/.test(stage) ? Number(stage) : null;
  const starred = stageMarker === "da-danh-dau";
  const requestedView = starred ? stage : view;
  return {
    variant,
    stageNumber,
    view: ["lam", "lam-lai", "ket-qua"].includes(requestedView) ? requestedView : null,
    review: stageMarker === "khong-tinh-diem",
    starred,
  };
}

export function answerDiffers(question) {
  return Number.isInteger(question.sourceAnswer) && question.sourceAnswer !== question.answer;
}

export function isValidAttempt(attempt, questions) {
  if (!attempt || !["all", "retry"].includes(attempt.mode)) return false;
  if (!Array.isArray(attempt.ids) || !Array.isArray(attempt.answers) || !attempt.ids.length) return false;
  const ids = new Set(questions.map(({ id }) => id));
  return attempt.ids.every((id) => ids.has(id))
    && Number.isInteger(attempt.cursor)
    && attempt.cursor >= 0 && attempt.cursor < attempt.ids.length
    && attempt.answers.length >= attempt.cursor
    && attempt.answers.length <= attempt.ids.length
    && attempt.answers.every((answer) => Number.isInteger(answer) && Boolean(LETTERS[answer]));
}

