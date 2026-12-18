import { checkReadiness } from "./checker.js";
import { JOURNEY, LINKS, TIMELINE } from "./content.js";

const LANGUAGES = ["English", "Hindi", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Odia", "Urdu"];
const STARTERS = [
  "I'm turning 18 next month. How do I register?",
  "My name is missing from the voter list. What now?",
  "Can I vote without my voter ID card?",
  "What is VVPAT and how do I know my vote counted?",
];
const DONE_KEY = "votewise.done";
const LANG_KEY = "votewise.lang";

/** Small DOM helper: creates an element with text content (never HTML) and children. */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

function readDone() {
  try {
    const value = JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]");
    return new Set(Array.isArray(value) ? value : []);
  } catch {
    return new Set();
  }
}

/* ---------- Voter journey ---------- */
const done = readDone();
let active = 0;
const tabs = document.getElementById("journey-tabs");
const panel = document.getElementById("journey-panel");

function renderJourneyProgress() {
  document.getElementById("journey-progress").textContent = `${done.size} of ${JOURNEY.length} steps done`;
  document.getElementById("journey-bar").style.width = `${(done.size / JOURNEY.length) * 100}%`;
  tabs.querySelectorAll("[role=tab]").forEach((tab, i) => tab.classList.toggle("is-done", done.has(JOURNEY[i].id)));
}

function selectStep(index, focus = false) {
  active = index;
  tabs.querySelectorAll("[role=tab]").forEach((tab, i) => {
    const selected = i === index;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  });
  const step = JOURNEY[index];
  panel.setAttribute("aria-labelledby", `tab-${step.id}`);
  const doneBox = el("input", { type: "checkbox", id: "step-done" });
  doneBox.checked = done.has(step.id);
  doneBox.addEventListener("change", () => {
    doneBox.checked ? done.add(step.id) : done.delete(step.id);
    localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
    renderJourneyProgress();
  });
  const askBtn = el("button", { type: "button", class: "btn", text: "Ask VoteWise about this" });
  askBtn.addEventListener("click", () => askFromElsewhere(step.ask));
  const nav = el("div", { class: "panel-actions" }, askBtn);
  if (index < JOURNEY.length - 1) {
    const next = el("button", { type: "button", class: "btn btn-primary", text: "Next step" });
    next.addEventListener("click", () => selectStep(index + 1, true));
    nav.append(next);
  }
  panel.replaceChildren(
    el("p", { class: "eyebrow", text: `Step ${index + 1} · ${step.when}` }),
    el("h3", { text: step.title }),
    el("ul", { class: "points" }, ...step.points.map((p) => el("li", { text: p }))),
    el("label", { class: "choice done-toggle" }, doneBox, " I've done this step"),
    nav,
  );
}

JOURNEY.forEach((step, i) => {
  const tab = el(
    "button",
    { type: "button", role: "tab", id: `tab-${step.id}`, "aria-controls": "journey-panel", class: "step" },
    el("span", { class: "step-num", "aria-hidden": "true", text: String(i + 1) }),
    el("span", { class: "step-title", text: step.title }),
  );
  tab.addEventListener("click", () => selectStep(i));
  tab.addEventListener("keydown", (event) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (event.key in keys) {
      event.preventDefault();
      selectStep((active + keys[event.key] + JOURNEY.length) % JOURNEY.length, true);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      selectStep(event.key === "Home" ? 0 : JOURNEY.length - 1, true);
    }
  });
  tabs.append(tab);
});
selectStep(0);
renderJourneyProgress();

/* ---------- Readiness checker ---------- */
const checkerForm = document.getElementById("checker-form");
const checkerError = document.getElementById("checker-error");
const checkerResult = document.getElementById("checker-result");

checkerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(checkerForm);
  const dobInput = document.getElementById("dob");
  try {
    const result = checkReadiness({
      dob: String(data.get("dob") ?? ""),
      citizen: data.get("citizen") === "yes",
      situation: String(data.get("situation")),
    });
    checkerError.textContent = "";
    dobInput.removeAttribute("aria-invalid");
    const children = [
      el("p", { class: `badge badge-${result.status}`, text: result.status === "ready" || result.status === "apply" ? "Eligible" : result.status === "advance" ? "Apply in advance" : "Not yet" }),
      el("h3", { text: result.headline }),
    ];
    if (result.form) children.push(el("p", { class: "muted", text: `Form needed: ${result.form}` }));
    children.push(el("ul", { class: "points" }, ...result.actions.map((a) => el("li", { text: a }))));
    const follow = el("button", { type: "button", class: "btn", text: "Ask a follow-up" });
    follow.addEventListener("click", () =>
      askFromElsewhere(result.form ? `Walk me through filling ${result.form} step by step.` : "What should I check before polling day?"),
    );
    children.push(follow);
    checkerResult.replaceChildren(...children);
  } catch (err) {
    checkerError.textContent = err instanceof RangeError ? err.message : "Something went wrong. Please check your answers.";
    dobInput.setAttribute("aria-invalid", "true");
    dobInput.focus();
  }
});

