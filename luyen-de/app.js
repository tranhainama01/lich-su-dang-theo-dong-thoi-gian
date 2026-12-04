import {
  LETTERS, groupIntoStages, newAttempt, answerAttempt, finishAttempt,
  readRoute, answerDiffers, isScorable, isValidAttempt,
} from "./core.js?v=10";

const variants = {
  "tu-bien-soan": {
    title: "Tự biên soạn",
    description: "Luyện theo các chủ đề của giáo trình Lịch sử Đảng và tài liệu hướng dẫn học tập NEU.",
    file: "./questions-authored.json?v=8",
    notes: "./option-notes-authored.json?v=8",
  },
  "de-goc": {
    title: "Đề gốc",
    description: "Luyện câu hỏi và bốn phương án từ đề mẫu, kèm ghi chú đối chiếu khi chấm.",
    file: "./questions-source.json?v=8",
    notes: "./option-notes-source.json?v=8",
    firstEditionCount: 162,
  },
  "doi-goc-hoi": {
    title: "Đổi góc hỏi",
    description: "Ôn cùng dữ kiện trong Đề gốc nhưng đổi thứ cần tìm, như từ hỏi tác giả sang hỏi tác phẩm hoặc năm. Sau khi trả lời, bạn có thể mở câu gốc để đối chiếu.",
    file: "./questions-reframed.json?v=2",
    firstEditionCount: 160,
    stageSize: 55,
  },
  "dai-hoi-xiv": {
    title: "Đại hội XIV",
    description: "Một đề riêng về Đại hội XIV năm 2026, từ diễn biến và nhân sự đến các mục tiêu và đột phá trong Nghị quyết.",
    file: "./questions-congress-xiv.json?v=1",
    references: [
      ["Nghị quyết Đại hội XIV", "https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-quyet-dai-hoi-dai-bieu-toan-quoc-lan-thu-xiv-cua-dang-119260206221643667.htm"],
      ["Báo cáo về các văn kiện trình Đại hội XIV", "https://tulieuvankien.dangcongsan.vn/bo-chinh-tri-ban-bi-thu-ban-chap-hanh-trung-uong/dai-hoi-dang/lan-thu-xiv/bao-cao-ve-cac-van-kien-trinh-dai-hoi-xiv-dang-cong-san-viet-nam.html"],
      ["Kết quả Đại hội và Hội nghị Trung ương lần thứ nhất khóa XIV", "https://daihoidangtoanquoc.vn/dai-hoi-lan-thu-xiv-cua-dang-da-thanh-cong-rat-tot-dep-post2744.html"],
    ],
  },
  "phan-biet-dai-hoi": {
    title: "Phân biệt Đại hội I–XIV",
    description: "Ôn cả 14 kỳ Đại hội qua mốc thời gian, nhân vật, quyết định nổi bật và các câu so sánh những kỳ dễ nhầm.",
    file: "./questions-congress-comparison.json?v=1",
    stageSize: 56,
    references: [
      ["Các kỳ Đại hội I–XII", "https://baochinhphu.vn/dang-cong-san-viet-nam-qua-cac-ky-dai-hoi-102286517.htm"],
      ["Nghị quyết Đại hội XIII", "https://baochinhphu.vn/toan-van-nghi-quyet-dai-hoi-dai-bieu-toan-quoc-lan-thu-xiii-cua-dang-102288263.htm"],
      ["Nghị quyết Đại hội XIV", "https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-quyet-dai-hoi-dai-bieu-toan-quoc-lan-thu-xiv-cua-dang-119260206221643667.htm"],
    ],
  },
};
const main = document.getElementById("main");
const brand = document.getElementById("brand");
const returnLink = document.getElementById("return-link");
const storageKey = "lich-su-dang-neu-progress-v1";
const starredKey = "lich-su-dang-neu-starred-v1";
const starredPracticeKey = "lich-su-dang-neu-starred-practice-v1";
const gradingRevision = 6;
const reviewSection = "khong-tinh-diem";
const desktopQuiz = window.matchMedia("(min-width: 1000px)");
const revisedAuthored = new Set(["TS-001", "TS-011", "TS-016", "TS-026", "TS-046", "TS-074", "TS-085", "TS-088", "TS-093", "TS-102", "TS-118", "TS-145", "TS-148", "TS-183", "TS-185", "TS-242", "TS-267", "TS-278", "TS-282", "TS-298", "TS-304", "TS-309", "TS-310", "TS-317", "TS-319", "TS-323", "TS-434", "TS-437", "TS-454", "TS-463", "TS-495", "TS-503", "TS-505", "TS-507"]);
const revisedSource = new Set(["d086-159", "x-l06-6-20-1", "x-d059-1-004-1", "x-d059-3-021-1", "x-d086-30-287-1", "x-d086-37-88-1", "d075-table-15"]);
function migrateDrafts(state, variant) {
  if (state.draftRevision === gradingRevision) return;
  const affected = variant === "de-goc" ? revisedSource : revisedAuthored;
  for (const draft of Object.values(state.attempts)) {
    if (!draft || !Array.isArray(draft.ids) || !Array.isArray(draft.answers)) continue;
    const redoAt = draft.ids.slice(0, draft.answers.length).findIndex(id => affected.has(id));
    if (redoAt < 0) continue;
    draft.cursor = redoAt;
    draft.answers = draft.answers.slice(0, redoAt);
  }
  state.draftRevision = gradingRevision;
}
const banks = new Map();
let renderId = 0;
let storageAvailable = true;
let progress = {};

