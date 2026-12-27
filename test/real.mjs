// How well does the page's own code do on real photos? node test/real.mjs <folder with metadata.jsonl and images/>
// Used with huggingface.co/datasets/Edobranchi/pokemon-card-phone-photos (CC BY-NC, so the photos stay out of this repo).
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { identify, plain, sure } from '../public/core.js';
const dir = process.argv[2], cards = JSON.parse(readFileSync('public/cards.json')), index = new Int8Array(readFileSync('public/index.bin'));
const rows = readFileSync(`${dir}/metadata.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => existsSync(`${dir}/${r.file_name}`));
const t = { photos: 0, none: 0, rightName: 0, rightNumber: 0, wrong: 0, unsure: 0, sureAndWrong: 0 }; let ms = 0;
const name = (s) => plain(s.replace('♂', ' M').replace('♀', ' F').replace(' δ', '')).replace(/ [-(].*/, '').replace(/[^\p{L}\p{N}]/gu, ''), num = (s) => String(s).split('/')[0].replace(/^0+/, '');
for (const r of rows) {
  const px = await sharp(`${dir}/${r.file_name}`).rotate().resize(720, 960, { fit: 'cover' }).ensureAlpha().raw().toBuffer();
  const t0 = performance.now(), hit = identify(index, cards, px, 720, 960); ms += performance.now() - t0; t.photos++;
  if (!hit) { t.none++; if (process.argv[3]) console.log('NONE', r.file_name, r.name_en); continue; }
  const c = cards[hit.top[0].card], ok = sure(cards, hit.top), right = name(c.name) === name(r.name_en);
  if (right) { t.rightName++; if (num(c.number) === num(r.local_id)) t.rightNumber++; } else t.wrong++;
  if (!ok) t.unsure++; else if (!right) t.sureAndWrong++;
  if (process.argv[3] && !right) console.log('WRONG', r.file_name, r.name_en, '->', c.name, c.set, hit.top[0].score.toFixed(2));
}
console.log(t, `${(ms / t.photos).toFixed(0)} ms each`);
