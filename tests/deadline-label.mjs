import assert from 'node:assert/strict';
import {test} from 'node:test';
import {formatDue} from '../src/lib/deadline-label.ts';
const now=Date.parse('2026-11-01T12:00:00Z');
test('Recent overdue tasks never display as due today',()=>{
 assert.match(formatDue(new Date(now-1),now,'UTC').label,/Overdue/);
 assert.match(formatDue(new Date(now-23*3600000),now,'UTC').label,/Overdue/);
});
test('Today and tomorrow use the user calendar date rather than rounded durations',()=>{
 assert.equal(formatDue(new Date(now+3600000),now,'UTC').label,'Due today');
 assert.equal(formatDue(new Date('2026-11-02T01:00:00Z'),now,'UTC').label,'Due tomorrow');
 assert.equal(formatDue(new Date('2026-11-03T01:00:00Z'),now,'UTC').label,'2 days left');
});
test('Calendar labels follow timezone and DST boundaries',()=>{
 const late=Date.parse('2026-11-01T22:30:00Z'),due=new Date('2026-11-02T01:00:00Z');
 assert.equal(formatDue(due,late,'UTC').label,'Due tomorrow');
 assert.equal(formatDue(due,late,'Asia/Yekaterinburg').label,'Due today');
 const dst=Date.parse('2026-11-01T04:30:00Z');
 assert.equal(formatDue(new Date('2026-11-02T04:30:00Z'),dst,'America/New_York').label,'Due today');
});
