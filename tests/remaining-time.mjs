import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as estimates from '../src/lib/task-estimates.ts';

test('Remaining work follows estimate and incomplete percentage',()=>{
 assert.equal(typeof estimates.remainingHours,'function');
 assert.equal(estimates.remainingHours(4,0),4);
 assert.equal(estimates.remainingHours(4,25),3);
 assert.equal(estimates.remainingHours(4,50),2);
 assert.equal(estimates.remainingHours(4,75),1);
 assert.equal(estimates.remainingHours(4,100),0);
});
test('Missing estimates stay unknown unless completed',()=>{
 assert.equal(typeof estimates.remainingHours,'function');
 assert.equal(estimates.remainingHours(null,25),null);
 assert.equal(estimates.remainingHours(null,100),0);
 for(const value of [0,-1,NaN,Infinity])assert.equal(estimates.remainingHours(value,25),null);
});
test('Fractional and near-finished work stays positive, with safe boundary percentages',()=>{
 assert.equal(typeof estimates.remainingHours,'function');
 assert.equal(estimates.remainingHours(0.5,50),0.25);
 assert.ok(Math.abs(estimates.remainingHours(2.67,75)-0.6675)<1e-10);
 assert.ok(estimates.remainingHours(0.01,99)>0);
 assert.equal(estimates.remainingHours(4,125),0);
 assert.equal(estimates.remainingHours(4,-25),4);
});
