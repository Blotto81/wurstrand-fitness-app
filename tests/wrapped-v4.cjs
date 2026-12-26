'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync('modules/year-review/year-review.js','utf8'),css=fs.readFileSync('modules/year-review/year-review.css','utf8');
const colors=['portrait','intro','overview','chart','contribution','strengths','milestones','dartHighlight','award','finale'];
assert.match(js,/dialog.dataset.skin=facts.personalStoryVersion>=3\?'4':'legacy'/);
assert.match(js,/dialog\.dataset\.skin==='4'\?festivalArt\(\):''/);
assert.match(js,/wr-festival-art" aria-hidden="true"/);
assert.match(js,/library\.dataset\.skin='4'/);
assert.match(js,/announcement\.dataset\.skin='4'/);
assert.match(js,/PUNKTE<br>MIT 3 DARTS/);
assert.match(js,/wr-dart-explanation/);
assert.doesNotMatch(js,/s\.dart\.values\.map/);
for(const kind of colors){assert.ok(css.includes('[data-skin="4"][data-kind="'+kind+'"]'),kind);}
assert.match(css,/\.wr-festival-art\{[^}]*pointer-events:none/);
assert.match(css,/prefers-reduced-motion:reduce\)\{\.wr-dialog\[data-skin="4"\]/);
assert.match(css,/data-skin="4"\]\[data-palette="0"\]/);
assert.match(css,/data-skin="4"\]\[data-palette="2"\]/);
function l(hex){const rgb=hex.match(/.{2}/g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]}
const contrast=(a,b)=>(Math.max(l(a),l(b))+.05)/(Math.min(l(a),l(b))+.05);
const palettes=[
{ink:'26183d',paper:'fffaf0',yellow:'fff06a',pink:'ffb5d7',green:'9df2cd',lilac:'dacaff',orange:'ffb17a',blue:'c3e6ff',violet:'5125ab',teal:'006158'},
{ink:'202a39',paper:'fff8df',yellow:'e9ff6c',pink:'ffbfc0',green:'aff4d6',lilac:'c8d3ff',orange:'ffad77',blue:'bde8ff',violet:'264194',teal:'105d52'},
{ink:'342044',paper:'fff8ed',yellow:'ffed93',pink:'ffbad0',green:'b9f1dd',lilac:'e2c4fa',orange:'ffd2a5',blue:'b0e8ed',violet:'5c278c',teal:'155b57'}
];
for(const p of palettes){for(const k of ['paper','yellow','pink','green','lilac','orange','blue'])assert.ok(contrast(p.ink,p[k])>=4.5,k);for(const k of ['paper','yellow','lilac'])assert.ok(contrast(p.violet,p[k])>=4.5,k);assert.ok(contrast(p.teal,p.green)>=4.5);}
console.log('PASS V4: isolated presentation skin, scene-specific colors, annual palette variants, accessible base contrast, decorative-only layer and reduced motion');
