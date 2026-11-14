import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const base = process.env.TEST_BASE_URL || 'http://localhost:3000';
const manifest = JSON.parse(readFileSync(new URL(`../${process.env.TEST_BUILD_DIR || '.next'}/server/server-reference-manifest.json`, import.meta.url), 'utf8'));
const suffix = crypto.randomBytes(8).toString('hex');
const emails = [`edit-a-${suffix}@example.invalid`, `edit-b-${suffix}@example.invalid`];
let first, second, userA, userB, courseA, courseA2, courseB, assignment, foreign;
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
const data = () => ({title:'Edited assignment',description:'Changed description',courseId:courseA2.id,dueDate:changedDue,difficulty:'RED',estimatedHours:6});

before(async()=>{
  first=await signIn(emails[0]); second=await signIn(emails[1]);
  userA=await db.user.findUniqueOrThrow({where:{email:emails[0]}});
  userB=await db.user.findUniqueOrThrow({where:{email:emails[1]}});
  courseA=await db.course.create({data:{name:'Edit course A',userId:userA.id}});
  courseA2=await db.course.create({data:{name:'Edit course A2',userId:userA.id}});
  courseB=await db.course.create({data:{name:'Edit course B',userId:userB.id}});
  assignment=await db.assignment.create({data:{title:'Original assignment',description:'Original description',courseId:courseA.id,userId:userA.id,dueDate:new Date('2026-12-10T09:30:45.123Z'),difficulty:'GREEN',estimatedHours:4,progressPercent:75}});
  foreign=await db.assignment.create({data:{title:'Foreign assignment',courseId:courseB.id,userId:userB.id,dueDate:new Date('2026-12-10T09:30:00Z')}});
});
after(async()=>{await db.user.deleteMany({where:{email:{in:emails}}});await db.$disconnect();});

test('17. Owner can edit all fields and the start date is recalculated without changing progress',async()=>{
  assert.equal((await action(first,'updateAssignment',[assignment.id,data()])).status,200);
  const saved=await db.assignment.findUniqueOrThrow({where:{id:assignment.id}});
  assert.equal(saved.title,'Edited assignment'); assert.equal(saved.description,'Changed description');
  assert.equal(saved.courseId,courseA2.id); assert.equal(saved.dueDate.toISOString(),changedDue);
  assert.equal(saved.difficulty,'RED'); assert.equal(saved.estimatedHours,6);
  assert.equal(saved.recommendedStart.toISOString(),'2026-12-15T12:30:00.000Z');
  assert.equal(saved.progressPercent,75); assert.equal(saved.completed,false);
});

test('17. Another user, an anonymous visitor and a foreign course cannot modify the assignment',async()=>{
  const original=await db.assignment.findUniqueOrThrow({where:{id:assignment.id}});
  await action(second,'updateAssignment',[assignment.id,{...data(),courseId:courseB.id}]);
  await action(client(),'updateAssignment',[assignment.id,data()]);
  await action(first,'updateAssignment',[assignment.id,{...data(),courseId:courseB.id}]);
  await action(first,'updateAssignment',[foreign.id,data()]);
  assert.deepEqual(await db.assignment.findUniqueOrThrow({where:{id:assignment.id}}),original);
  assert.equal((await db.assignment.findUniqueOrThrow({where:{id:foreign.id}})).title,'Foreign assignment');
});

test('17. Invalid edits leave stored data unchanged',async()=>{
  const original=await db.assignment.findUniqueOrThrow({where:{id:assignment.id}});
  for(const invalid of [{title:'  '},{dueDate:'invalid'},{difficulty:'PURPLE'},{estimatedHours:0},{estimatedHours:-2},{estimatedHours:201},{estimatedHours:'many'}]) {
    await action(first,'updateAssignment',[assignment.id,{...data(),...invalid}]);
    assert.deepEqual(await db.assignment.findUniqueOrThrow({where:{id:assignment.id}}),original);
  }
});

test('17. Clearing optional description and hours removes stale estimates, including for completed work',async()=>{
  await db.assignment.update({where:{id:assignment.id},data:{progressPercent:100,completed:true}});
  await action(first,'updateAssignment',[assignment.id,{...data(),description:'',estimatedHours:undefined}]);
  const saved=await db.assignment.findUniqueOrThrow({where:{id:assignment.id}});
  assert.equal(saved.description,null); assert.equal(saved.estimatedHours,null); assert.equal(saved.recommendedStart,null);
  assert.equal(saved.progressPercent,100); assert.equal(saved.completed,true);
});
