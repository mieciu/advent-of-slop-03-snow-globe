// <advent-badge day="1" name="Living fishtank">: the label in the top right corner, "Advent of AI Slop [Day 1]
// Living fishtank". Its first part links to the calendar, the rest to the door of the day this was made for.
// It draws itself in a shadow root, so its styles and the page's never touch.
const site = 'https://advent-of-slop.quesma.com';

const css = `
  nav {display:flex;align-items:center;gap:.45em;font:500 .78rem/1.35 system-ui,sans-serif;color:#c6cfc9;border-left:1px solid #72808470;padding-left:clamp(12px,2vw,32px)}
  a {color:inherit;text-decoration:none} a:hover{text-decoration:underline}
  a:last-child {color:#ebcfa4}
  @media(max-width:1050px){nav{flex-direction:column;align-items:flex-start;gap:0;font-size:.72rem}}
  @media(max-width:700px){nav{font-size:.64rem;padding-left:10px}}
`;

const link = (href: string, text: string): HTMLAnchorElement => {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.textContent = text;
  return anchor;
};

class AdventBadge extends HTMLElement {
  connectedCallback(): void {
    const day = Number(this.getAttribute('day'));
    if (!Number.isInteger(day) || day < 1 || day > 24) {
      throw new Error(`<advent-badge> needs day="1" to day="24", got ${this.getAttribute('day')}`);
    }
    const name = this.getAttribute('name');
    if (name === null || name.trim() === '') {
      throw new Error('<advent-badge> needs name="...", the title of its day, such as name="Living fishtank"');
    }
    const style = document.createElement('style');
    style.textContent = css;
    const label = document.createElement('nav');
    label.append(link(`${site}/`, 'Advent of AI Slop'), link(`${site}/day/${day}/`, `[Day ${day}] ${name}`));
    this.attachShadow({ mode: 'open' }).append(style, label);
  }
}

customElements.define('advent-badge', AdventBadge);
