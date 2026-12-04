import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const base = process.env.TEST_BASE_URL || 'http://localhost:3000';
const manifest = JSON.parse(readFileSync(new URL(`../${process.env.TEST_BUILD_DIR || '.next'}/server/server-reference-manifest.json`, import.meta.url), 'utf8'));
const suffix = crypto.randomBytes(8).toString('hex');
const emails = [`adaptive-a-${suffix}@example.invalid`, `adaptive-b-${suffix}@example.invalid`];
let first, second, userA, userB, courseA, courseB, pending, manual, history, video;
const changedDue = '2026-12-18T12:30:00.000Z';

function client() {
  const cookies = new Map();
  return async (path, options = {}) => {
    const response = await fetch(base + path, {redirect:'manual', ...options, headers:{cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; '), ...options.headers}});
    for(const cookie of response.headers.getSetCookie()) {
      const value=cookie.split(';')[0], i=value.indexOf('=');
      cookies.set(value.slice(0,i),value.slice(i+1));
    }
    return response;
  };
}
async function signIn(email) {
  const request=client(), password=crypto.randomBytes(20).toString('hex');
  assert.equal((await request('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Assignment Edit Test',email,password})})).status,200);
  const {csrfToken}=await (await request('/api/auth/csrf')).json();
  await request('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken,email,password,callbackUrl:base+'/dashboard'})});
  assert.equal((await (await request('/api/auth/session')).json()).user.email,email);
  return request;
}
async function action(request,name,args) {
  const entry=Object.entries(manifest.node).find(([,v])=>v.exportedName===name);
  assert.ok(entry,`${name} must be available`);
  const response=await request('/dashboard',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8','Next-Action':entry[0],Origin:base},body:JSON.stringify(args)});
  return {status:response.status,body:await response.text()};
}
const input=(courseId,taskType="ASSIGNMENT",extra={})=>({title:taskType+" task",courseId,dueDate:changedDue,difficulty:"GREEN",taskType,autoEstimate:true,...extra});
before(async()=>{
 first=await signIn(emails[0]);second=await signIn(emails[1]);
 userA=await db.user.findUniqueOrThrow({where:{email:emails[0]}});userB=await db.user.findUniqueOrThrow({where:{email:emails[1]}});
 courseA=await db.course.create({data:{name:"Adaptive A",userId:userA.id}});courseB=await db.course.create({data:{name:"Adaptive B",userId:userB.id}});
});
after(async()=>{await db.user.deleteMany({where:{email:{in:emails}}});await db.$disconnect();});
test('Automatic estimates use the agreed type defaults',async()=>{
 for(const [type,hours] of [["ASSIGNMENT",2],["DISCUSSION",1],["VIDEO",0.5]]){
  await action(first,'createAssignment',[input(courseA.id,type)]);
  const saved=await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:type+" task"}});
  assert.equal(saved.estimatedHours,hours);
 }
});
test('Learning is per user/type and preserves manual hours',async()=>{
 await action(first,'createAssignment',[input(courseA.id,'ASSIGNMENT',{title:'Future auto'})]);pending=await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:'Future auto'}});
 await action(first,'createAssignment',[input(courseA.id,'ASSIGNMENT',{title:'Manual',autoEstimate:false,estimatedHours:7})]);manual=await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:'Manual'}});
 history=await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:'ASSIGNMENT task'}});
 await action(first,'saveActualTime',[history.id,4]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,2);
 await action(first,'updateProgress',[history.id,100]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,2.67);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:manual.id}})).estimatedHours,7);
 await action(second,'createAssignment',[input(courseB.id)]);
 assert.equal((await db.assignment.findFirstOrThrow({where:{userId:userB.id}})).estimatedHours,2);
 assert.equal((await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:'DISCUSSION task'}})).estimatedHours,1);
 await action(first,'saveActualTime',[history.id,1]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,1.67);
 await action(first,'updateProgress',[history.id,100]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,1.67);
});
test('Timer persists, is idempotent, allows only one running task per user and checks ownership',async()=>{
 video=await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:'VIDEO task'}});
 await action(first,'startTimer',[pending.id]);const started=(await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).timerStartedAt;assert.ok(started);
 await action(first,'startTimer',[pending.id]);assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).timerStartedAt.getTime(),started.getTime());
 await action(first,'startTimer',[video.id]);assert.equal(await db.assignment.count({where:{userId:userA.id,timerStartedAt:{not:null}}}),1);
 await action(second,'pauseTimer',[pending.id]);assert.ok((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).timerStartedAt);
 await db.assignment.update({where:{id:pending.id},data:{timerStartedAt:new Date(Date.now()-65000)}});
 await action(first,'pauseTimer',[pending.id]);const paused=await db.assignment.findUniqueOrThrow({where:{id:pending.id}});assert.equal(paused.timerStartedAt,null);assert.ok(paused.actualSeconds>=65 && paused.actualSeconds<90);
 await action(first,'pauseTimer',[pending.id]);assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).actualSeconds,paused.actualSeconds);
 await action(second,'saveActualTime',[pending.id,10]);assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).actualSeconds,paused.actualSeconds);
 for(const hours of [-1,201,'many'])await action(first,'saveActualTime',[pending.id,hours]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).actualSeconds,paused.actualSeconds);
});
test('Completion stops the timer; reopening removes a sample; old/manual tasks retain their mode',async()=>{
 await action(first,'startTimer',[video.id]);await db.assignment.update({where:{id:video.id},data:{timerStartedAt:new Date(Date.now()-65000)}});
 await action(first,'updateProgress',[video.id,100]);const saved=await db.assignment.findUniqueOrThrow({where:{id:video.id}});assert.equal(saved.timerStartedAt,null);assert.ok(saved.actualSeconds>=65);assert.ok(saved.completedAt);
 await action(first,'startTimer',[video.id]);assert.equal((await db.assignment.findUniqueOrThrow({where:{id:video.id}})).timerStartedAt,null);
 await action(first,'updateProgress',[history.id,0]);assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,2);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:manual.id}})).estimatedHours,7);
});

test('Reclassifying and deleting a completed sample refreshes both types',async()=>{
 await action(first,'saveActualTime',[history.id,3]);await action(first,'updateProgress',[history.id,100]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,2.33);
 await action(first,'updateAssignment',[history.id,input(courseA.id,'DISCUSSION',{title:'Moved history'})]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:pending.id}})).estimatedHours,2);
 const discussion=await db.assignment.findFirstOrThrow({where:{userId:userA.id,title:'DISCUSSION task'}});
 assert.equal(discussion.estimatedHours,1.67);
 await action(first,'deleteAssignment',[history.id]);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:discussion.id}})).estimatedHours,1);
 assert.equal((await db.assignment.findUniqueOrThrow({where:{id:manual.id}})).estimatedHours,7);
});
test('Concurrent timer starts serialize per user while other users can work independently',async()=>{
 await Promise.all([action(first,'startTimer',[pending.id]),action(first,'startTimer',[manual.id])]);
 const active=await db.assignment.findMany({where:{userId:userA.id,timerStartedAt:{not:null}}});assert.equal(active.length,1);
 const other=await db.assignment.findFirstOrThrow({where:{userId:userB.id}});
 await action(second,'startTimer',[other.id]);assert.equal(await db.assignment.count({where:{userId:{in:[userA.id,userB.id]},timerStartedAt:{not:null}}}),2);
 await action(first,'pauseTimer',[active[0].id]);await action(second,'pauseTimer',[other.id]);
 assert.equal(await db.assignment.count({where:{userId:{in:[userA.id,userB.id]},timerStartedAt:{not:null}}}),0);
});
