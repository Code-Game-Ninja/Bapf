import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const ROOT = process.argv[2] || '.';

// Confirmed mojibake patterns (UTF-8 bytes misread as Windows-1252):
// Each entry: [bad sequence as JS string using actual codepoints, correct char]
const REPLACEMENTS = [
  // â€" → — (em-dash): \u00E2 \u20AC \u201C or \u201D
  ['\u00E2\u20AC\u201C', '\u2014'],
  ['\u00E2\u20AC\u201D', '\u2014'],
  // â€¦ → … (ellipsis): \u00E2 \u20AC \u00A6
  ['\u00E2\u20AC\u00A6', '\u2026'],
  // â‚¹ → ₹ (rupee sign): \u00E2 \u201A \u00B9
  ['\u00E2\u201A\u00B9', '\u20B9'],
  // âˆž → ∞ (infinity): \u00E2 \u02C6 \u017E
  ['\u00E2\u02C6\u017E', '\u221E'],
  // Â· → · (middle dot): \u00C2 \u00B7 → \u00B7
  ['\u00C2\u00B7', '\u00B7'],
];

function walk(dir) {
  const entries = readdirSync(dir);
  const files = [];
  for (const e of entries) {
    if (e === 'node_modules' || e === '.next' || e === '.git' || e === 'scripts') continue;
    const full = join(dir, e);
    const st = statSync(full);
    if (st.isDirectory()) files.push(...walk(full));
    else if (/\.(tsx?|jsx?)$/.test(e)) files.push(full);
  }
  return files;
}

let totalFixed = 0;
let totalReplacements = 0;
for (const file of walk(ROOT)) {
  let text = readFileSync(file, 'utf8');
  let changed = false;
  
  for (const [bad, good] of REPLACEMENTS) {
    if (text.includes(bad)) {
      const count = text.split(bad).length - 1;
      text = text.replaceAll(bad, good);
      changed = true;
      totalReplacements += count;
      console.log(`  ${bad.length}ch pattern → ${good} (${count}x) in ${file.split(/[/\\]/).pop()}`);
    }
  }
  
  if (changed) {
    writeFileSync(file, text, 'utf8');
    console.log(`Fixed: ${file.replace(ROOT, '')}`);
    totalFixed++;
  }
}

console.log(`\nTotal files fixed: ${totalFixed}, Total replacements: ${totalReplacements}`);
