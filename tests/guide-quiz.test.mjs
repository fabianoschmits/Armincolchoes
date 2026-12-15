import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('guide is a step-by-step quiz saved briefly with expiry',async()=>{
 const app=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../site/style.css',import.meta.url),'utf8');
 // one question at a time with progress, back and slide animation
 assert.match(app,/Pergunta '\+\(quizState\.step\+1\)\+' de '/);
 assert.match(app,/data-quiz-back/);
 assert.match(app,/data-quiz-answer/);
 assert.match(css,/@keyframes quiz-in-right/);
 assert.match(css,/@keyframes quiz-in-left/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.quiz-slide/);
 // results keep collapsed controls that expand to change answers
 assert.match(app,/quiz-controls-toggle/);
 assert.match(app,/data-quiz-control/);
 assert.match(app,/data-quiz-edit/);
 assert.match(app,/Alterar respostas/);
 // answers summary: discreet aligned lines, no running paragraph
 assert.match(app,/quiz-answer-line/);
 assert.doesNotMatch(app,/join\(' · '\)/);
 assert.match(css,/\.quiz-answer-line\{display:grid;grid-template-columns:118px 1fr/);
 assert.match(css,/\.quiz-controls-summary\{display:grid/);
 // answers resume for 30 minutes, then expire; restart clears
 assert.match(app,/QUIZ_TTL=30\*60\*1000/);
 assert.match(app,/loadQuiz\(\)/);
 assert.match(app,/save\('guide-quiz',quizMemory\)/);
 assert.match(app,/clearQuiz\(\)/);
 assert.doesNotMatch(app,/save\('guide-draft'/);
 assert.match(app,/localStorage\.removeItem\('armin-guide-draft'\)/);
 // criteria come from the real catalog fields the guide already used
 for(const key of ['size','comfort','type','cat','brand','max'])assert.match(app,new RegExp("key:'"+key+"'"));
 // options show only the category: no model counts, no sizes
 assert.doesNotMatch(app,/quiz-option-count/);
 assert.doesNotMatch(app,/modelos compatíveis até aqui/);
 // controls selects use 16px so mobile does not zoom on tap
 assert.match(css,/\.quiz-answer-field select\{font-size:16px/);
});