try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
  if (stored && typeof stored === "object" && !Array.isArray(stored)) progress = stored;
} catch {
  storageAvailable = false;
}

function readSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function loadStars() {
  const saved = readSaved(starredKey);
  return new Set(Array.isArray(saved) ? saved.filter((value) => typeof value === "string") : []);
}

let starredIds = loadStars();
const storedStarredPractice = readSaved(starredPracticeKey);
const starredPractice = { attempts: { all: storedStarredPractice?.attempt }, lastResult: storedStarredPractice?.lastResult };
let starsStored = true;

function el(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content != null) node.textContent = content;
  return node;
}

function anchor(text, href, className) {
  const node = el("a", className, text);
  node.href = href;
  return node;
}

function button(text, handler, className = "cta") {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", handler);
  return node;
}

function starKey(variant, questionId) {
  return variant + "/" + questionId;
}

function paintStar(control) {
  const marked = starredIds.has(control.dataset.star);
  control.setAttribute("aria-pressed", String(marked));
  control.title = marked ? "Bỏ đánh dấu sao" : "Đánh dấu sao";
  control.firstElementChild.textContent = marked ? "★" : "☆";
}

function starButton(key, afterToggle) {
  const control = button("", () => {
    if (starsStored) starredIds = loadStars();
    if (starredIds.has(key)) starredIds.delete(key);
    else starredIds.add(key);
    starsStored = saveLocal(starredKey, [...starredIds]);
    for (const star of main.querySelectorAll("[data-star]")) paintStar(star);
    if (afterToggle) afterToggle();
  }, "star-button");
  control.dataset.star = key;
  control.setAttribute("aria-label", "Đánh dấu sao");
  const icon = el("span");
  icon.setAttribute("aria-hidden", "true");
  control.append(icon);
  paintStar(control);
  return control;
}

function external(text, url, allowed = true) {
  if (allowed && /^https?:\/\//i.test(url || "")) {
    const node = anchor(text, url);
    node.target = "_blank";
    node.rel = "noopener noreferrer";
    return node;
  }
  return document.createTextNode(text);
}

function route(variant, stage = null, view = null) {
  return "#" + variant + (stage ? "/chang/" + stage + (view ? "/" + view : "") : "");
}

function attemptRoute(variant, stage, mode) {
  return route(variant, stage, mode === "retry" ? "lam-lai" : "lam");
}

function reviewRoute(variant = "de-goc") {
  return route(variant) + "/" + reviewSection;
}

