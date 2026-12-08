import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMoney,formatMoneyInput} from '../admin/money.js';

test('Brazilian prices accept typed reais and pasted Brazilian or US grouping',()=>{
 for(const [input,value] of [['1599',1599],['1.599,90',1599.9],['1599,90',1599.9],['1,599',1599],['1,599.90',1599.9],['R$ 1.599,00',1599],['0,10',0.1],['1599.9',1599.9]])assert.equal(parseMoney(input),value,input);
 assert.equal(formatMoneyInput(1599),'1.599,00');assert.equal(formatMoneyInput(1599.9),'1.599,90');assert.equal(parseMoney(''),null);
});
test('invalid, negative, overprecision and out-of-range prices are rejected',()=>{
 for(const input of ['1,2,3','abc','-20','1.23.4','0,001','10000000000',true,NaN,Infinity])assert.throws(()=>parseMoney(input),String(input));
});
