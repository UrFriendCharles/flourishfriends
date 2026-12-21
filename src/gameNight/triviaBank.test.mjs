import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TRIVIA_BANK} from './triviaBank.ts';
test('500 original trivia questions have unique IDs/prompts and four distinct nonempty choices',()=>{
 assert.equal(TRIVIA_BANK.length,500);assert.equal(new Set(TRIVIA_BANK.map(q=>q.id)).size,500);assert.equal(new Set(TRIVIA_BANK.map(q=>q.prompt.toLowerCase().trim())).size,500);
 for(const q of TRIVIA_BANK){assert.equal(q.choices.length,4,q.id);assert.equal(new Set(q.choices.map(c=>c.toLowerCase().trim())).size,4,q.id);assert.ok(q.choices.every(c=>typeof c==='string'&&c.trim()&&c.length<100),q.id);assert.ok(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4,q.id);assert.ok(q.prompt.endsWith('?'),q.id);assert.ok(q.category.trim(),q.id)}
});
test('bank includes nine categories and at most 100 exact arithmetic questions',()=>{
 assert.equal(new Set(TRIVIA_BANK.map(q=>q.category)).size,9);const arithmetic=TRIVIA_BANK.filter(q=>q.category==='Arithmetic');assert.equal(arithmetic.length,100);
 for(const q of arithmetic){let a,b,expected;const numbers=q.prompt.match(/\d+/g).map(Number);[a,b]=numbers;if(q.prompt.includes(' + '))expected=a+b;else if(q.prompt.includes('divided by'))expected=a/b;else if(q.prompt.includes('multiplied by'))expected=a*b;else if(q.prompt.includes('minus'))expected=a-b;assert.equal(Number(q.choices[q.correct]),expected,q.prompt)}
});
test('factual anchor fixtures and distribution protect common content errors',()=>{
 const answer=prompt=>{const q=TRIVIA_BANK.find(q=>q.prompt===prompt);assert.ok(q,prompt);return q.choices[q.correct]};
 assert.equal(answer('What is the capital of Australia?'),'Canberra');assert.equal(answer('What is the capital of Brazil?'),'Brasilia');assert.equal(answer('Which chemical element has the symbol Na?'),'Sodium');assert.equal(answer('Which chemical element has the symbol W?'),'Tungsten');assert.equal(answer('Which planet is farthest from the Sun among the eight recognised planets?'),'Neptune');assert.equal(answer('Who wrote Charlotte\'s Web?'),'E. B. White');assert.equal(answer('Which mammal has a duck-like bill and lays eggs?'),'Platypus');assert.equal(answer('What is the name of the largest moon in the Solar System, orbiting Jupiter?'),'Ganymede');assert.equal(answer('What is the closest star to Earth other than the Sun?'),'Proxima Centauri');
 for(let i=0;i<4;i++)assert.ok(TRIVIA_BANK.filter(q=>q.correct===i).length>=100,'Correct answer positions should be balanced');
});
