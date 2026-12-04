import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimateHours, trackedSeconds } from '../src/lib/task-estimates.ts';
test('Type baselines follow agreed Assignment > Discussion > Video hours',()=>{
 assert.equal(estimateHours('ASSIGNMENT',[]),2);assert.equal(estimateHours('DISCUSSION',[]),1);assert.equal(estimateHours('VIDEO',[]),0.5);
});
test('History adjusts each type with two baseline samples and a ten-task window',()=>{
 assert.equal(estimateHours('ASSIGNMENT',[14400]),2.67);
 assert.equal(estimateHours('ASSIGNMENT',[3600]),1.67);
 assert.equal(estimateHours('DISCUSSION',[3600]),1);
 assert.equal(estimateHours('VIDEO',[1800]),0.5);
 assert.equal(estimateHours('ASSIGNMENT',[0,30,NaN,Infinity,720001]),2);
 assert.equal(estimateHours('ASSIGNMENT',Array(11).fill(3600)),estimateHours('ASSIGNMENT',Array(10).fill(3600)));
});
test('Timer adds only the active interval and never negative clock differences',()=>{
 const start=new Date('2026-11-01T12:00:00Z');
 assert.equal(trackedSeconds(60,start,start.getTime()+65000),125);
 assert.equal(trackedSeconds(60,null,start.getTime()+65000),60);
 assert.equal(trackedSeconds(60,start,start.getTime()-1000),60);
});
