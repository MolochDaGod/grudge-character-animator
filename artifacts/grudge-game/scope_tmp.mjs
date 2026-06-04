import fs from 'fs';
import postcss from 'postcss';
const MOCK = '/home/runner/workspace/attached_assets/Pasted--DOCTYPE-html-html-lang-en-head-meta-charset-UTF-8-meta_1780554220038.txt';
const lines = fs.readFileSync(MOCK, 'utf8').split('\n');
const css = lines.slice(11, 833).join('\n');
const root = postcss.parse(css);
root.walkRules(rule => {
  if (rule.parent && rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
  rule.selectors = rule.selectors.map(sel => {
    const s = sel.trim();
    if (s === ':root') return '.foundry-root';
    if (s === 'html' || s === 'body') return '.foundry-root';
    if (s === '*') return '.foundry-root *';
    if (s.startsWith(':root')) return s.replace(':root', '.foundry-root');
    if (/^(html|body)\b/.test(s)) return '.foundry-root' + s.replace(/^(html|body)/, '');
    return '.foundry-root ' + s;
  });
});
const out = 'src/styles/foundry.css';
fs.writeFileSync(out, '/* Ported from Crafting & Professions mockup. All rules scoped under .foundry-root. */\n' + root.toString() + '\n');
console.log('Wrote', out, fs.statSync(out).size, 'bytes');
