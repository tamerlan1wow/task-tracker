import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeStart } from '../src/lib/planning.ts';

test('Daily hours give different start dates for identical tasks',()=>{
 const due=new Date('2026-12-20T12:00:00Z');
 assert.equal(computeStart(due,8,2).toISOString(),'2026-12-16T12:00:00.000Z');
 assert.equal(computeStart(due,8,4).toISOString(),'2026-12-18T12:00:00.000Z');
 assert.equal(computeStart(due,7,3).toISOString(),'2026-12-17T12:00:00.000Z');
 assert.equal(due.toISOString(),'2026-12-20T12:00:00.000Z');
});
test('Fractional daily hours and exact division round consistently',()=>{
 const due=new Date('2026-12-20T12:00:00Z');
 assert.equal(computeStart(due,1,0.25).toISOString(),'2026-12-16T12:00:00.000Z');
 assert.equal(computeStart(due,4,4).toISOString(),'2026-12-19T12:00:00.000Z');
 assert.equal(computeStart(due,4.1,4).toISOString(),'2026-12-18T12:00:00.000Z');
 assert.equal(computeStart(due,null,2),null);
});
test('Date arithmetic keeps exact timestamps across DST boundaries',()=>{
 const due=new Date('2026-11-02T12:30:45.123Z');
 assert.equal(computeStart(due,6,2).toISOString(),'2026-10-30T12:30:45.123Z');
});
test('Invalid calculation inputs are rejected',()=>{
 const due=new Date('2026-12-20T12:00:00Z');
 for(const hours of [0,-1,NaN,Infinity])assert.throws(()=>computeStart(due,hours,2));
 for(const daily of [0,0.1,-1,25,NaN,Infinity])assert.throws(()=>computeStart(due,2,daily));
 assert.throws(()=>computeStart(new Date('invalid'),2,2));
});
