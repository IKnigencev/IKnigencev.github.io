const LINK = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;
const SAFE_HREF = /^(https?:\/\/|\/|#|mailto:)/i;

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CODE = /`([^`]+)`/g;

const emphasis = (html: string) => html.replace(/\*([^*]+)\*/g, "<em>$1</em>");

const formatText = (text: string) =>
  text
    .split(CODE)
    .map((part, i) => (i % 2 === 1 ? `<code>${escapeHtml(part)}</code>` : emphasis(escapeHtml(part))))
    .join("");

export function renderInline(markdown: string): string {
  let html = "";
  let last = 0;
  for (const match of markdown.matchAll(LINK)) {
    const [whole, text, href] = match;
    html += formatText(markdown.slice(last, match.index));
    const label = formatText(text);
    html += SAFE_HREF.test(href) ? `<a href="${escapeHtml(href)}">${label}</a>` : label;
    last = match.index + whole.length;
  }
  return html + formatText(markdown.slice(last));
}