/* ---------- Timeline ---------- */
const timelineList = document.getElementById("timeline-list");
TIMELINE.forEach((item, i) => {
  const explain = el("button", { type: "button", class: "btn btn-small", text: "Explain", "aria-label": `Explain: ${item.title}` });
  explain.addEventListener("click", () => askFromElsewhere(`Explain the "${item.title}" stage of an Indian election simply for a first-time voter.`));
  timelineList.append(
    el(
      "li",
      { class: "tl-item" },
      el("span", { class: "tl-dot", "aria-hidden": "true", text: String(i + 1) }),
      el("div", { class: "tl-body" }, el("h3", { text: item.title }), el("p", { text: item.detail }), explain),
    ),
  );
});

/* ---------- Ask VoteWise (Gemini) ---------- */
const askForm = document.getElementById("ask-form");
const question = document.getElementById("question");
const askBtn = document.getElementById("ask-btn");
const log = document.getElementById("chat-log");
const languageSelect = document.getElementById("language");
const suggestions = document.getElementById("suggestions");
const charCount = document.getElementById("char-count");
const history = [];
let busy = false;

for (const lang of LANGUAGES) languageSelect.append(el("option", { value: lang, text: lang }));
languageSelect.value = LANGUAGES.includes(localStorage.getItem(LANG_KEY)) ? localStorage.getItem(LANG_KEY) : "English";
languageSelect.addEventListener("change", () => localStorage.setItem(LANG_KEY, languageSelect.value));

function renderSuggestions(list) {
  suggestions.replaceChildren(
    ...list.map((text) => {
      const chip = el("button", { type: "button", class: "chip", text });
      chip.addEventListener("click", () => send(text));
      return chip;
    }),
  );
}
renderSuggestions(STARTERS);

function addMessage(node, role) {
  const msg = el("div", { class: `msg msg-${role}` }, node);
  log.append(msg);
  log.scrollTop = log.scrollHeight;
  return msg;
}

function renderAnswer(answer) {
  const box = el("div", { class: "answer" }, el("p", { text: answer.summary }));
  if (answer.steps.length) box.append(el("ol", { class: "points" }, ...answer.steps.map((s) => el("li", { text: s }))));
  if (answer.tip) box.append(el("p", { class: "tip" }, el("strong", { text: "Tip: " }), answer.tip));
  const links = answer.links.filter((key) => LINKS[key]);
  if (links.length) {
    box.append(
      el(
        "ul",
        { class: "links", "aria-label": "Official sources" },
        ...links.map((key) =>
          el("li", {}, el("a", { href: LINKS[key].href, target: "_blank", rel: "noopener", text: `${LINKS[key].label} ↗` })),
        ),
      ),
    );
  }
  return box;
}

async function send(text) {
  const q = text.trim();
  if (!q || busy) return;
  busy = true;
  askBtn.disabled = true;
  askBtn.textContent = "Thinking…";
  log.setAttribute("aria-busy", "true");
  addMessage(el("p", { text: q }), "user");
  question.value = "";
  charCount.textContent = "0";
  const pending = addMessage(el("p", { class: "typing", text: "VoteWise is preparing your answer…" }), "bot");
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q, language: languageSelect.value, history: history.slice(-6) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "VoteWise could not answer right now.");
    pending.replaceChildren(renderAnswer(data));
    history.push({ role: "user", text: q }, { role: "model", text: [data.summary, ...data.steps].join("\n") });
    renderSuggestions(data.followUps.length ? data.followUps : STARTERS);
  } catch (err) {
    pending.classList.add("msg-error");
    pending.replaceChildren(el("p", { text: err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Network error. Please try again." }));
  } finally {
    busy = false;
    askBtn.disabled = false;
    askBtn.textContent = "Ask";
    log.removeAttribute("aria-busy");
  }
}

function askFromElsewhere(text) {
  document.getElementById("ask").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  question.focus({ preventScroll: true });
  send(text);
}

askForm.addEventListener("submit", (event) => {
  event.preventDefault();
  send(question.value);
});
question.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    send(question.value);
  }
});
question.addEventListener("input", () => {
  charCount.textContent = String(question.value.length);
  question.style.height = "auto";
  question.style.height = `${Math.min(question.scrollHeight, 160)}px`;
});