function starredRoute(variant, view = null) {
  return route(variant) + "/da-danh-dau" + (view ? "/" + view : "");
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function getBank(variant) {
  if (!banks.has(variant)) {
    const bank = variants[variant];
    const inline = document.getElementById("bank-" + variant);
    const response = inline
      ? Promise.resolve(JSON.parse(inline.textContent))
      : fetch(bank.file).then((res) => {
          if (!res.ok) throw new Error("Question bank unavailable");
          return res.json();
        });
    const notes = bank.notes
      ? fetch(bank.notes).then((res) => res.ok ? res.json() : null).catch(() => null)
      : Promise.resolve(null);
    const request = Promise.all([response, notes])
      .then(([questions, optionNotes]) => {
        if (optionNotes) {
          for (const question of questions) question.optionNotes = optionNotes[question.id];
        }
        const firstEditionCount = bank.firstEditionCount;
        if (!firstEditionCount) return groupIntoStages(questions, bank.stageSize);
        // Keep the first edition's stages stable for saved answers and links.
        return [
          ...groupIntoStages(questions.slice(0, firstEditionCount), bank.stageSize),
          ...groupIntoStages(questions.slice(firstEditionCount), bank.stageSize),
        ];
      })
      .catch((error) => {
        banks.delete(variant);
        throw error;
      });
    banks.set(variant, request);
  }
  return banks.get(variant);
}

function stageKey(variant, stageNumber) {
  return variant + ":" + stageNumber;
}

function stageState(variant, stageNumber) {
  const key = stageKey(variant, stageNumber);
  if (!progress[key] || typeof progress[key] !== "object" || Array.isArray(progress[key])) progress[key] = {};
  const state = progress[key];
  state.attempts ??= {};
  // Keep drafts saved before stages had separately resumable modes.
  const legacy = state.attempt;
  if (legacy && ["all", "retry"].includes(legacy.mode)) {
    state.attempts[legacy.mode] ??= legacy;
    delete state.attempt;
  }
  migrateDrafts(state, variant);
  return state;
}

function save() {
  if (!storageAvailable) return;
  storageAvailable = saveLocal(storageKey, progress);
}

function saveLocal(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function saveStarredPractice() {
  saveLocal(starredPracticeKey, { attempt: starredPractice.attempts.all, lastResult: starredPractice.lastResult });
}

function show(view, title, focus = true) {
  document.title = title + " · Ôn Lịch sử Đảng NEU";
  main.replaceChildren(view);
  main.setAttribute("aria-busy", "false");
  window.scrollTo({ top: 0, behavior: "instant" });
  if (focus) focusHeading(view.querySelector("h1"));
}

function focusHeading(heading) {
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function sourcesPanel(references) {
  const details = el("details", "references");
  details.append(el("summary", "", "Tài liệu đối chiếu"));
  const list = el("ul");
  if (references) {
    for (const [title, url] of references) {
      const item = el("li");
      item.append(external(title, url));
      list.append(item);
    }
    details.append(list);
    return details;
  }
  list.append(el("li", "", "GT19 — Giáo trình Lịch sử Đảng Cộng sản Việt Nam, hệ không chuyên, bản ghi Hà Nội, tháng 6/2019."));
  const hd = el("li");
  hd.append(
    external("HD24 — Hướng dẫn học tập Lịch sử Đảng Cộng sản Việt Nam tại NEU, NXB Dân trí, 2024", "https://drive.google.com/drive/folders/1OC-kCc8efjpwbjJUv4LC2G8ZCTCeVe_4"),
    ". Số trang trong ghi chú tính theo trang PDF.",
  );
  list.append(hd);
  details.append(list);
  return details;
}

function dashboard(variant, stages) {
  const view = el("div", "dashboard");
  const navigation = el("nav", "variant-nav");
  navigation.setAttribute("aria-label", "Chọn bộ câu hỏi");
  for (const [key, data] of Object.entries(variants)) {
    const link = anchor(data.title, route(key));
    if (key === variant) link.setAttribute("aria-current", "page");
    navigation.append(link);
  }

  const bank = variants[variant];
  const totalQuestions = stages.reduce((total, stage) => total + stage.length, 0);
  const hero = el("section", "hero");
  hero.append(
    el("h1", "", bank.title),
    el("p", "", bank.description),
    el("p", "metric", totalQuestions + " câu · " + stages.length + " chặng"),
  );
  view.append(navigation, hero);
  const markedLink = anchor("", starredRoute(variant), "review-shortcut starred-shortcut");
  const star = el("span", "starred-icon", "★");
  star.setAttribute("aria-hidden", "true");
  markedLink.append(star, el("span", "", "Câu đã đánh dấu"), el("span", "star-count", String(starredIds.size)));
  view.append(markedLink);
  if (bank.notes) {
    const unscored = reviewQuestions(stages).length;
    hero.append(el("p", "grading-count", (totalQuestions - unscored) + " câu có đáp án đối chiếu · " + unscored + " câu cần lưu ý"));
    if (unscored) {
      const link = anchor("", reviewRoute(variant), "review-shortcut");
      const arrow = el("span", "review-arrow", "→");
      arrow.setAttribute("aria-hidden", "true");
      link.append(el("span", "", unscored + " câu không tính điểm"), arrow);
      view.append(link);
    }
  }
  const completed = stages.filter((_, index) => stageState(variant, index + 1).fullResult).length;
  const title = el("div", "list-title");
  title.append(el("h2", "", "Chặng luyện tập"), el("p", "", completed + "/" + stages.length + " chặng đã làm"));
  const list = el("ol", "stage-list");

  stages.forEach((questions, index) => {
    const number = index + 1;
    const state = stageState(variant, number);
    const drafts = Object.values(state.attempts).filter((attempt) => isValidAttempt(attempt, questions));
    const link = anchor("", route(variant, number), "stage");
    const badge = el("span", "stage-index", String(number).padStart(2, "0"));
    badge.setAttribute("aria-hidden", "true");
    const description = el("div");
    let detail = questions.length + " câu";
    if (drafts.length === 1) {
      const [draft] = drafts;
      detail += " · Đang làm " + draft.answers.length + "/" + draft.ids.length + " câu";
    } else if (drafts.length > 1) {
      detail += " · " + drafts.length + " lượt đang làm";
    } else if (state.fullResult) {
      detail += " · " + state.fullResult.correct + "/" + state.fullResult.total + " đúng ở lượt đầy đủ";
    }
    description.append(el("h3", "", "Chặng " + number), el("p", "", detail));
    link.append(badge, description, el("span", "stage-action", "Mở →"));
    const row = el("li");
    row.append(link);
    list.append(row);
  });
  view.append(title, list, sourcesPanel(bank.references));
  return view;
}

function sourceLine(question, showStatus = false) {
  const line = el("p", "source-line");
  line.append("Nguồn · ", external(question.source.title, question.source.url));
  if (question.source.detail) line.append(" · " + question.source.detail);
  if (question.duplicateOf) line.append(" · Câu này xuất hiện hai lần trong ngân hàng, cùng vị trí ở bản gốc.");
  if (showStatus && !isScorable(question)) line.append(" · Câu có ghi chú đối chiếu");
  return line;
}

function label(question, index) {
  return question.labels?.[index] || LETTERS[index];
}

function fullAnswer(question, index) {
  return label(question, index) + " · " + question.options[index];
}

function evidenceLine(question) {
  const line = el("p", "evidence");
  line.append("Căn cứ · ", external(question.evidence, question.evidenceUrl));
  return line;
}

function optionBreakdown(question, selected = null) {
  if (question.optionNotes?.length !== question.options.length) return null;
  const section = el("section", "option-breakdown");
  section.append(el("h3", "", "Giải thích từng phương án"));
  const list = el("ol", "option-explanations");
  question.optionNotes.forEach(([description, reference], index) => {
    const row = el("li", "option-explanation");
    const expected = isScorable(question) && index === question.answer;
    if (expected) row.classList.add("explained-correct");
    const lead = el("div", "explained-lead");
    const text = el("div", "explained-text");
    lead.append(el("span", "explained-label", label(question, index)));
    text.append(el("p", "explained-choice", question.options[index]));
    const tags = el("div", "explained-tags");
    if (expected) tags.append(el("span", "explain-tag expected", "Đáp án cần chọn"));
    if (index === selected) tags.append(el("span", "explain-tag", "Bạn đã chọn"));
    if (index === question.sourceAnswer && question.sourceAnswer !== question.answer) {
      tags.append(el("span", "explain-tag original", "Mẫu chọn"));
    }
    if (tags.childElementCount) text.append(tags);
    text.append(el("p", "explained-note", description));
    if (reference) text.append(el("p", "explained-reference", reference));
    row.append(lead, text);
    list.append(row);
  });
  section.append(list);
  return section;
}

function originalQuestion(origin) {
  const details = el("details", "origin-question");
  const expected = el("p");
  expected.append(el("strong", "", "Đáp án đối chiếu của câu gốc "), origin.checkedAnswer);
  details.append(
    el("summary", "", "Xem câu hỏi gốc"),
    el("p", "origin-prompt", origin.prompt),
    expected,
  );
  if (origin.materialAnswer) {
    const original = el("p");
    original.append(el("strong", "", "Đáp án ghi trong tài liệu gốc "), origin.materialAnswer);
    details.append(original);
  }
  if (origin.explanation) details.append(el("p", "", origin.explanation));
  if (origin.note) details.append(el("p", "", origin.note));
  return details;
}

function reviewQuestions(stages) {
  return stages.flat().filter((question) => !isScorable(question));
}

function reviewView(stages, variant) {
  const questions = reviewQuestions(stages);
  const view = el("section", "review");
  const heading = el("div", "review-heading");
  heading.append(el("h1", "", questions.length + " câu không tính điểm"));
  view.append(heading);
  if (!questions.length) return view;

  const list = el("div", "review-list");
  list.id = "review-questions";
  const cards = questions.map((question, index) => {
    const card = el("details", "review-card");
    card.open = index === 0;
    const summary = el("summary", "", question.prompt);
    const body = el("div", "review-body");
    const meta = el("div", "question-head review-source");
    meta.append(sourceLine(question), starButton(starKey(variant, question.id)));
    body.append(meta);
    const explanations = optionBreakdown(question);
    if (!explanations) {
      const choices = el("ul", "review-choices");
      question.options.forEach((_, index) => choices.append(el("li", "", fullAnswer(question, index))));
      body.append(choices);
    }

    const initial = el("p", "review-key");
    const answer = Number.isInteger(question.sourceAnswer)
      ? fullAnswer(question, question.sourceAnswer)
      : "Tài liệu không ghi phương án.";
    initial.append(el("strong", "", "Đáp án gốc"), answer);
    if (variant === "de-goc") body.append(initial);

    const rationale = el("p", "review-rationale");
    rationale.append(el("strong", "", "Lý do không tính điểm"), question.explanation);
    if (question.sourceNote) {
      body.append(rationale, el("p", "review-note", question.sourceNote));
    } else {
      body.append(rationale);
    }
    if (question.evidence) body.append(evidenceLine(question));
    if (explanations) body.append(explanations);
    card.append(summary, body);
    list.append(card);
    return card;
  });
  const labelForToggle = () => cards.every((card) => card.open) ? "Thu gọn tất cả" : "Mở tất cả";
  const toggle = button(labelForToggle(), () => {
    const shouldOpen = cards.some((card) => !card.open);
    cards.forEach((card) => { card.open = shouldOpen; });
    toggle.textContent = labelForToggle();
  }, "cta secondary review-toggle");
  toggle.setAttribute("aria-controls", list.id);
  cards.forEach((card) => card.addEventListener("toggle", () => {
    toggle.textContent = labelForToggle();
  }));
  heading.append(toggle);
  view.append(list);
  return view;
}

function paintAnswer(question, selected, controls, feedback) {
  const scorable = isScorable(question);
  const correct = selected === question.answer;
  controls.forEach((control, index) => {
    control.classList.toggle("is-correct", scorable && index === question.answer);
    control.classList.toggle("is-wrong", scorable && index === selected && !correct);
    control.classList.toggle("is-selected", !scorable && index === selected);
    control.setAttribute("aria-disabled", "true");
    control.tabIndex = -1;
    let status = "";
    if (scorable && index === question.answer) status = ", đáp án đúng";
    else if (index === selected) status = scorable ? ", đã chọn, sai" : ", đã chọn";
    control.setAttribute("aria-label", label(question, index) + ". " + question.options[index] + status);
  });

  const hasSourceAnswer = Number.isInteger(question.sourceAnswer)
    && Boolean(question.options[question.sourceAnswer]);
  feedback.classList.toggle("is-wrong", scorable && !correct);
  feedback.classList.toggle("is-unscored", !scorable);
  if (scorable) {
    feedback.append(
      el("h2", "", correct ? "Đúng rồi" : "Chưa đúng"),
      el("p", "", "Đáp án đối chiếu · " + fullAnswer(question, question.answer)),
    );
  } else {
    feedback.append(
      el("h2", "", "Câu này không tính điểm"),
      el("p", "", question.grading === "ambiguous" ? "Đề có vấn đề về câu hỏi hoặc lựa chọn." : "Chưa đủ căn cứ để xác định đáp án."),
    );
  }
  const repeated = question.optionNotes?.some(([text]) => text === question.explanation);
  if (question.explanation && !repeated) feedback.append(el("p", "verdict-explanation", question.explanation));
  if (question.evidence) feedback.append(evidenceLine(question));

  if (hasSourceAnswer || question.sourceNote) {
    const differs = scorable && hasSourceAnswer && answerDiffers(question);
    const original = el("div", differs || !scorable || question.sourceNote ? "source-discrepancy" : "");
    if (differs) original.append(el("p", "", "Phương án trong tài liệu gốc khác đáp án đối chiếu."));
    if (hasSourceAnswer) {
      const originalLabel = {
        highlight: "Tài liệu gốc tô vàng",
        bold: "Tài liệu gốc in đậm",
      }[question.sourceMarker] || "Đáp án tài liệu gốc";
      original.append(el("p", "", originalLabel + " · " + fullAnswer(question, question.sourceAnswer)));
    }
    if (question.sourceNote) original.append(el("p", "", question.sourceNote));
    feedback.append(original);
  }
  if (question.origin) feedback.append(originalQuestion(question.origin));
  const explanations = optionBreakdown(question, selected);
  if (explanations) feedback.append(explanations);
  feedback.hidden = false;
}

function latestResult(state) {
  return state.lastResult || state.fullResult;
}

function latestWrongIds(state, questions) {
  const wrongIds = new Set(latestResult(state)?.wrongIds || []);
  return questions.filter((question) => isScorable(question) && wrongIds.has(question.id)).map(({ id }) => id);
}

function startAttempt(variant, stageNumber, questions, state, retryIds = null) {
  const fresh = newAttempt(questions, retryIds);
  const existing = state.attempts[fresh.mode];
  if (isValidAttempt(existing, questions) && existing.answers.length > 0) {
    const prompt = fresh.mode === "retry"
      ? "Bỏ tiến độ lượt làm lại đang dở để bắt đầu lượt làm lại mới?"
      : "Bỏ tiến độ lượt làm cả chặng đang dở để bắt đầu lượt mới?";
    if (!window.confirm(prompt)) return;
  }
  state.attempts[fresh.mode] = fresh;
  save();
  go(attemptRoute(variant, stageNumber, fresh.mode));
}

function stageMenu(variant, stageNumber, questions, state) {
  const view = el("section", "stage-menu");
  const summary = latestResult(state);
  const retryIds = latestWrongIds(state, questions);
  const box = el("div", "result-box");
  box.append(
    el("p", "stage-kicker", variants[variant].title),
    el("h1", "", "Chặng " + stageNumber),
    el("p", "stage-meta", questions.length + " câu"),
  );

  if (summary) {
    const last = el("div", "latest-attempt");
    const mode = summary.mode === "retry" ? "Làm lại câu sai" : "Làm cả chặng";
    last.append(
      el("h2", "", "Lượt hoàn thành gần nhất"),
      el("p", "", mode + " · " + summary.correct + "/" + summary.total + " câu đúng"),
    );
    box.append(last);
  }

  const actions = el("div", "stage-menu-actions");
  let continuing = false;
  for (const [mode, text] of [["all", "Tiếp tục lượt đang làm"], ["retry", "Tiếp tục lượt làm lại"]]) {
    const draft = state.attempts[mode];
    if (!isValidAttempt(draft, questions)) continue;
    const resume = anchor("", attemptRoute(variant, stageNumber, mode), continuing ? "cta secondary" : "cta");
    resume.append(
      el("span", "", text),
      el("small", "", draft.answers.length + "/" + draft.ids.length + " câu đã trả lời"),
    );
    actions.append(resume);
    continuing = true;
  }

  actions.append(button("Bắt đầu lượt mới", () => {
    startAttempt(variant, stageNumber, questions, state);
  }, continuing ? "cta secondary" : "cta"));

  if (retryIds.length) {
    actions.append(button("Làm lại " + retryIds.length + " câu sai", () => {
      startAttempt(variant, stageNumber, questions, state, retryIds);
    }, "cta secondary"));
  } else {
    const note = summary ? "Lượt gần nhất không có câu sai để làm lại." : "Hoàn thành một lượt để có danh sách câu sai.";
    actions.append(el("p", "stage-meta", note));
  }
  if (summary) {
    actions.append(anchor("Xem kết quả gần nhất", route(variant, stageNumber, "ket-qua"), "cta secondary"));
  }
  box.append(actions);
  view.append(box);
  return view;
}

function quiz({ variant, questions, state, mode, context, finishRoute, persist }) {
  const attempt = state.attempts[mode];
  const cursor = attempt.cursor;
  const selected = attempt.answers[cursor];
  const answered = Number.isInteger(selected);
  const questionById = new Map(questions.map((question) => [question.id, question]));
  const question = questionById.get(attempt.ids[cursor]);
  const view = el("section", "quiz");
  const meta = el("div", "meta-row");
  meta.append(
    el("strong", "", question.bank ? context + " · " + variants[question.bank].title : context),
    el("span", "", "Câu " + (cursor + 1) + "/" + attempt.ids.length),
  );
  const meter = el("progress", "progress");
  meter.max = attempt.ids.length;
  meter.value = attempt.answers.length;
  meter.setAttribute("aria-label", "Số câu đã trả lời");

  const card = el("div", "question-box");
  const heading = el("div", "question-head");
  heading.append(el("h1", "", question.prompt), starButton(question.bank ? question.id : starKey(variant, question.id)));
  const layout = el("div", "question-layout");
  const options = el("div", "options");
  options.setAttribute("role", "group");
  options.setAttribute("aria-label", "Bốn lựa chọn");
  const feedback = el("div", "feedback");
  feedback.setAttribute("role", "region");
  feedback.setAttribute("aria-label", "Kết quả và giải thích");
  feedback.tabIndex = 0;
  feedback.hidden = true;
  const actions = el("nav", "quiz-actions");
  actions.setAttribute("aria-label", "Chuyển câu hỏi");
  actions.hidden = cursor === 0 && !answered;
  const last = cursor === attempt.ids.length - 1;

  const previous = button("Câu trước", () => {
    const current = state.attempts[mode];
    if (current?.cursor !== cursor || cursor === 0) return;
    current.cursor -= 1;
    persist();
    render();
  }, "cta secondary previous-question");
  previous.hidden = cursor === 0;

  const next = button(last ? "Xem kết quả" : "Câu tiếp theo", () => {
    const current = state.attempts[mode];
    if (current?.cursor !== cursor || !Number.isInteger(current.answers[cursor])) return;
    if (last) {
      const summary = finishAttempt(current, questions);
      summary.gradingRevision = gradingRevision;
      state.lastResult = summary;
      if (attempt.mode === "all" && !question.bank) state.fullResult = summary;
      delete state.attempts[mode];
      persist();
      go(finishRoute);
    } else {
      current.cursor += 1;
      persist();
      render();
    }
  });
  next.hidden = !answered;
  actions.append(previous, next);

  const controls = question.options.map((text, index) => {
    const control = button("", () => {
      const current = state.attempts[mode];
      if (current?.cursor !== cursor) return;
      const updated = answerAttempt(current, index);
      if (updated === current) return;
      state.attempts[mode] = updated;
      persist();
      meter.value = updated.answers.length;
      paintAnswer(question, index, controls, feedback);
      next.hidden = false;
      actions.hidden = false;
      focusHeading(feedback.querySelector("h2"));
      if (!desktopQuiz.matches) feedback.scrollIntoView({ block: "start", behavior: "instant" });
    }, "option");
    control.append(el("span", "option-letter", label(question, index)), el("span", "", text));
    options.append(control);
    return control;
  });
  layout.append(options, feedback);
  card.append(heading, sourceLine(question, true), layout);
  view.append(meta, meter, card, actions);
  if (answered) paintAnswer(question, selected, controls, feedback);
  return view;
}

function resultBox(context, title, summary) {
  const view = el("section", "result");
  const box = el("div", "result-box");
  box.append(
    el("p", "result-context", context),
    el("h1", "", title),
  );
  const metrics = el("div", "result-grid");
  const correct = el("div", "result-metric");
  correct.append(el("span", "", summary.correct + "/" + summary.total), "Câu đúng");
  const wrong = el("div", "result-metric");
  wrong.append(el("span", "", String(summary.wrongIds.length)), "Câu sai");
  metrics.append(correct, wrong);
  box.append(metrics);
  if (summary.unscored) box.append(el("p", "result-note", summary.unscored + " câu có ghi chú đối chiếu không tính điểm."));
  if (summary.total > 0 && !summary.wrongIds.length) {
    box.append(el("p", "result-note", "Bạn trả lời đúng tất cả các câu có tính điểm trong lượt này."));
  }
  view.append(box);
  return { view, box };
}

function results(variant, stageNumber, questions, stages, state) {
  const summary = latestResult(state);
  const context = variants[variant].title + " · Chặng " + stageNumber + (summary.mode === "retry" ? " · Làm lại câu sai" : "");
  const { view, box } = resultBox(context, "Kết quả chặng " + stageNumber, summary);
  if (summary.gradingRevision !== gradingRevision) {
    box.append(el("p", "result-note", "Kết quả này dùng đáp án lúc bạn làm. Làm lại cả chặng để chấm theo đáp án hiện tại."));
  }

  const actions = el("div", "result-actions");
  const retryIds = latestWrongIds(state, questions);
  if (retryIds.length) {
    actions.append(button("Làm lại " + retryIds.length + " câu sai", () => {
      startAttempt(variant, stageNumber, questions, state, retryIds);
    }));
  }
  actions.append(anchor("Chế độ luyện", route(variant, stageNumber), "cta secondary"));
  if (stageNumber < stages.length) {
    actions.append(anchor("Chặng tiếp theo →", route(variant, stageNumber + 1), "cta secondary"));
  }
  actions.append(anchor("Danh sách chặng", route(variant), "cta secondary"));
  box.append(actions);
  return view;
}

function starredQuestions(banks) {
  const wanted = new Set([...(starredPractice.attempts.all?.ids || []), ...starredIds]);
  return Object.entries(banks).flatMap(([bank, stages]) => stages.flat().flatMap((question) => {
    const id = starKey(bank, question.id);
    return wanted.has(id) ? [{ ...question, id, bank }] : [];
  }));
}

function starredMenu(variant, questions) {
  const selected = questions.filter(({ id }) => starredIds.has(id));
  const view = el("section", "review starred-page");
  const intro = el("div", "result-box");
  const title = el("h1", "", "Câu đã đánh dấu");
  const count = el("p", "stage-meta");
  count.setAttribute("role", "status");
  const empty = el("p", "result-note", "Bấm ☆ ở cạnh câu hỏi khi làm đề để lưu câu đó vào đây.");
  const storageNote = el("p", "stage-meta", "Trình duyệt chưa lưu được dấu sao. Dấu sao hiện tại chỉ có trong trang đang mở.");
  const actions = el("div", "result-actions");
  const draft = starredPractice.attempts.all;
  const canResume = isValidAttempt(draft, questions);
  if (canResume) {
    actions.append(anchor("Tiếp tục lượt đang làm · " + draft.answers.length + "/" + draft.ids.length,
      starredRoute(variant, "lam"), "cta"));
  }
  const start = button(canResume ? "Bắt đầu lượt mới" : "Luyện câu đã đánh dấu", () => {
    const current = selected.filter(({ id }) => starredIds.has(id));
    if (!current.length) return;
    if (canResume && draft.answers.length > 0
      && !window.confirm("Bỏ tiến độ lượt luyện câu đánh dấu đang dở để bắt đầu lượt mới?")) return;
    starredPractice.attempts.all = newAttempt(current);
    saveStarredPractice();
    go(starredRoute(variant, "lam"));
  }, canResume ? "cta secondary" : "cta");
  actions.append(start);
  intro.append(title, count, empty, storageNote, actions);
  view.append(intro);

  function updateCount() {
    const remaining = selected.filter(({ id }) => starredIds.has(id)).length;
    count.textContent = remaining + " câu đã lưu";
    empty.hidden = remaining > 0;
    start.hidden = remaining === 0;
    actions.hidden = remaining === 0 && !canResume;
    storageNote.hidden = starsStored;
  }

  const list = el("ul", "review-list starred-list");
  for (const question of selected) {
    const row = el("li", "review-card starred-row");
    const copy = el("div", "starred-copy");
    copy.append(el("p", "starred-bank", variants[question.bank].title), el("h2", "", question.prompt), sourceLine(question, true));
    const toggle = starButton(question.id, () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      updateCount();
      if (next) next.querySelector("button").focus({ preventScroll: true });
      else focusHeading(title);
    });
    toggle.setAttribute("aria-label", "Đánh dấu sao cho câu “" + question.prompt + "”");
    row.append(copy, toggle);
    list.append(row);
  }
  view.append(list);
  updateCount();
  return view;
}

function showStarred(variant, view, banks) {
  const questions = starredQuestions(banks);
  const name = "Câu đã đánh dấu";
  if (view === "lam" && isValidAttempt(starredPractice.attempts.all, questions)) {
    returnLink.href = starredRoute(variant);
    returnLink.textContent = name;
    show(quiz({
      variant, questions, state: starredPractice, mode: "all", context: name,
      finishRoute: starredRoute(variant, "ket-qua"), persist: saveStarredPractice,
    }), name);
  } else if (view === "ket-qua" && starredPractice.lastResult) {
    returnLink.href = starredRoute(variant);
    returnLink.textContent = name;
    const { view: result, box } = resultBox(name, "Kết quả lượt luyện", starredPractice.lastResult);
    const actions = el("div", "result-actions");
    actions.append(anchor("Về câu đã đánh dấu", starredRoute(variant), "cta"));
    box.append(actions);
    show(result, "Kết quả lượt luyện");
  } else {
    show(starredMenu(variant, questions), name);
  }
}

async function render() {
  const id = ++renderId;
  const query = new URLSearchParams(location.search);
  const linkedVariant = query.get("bo");
  const linkedRoute = query.get("muc") === reviewSection && linkedVariant === "de-goc"
    ? reviewRoute()
    : route(linkedVariant);
  const { variant, stageNumber, view, review, starred } = readRoute(location.hash || linkedRoute, Object.keys(variants));
  brand.href = route(variant);
  returnLink.href = route(variant);
  returnLink.textContent = "Danh sách chặng";
  returnLink.hidden = stageNumber == null && !review && !starred;
  main.setAttribute("aria-busy", "true");
  let stages;
  let starredBanks;

  try {
    if (starred) {
      const entries = await Promise.all(Object.keys(variants).map(async (key) => [key, await getBank(key)]));
      starredBanks = Object.fromEntries(entries);
    } else {
      stages = await getBank(variant);
    }
  } catch {
    if (id !== renderId) return;
    const error = el("section", "error");
    error.append(el("h1", "", "Chưa mở được bộ câu hỏi"), el("p", "", "Kiểm tra kết nối rồi thử mở lại."), button("Thử lại", render));
    show(error, variants[variant].title);
    return;
  }
  if (id !== renderId) return;

  if (starred) {
    showStarred(variant, view, starredBanks);
    return;
  }

  if (review) {
    show(reviewView(stages, variant), "Câu không tính điểm");
    return;
  }

  const questions = stages[stageNumber - 1];
  if (!questions) {
    returnLink.hidden = true;
    show(dashboard(variant, stages), variants[variant].title, id !== 1);
    return;
  }
  const state = stageState(variant, stageNumber);
  if (view === "ket-qua" && latestResult(state)) {
    show(results(variant, stageNumber, questions, stages, state), "Kết quả chặng " + stageNumber);
    return;
  }
  const mode = view === "lam-lai" ? "retry" : "all";
  if (["lam", "lam-lai"].includes(view) && isValidAttempt(state.attempts[mode], questions)) {
    returnLink.textContent = "Chế độ luyện";
    returnLink.href = route(variant, stageNumber);
    const context = variants[variant].title + " · Chặng " + stageNumber + (mode === "retry" ? " · Làm lại câu sai" : "");
    show(quiz({
      variant, questions, state, mode, context,
      finishRoute: route(variant, stageNumber, "ket-qua"), persist: save,
    }), "Chặng " + stageNumber);
    return;
  }
  show(stageMenu(variant, stageNumber, questions, state), "Chặng " + stageNumber);
}

window.addEventListener("hashchange", render);
window.addEventListener("storage", (event) => {
  if (event.key !== starredKey && event.key !== null) return;
  starredIds = loadStars();
  if (main.querySelector(".starred-page")) {
    render();
    return;
  }
  const count = main.querySelector(".star-count");
  if (count) count.textContent = String(starredIds.size);
  for (const star of main.querySelectorAll("[data-star]")) paintStar(star);
});
render();
