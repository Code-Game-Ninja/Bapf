import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';

const buf = new Uint8Array(fs.readFileSync('docs/vertopal.com_updated_backend (1).pdf'));
const doc = await pdfjsLib.getDocument({ data: buf }).promise;
console.log('Total pages:', doc.numPages);

let allText = '';
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const content = await page.getTextContent();
  const text = content.items.map(item => item.str).join(' ');
  allText += text + '\n\n---PAGE ' + i + '---\n\n';
}
console.log(allText);
