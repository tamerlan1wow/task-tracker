import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as planning from '../src/lib/work-forecast.ts';
const now=Date.parse('2026-11-01T12:00:00Z'),day=86400000;
const task=(id,hours=2,progress=0,due=now+2*day)=>({id,estimatedHours:hours,progressPercent:progress,completed:false,dueDate:new Date(due)});
test('Forecast respects each user daily budget',()=>{
 const t=task('a',6,0,now+2*day);
 assert.equal(planning.buildWorkForecasts([t],2,now).a.status,'at-risk');
 assert.equal(planning.buildWorkForecasts([t],4,now).a.status,'on-track');
});
test('Progress changes remaining work and latest resume date immediately',()=>{
 const a=planning.buildWorkForecasts([task('a',8,50)],2,now).a;
 assert.equal(a.remainingHours,4);assert.equal(a.finishAt.getTime(),now+2*day);
 assert.equal(a.resumeBy.getTime(),now);
});
test('Tasks share one budget in earliest deadline order regardless input order',()=>{
 const a=task('a',2,0,now+day),b=task('b',2,0,now+1.5*day);
 const forecasts=planning.buildWorkForecasts([b,a],2,now);
 assert.equal(forecasts.a.status,'on-track');assert.equal(forecasts.b.status,'at-risk');
 assert.equal(forecasts.b.finishAt.getTime(),now+2*day);
});
test('Completed tasks consume no future capacity',()=>{
 const done={...task('done',50),completed:true};
 const result=planning.buildWorkForecasts([done,task('active')],2,now);
 assert.equal(result.done.status,'completed');assert.equal(result.done.remainingHours,0);
 assert.equal(result.active.finishAt.getTime(),now+day);
});
test('Missing estimate never produces a reassuring finish forecast',()=>{
 const a=task('a',null,0,now+day),b=task('b');
 const result=planning.buildWorkForecasts([b,a],2,now);
 assert.equal(result.a.status,'unknown');assert.equal(result.a.reason,'missing-estimate');
 assert.equal(result.b.status,'unknown');assert.equal(result.b.reason,'earlier-estimate');assert.equal(result.b.finishAt,null);
});
test('Past deadlines are at risk and their remaining load is still counted',()=>{
 const result=planning.buildWorkForecasts([task('a',2,0,now-day),task('b',2,0,now+day)],2,now);
 assert.equal(result.a.status,'at-risk');assert.equal(result.b.status,'at-risk');
});
test('Fractional work and exact deadline comparisons remain precise',()=>{
 const a=planning.buildWorkForecasts([task('a',0.5,0,now+day/2)],1,now).a;
 assert.equal(a.status,'on-track');assert.equal(a.finishAt.getTime(),now+day/2);
});
test('Forecast handles boundaries and invalid settings explicitly',()=>{
 assert.equal(planning.buildWorkForecasts([task('a',null,100)],2,now).a.status,'completed');
 assert.throws(()=>planning.buildWorkForecasts([],0,now));
 assert.throws(()=>planning.buildWorkForecasts([],2,NaN));
 const a=planning.buildWorkForecasts([{...task('a'),dueDate:new Date('invalid')}],2,now).a;
 assert.equal(a.status,'unknown');
});

test('Latest start dates leave enough shared capacity for following deadlines',()=>{
 const due=now+4*day;
 const result=planning.buildWorkForecasts([task('a',2,0,due),task('b',6,0,due)],2,now);
 assert.equal(result.a.resumeBy.getTime(),now);
 assert.equal(result.b.resumeBy.getTime(),now+day);
});
