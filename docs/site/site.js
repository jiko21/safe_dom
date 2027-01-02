const choices = document.querySelectorAll(".choices button");
const examples = document.querySelectorAll(".pair [aria-live] pre");
choices.forEach((button, index) => {
  button.addEventListener("click", () => {
    choices.forEach((choice, i) => {
      choice.setAttribute("aria-pressed", String(i === index));
      examples[i].hidden = i !== index;
    });
  });
});

// Highlight only text from the static examples, preserving whitespace for copying.
const tokens = /(?<comment>\/\/[^\n]*)|(?<string>"[^"\n]*"|'[^'\n]*')|(?<tag><\/?(?:button|input|div)\b)|(?<keyword>\b(?:import|from|type|const|export|default|function|return|if|true|pnpm)\b)|(?<fn>\b\w+(?=[(<]))/g;
for (const code of document.querySelectorAll("pre code")) {
  const source = code.textContent;
  code.replaceChildren();
  let offset = 0;
  for (const match of source.matchAll(tokens)) {
    const token = document.createElement("span");
    token.className = Object.keys(match.groups).find(key => match.groups[key]);
    token.textContent = match[0];
    code.append(source.slice(offset, match.index), token);
    offset = match.index + match[0].length;
  }
  code.append(source.slice(offset));
}

for (const block of document.querySelectorAll("article pre")) {
  const container = document.createElement("div");
  container.className = "snippet";
  const copy = document.createElement("button");
  copy.className = "copy";
  copy.textContent = "Copy";
  copy.setAttribute("aria-live", "polite");
  block.before(container);
  container.append(block, copy);
  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(block.textContent);
      copy.textContent = "Copied!";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(block);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = "Selected";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 1800);
  }
  copy.addEventListener("click", () => { void copySnippet(); });
}

const links = [...document.querySelectorAll("aside a")];
function markSection() {
  let active;
  for (const link of links) {
    const section = document.getElementById(link.getAttribute("href").slice(1));
    if (section && section.getBoundingClientRect().top <= 130) active = link;
  }
  for (const link of links) link.classList.toggle("current", link === active);
}
window.addEventListener("scroll", markSection, { passive: true });
markSection();

// Search can deep-link to a question inside a closed disclosure.
function revealQuestion() {
  const question = document.querySelector("details:has(:target)");
  if (question) question.setAttribute("open", "");
}
window.addEventListener("hashchange", revealQuestion);
revealQuestion();
