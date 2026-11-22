import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
const db=new PrismaClient(),base=process.env.TEST_BASE_URL||'http://localhost:3000';
const manifest=JSON.parse(readFileSync(new URL(`../${process.env.TEST_BUILD_DIR || '.next'}/server/server-reference-manifest.json`,import.meta.url),'utf8'));
const suffix=crypto.randomBytes(8).toString('hex'),emails=[`notes-a-${suffix}@example.invalid`,`notes-b-${suffix}@example.invalid`];
let a,b,ua,ub,ca,cb,taskA,taskB,note,notificationA;
function client(){const cookies=new Map();return async(path,options={})=>{const r=await fetch(base+path,{redirect:'manual',...options,headers:{cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; '),...options.headers}});for(const c of r.headers.getSetCookie()){const v=c.split(';')[0],i=v.indexOf('=');cookies.set(v.slice(0,i),v.slice(i+1));}return r;};}
async function login(email){const request=client(),password=crypto.randomBytes(20).toString('hex');assert.equal((await request('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Notes test',email,password})})).status,200);const {csrfToken}=await(await request('/api/auth/csrf')).json();await request('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken,email,password,callbackUrl:base+'/dashboard'})});return request;}
async function action(request,name,args){const entry=Object.entries(manifest.node).find(([,v])=>v.exportedName===name);assert.ok(entry,`${name} must be available`);const r=await request('/dashboard',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8','Next-Action':entry[0],Origin:base},body:JSON.stringify(args)});return {status:r.status,body:await r.text()};}
async function sync(request){const r=await request('/api/notifications',{method:'POST'});assert.equal(r.status,200);return r.json();}
async function read(request,body){return request('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}
before(async()=>{a=await login(emails[0]);b=await login(emails[1]);ua=await db.user.findUniqueOrThrow({where:{email:emails[0]}});ub=await db.user.findUniqueOrThrow({where:{email:emails[1]}});ca=await db.course.create({data:{name:'Notes A',userId:ua.id}});cb=await db.course.create({data:{name:'Notes B',userId:ub.id}});const due=new Date(Date.now()+3*86400000),start=new Date(Date.now()-60000);taskA=await db.assignment.create({data:{title:'Start task A',courseId:ca.id,userId:ua.id,dueDate:due,recommendedStart:start}});taskB=await db.assignment.create({data:{title:'Start task B',courseId:cb.id,userId:ub.id,dueDate:due,recommendedStart:start}});for(const data of [{title:'Future',recommendedStart:new Date(Date.now()+3600000)},{title:'Done',completed:true,progressPercent:100},{title:'Started',progressPercent:25},{title:'Recorded',actualSeconds:120},{title:'Running',timerStartedAt:new Date()},{title:'No estimate',recommendedStart:null},{title:'Overdue',dueDate:new Date(Date.now()-86400000)}])await db.assignment.create({data:{courseId:ca.id,userId:ua.id,dueDate:due,recommendedStart:start,...data}});});
after(async()=>{await db.user.deleteMany({where:{email:{in:emails}}});await db.$disconnect();});
test('33. Notes can be added, edited and deleted only by the assignment owner',async()=>{
 await action(a,'addAssignmentNote',[taskA.id,'  First private note  ']);note=await db.assignmentNote.findFirstOrThrow({where:{assignmentId:taskA.id}});assert.equal(note.content,'First private note');
 await action(b,'updateAssignmentNote',[note.id,'Foreign edit']);await action(b,'deleteAssignmentNote',[note.id]);await action(b,'addAssignmentNote',[taskA.id,'Foreign note']);
 assert.equal((await db.assignmentNote.findUniqueOrThrow({where:{id:note.id}})).content,'First private note');assert.equal(await db.assignmentNote.count({where:{assignmentId:taskA.id}}),1);
 await action(a,'updateAssignmentNote',[note.id,'Updated private note']);assert.equal((await db.assignmentNote.findUniqueOrThrow({where:{id:note.id}})).content,'Updated private note');
 for(const content of ['', '   ', 'x'.repeat(2001)])await action(a,'addAssignmentNote',[taskA.id,content]);assert.equal(await db.assignmentNote.count({where:{assignmentId:taskA.id}}),1);
 await action(client(),'addAssignmentNote',[taskA.id,'Anonymous note']);assert.equal(await db.assignmentNote.count({where:{assignmentId:taskA.id}}),1);
});
test('36. Notifications require authentication and only include eligible own tasks without duplicates',async()=>{
 assert.equal((await client()('/api/notifications',{method:'POST'})).status,401);
 const [one,two]=await Promise.all([sync(a),sync(a)]);assert.equal(one.notifications.length,1);assert.equal(two.notifications.length,1);assert.equal(one.notifications[0].id,two.notifications[0].id);assert.equal(one.notifications[0].assignment.id,taskA.id);assert.equal(one.unreadCount,1);notificationA=one.notifications[0];
 assert.equal(await db.notification.count({where:{userId:ua.id}}),1);const other=await sync(b);assert.equal(other.notifications.length,1);assert.equal(other.notifications[0].assignment.id,taskB.id);
});
test('36. Read state persists and cannot be changed for another account',async()=>{
 const other=await db.notification.findFirstOrThrow({where:{userId:ub.id}});assert.equal((await read(a,{id:other.id})).status,404);assert.equal((await db.notification.findUniqueOrThrow({where:{id:other.id}})).readAt,null);
 assert.equal((await read(a,{id:notificationA.id})).status,200);assert.equal((await sync(a)).unreadCount,0);assert.equal((await sync(a)).notifications[0].id,notificationA.id);
 assert.equal((await read(a,{all:true})).status,200);assert.equal((await sync(b)).unreadCount,1);
 assert.equal((await a('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json',Origin:'https://foreign.invalid'},body:JSON.stringify({all:true})})).status,403);
});
test('36. Rescheduling updates a reminder once and started/completed tasks stop alerting',async()=>{
 await db.assignment.update({where:{id:taskA.id},data:{recommendedStart:new Date(Date.now()+3600000)}});assert.equal((await sync(a)).notifications.length,0);
 await db.assignment.update({where:{id:taskA.id},data:{recommendedStart:new Date(Date.now()-120000)}});const result=await sync(a);assert.equal(result.notifications.length,1);assert.equal(result.notifications[0].id,notificationA.id);assert.equal(result.unreadCount,1);assert.equal(await db.notification.count({where:{userId:ua.id}}),1);
 await db.assignment.update({where:{id:taskA.id},data:{progressPercent:25}});assert.equal((await sync(a)).notifications.length,0);
 await db.assignment.update({where:{id:taskA.id},data:{progressPercent:0,completed:true}});assert.equal((await sync(a)).notifications.length,0);
});
test('33/36. Deleting a task cascades notes and reminders, preserving another account',async()=>{
 await action(a,'deleteAssignment',[taskA.id]);assert.equal(await db.assignmentNote.count({where:{assignmentId:taskA.id}}),0);assert.equal(await db.notification.count({where:{assignmentId:taskA.id}}),0);assert.ok(await db.assignment.findUnique({where:{id:taskB.id}}));assert.equal(await db.notification.count({where:{userId:ub.id}}),1);
});

test('30/36. Shared workload can remind earlier than the original individual start date',async()=>{
 const email=`workload-${suffix}@example.invalid`;emails.push(email);const c=await login(email);
 const user=await db.user.findUniqueOrThrow({where:{email}}),course=await db.course.create({data:{name:'Shared workload',userId:user.id}});
 const due=new Date(Date.now()+3*86400000),initialStart=new Date(due.getTime()-2*86400000);
 const tasks=[];for(const letter of ['a','b'])tasks.push(await db.assignment.create({data:{id:`forecast-${letter}-${suffix}`,title:`Workload ${letter}`,userId:user.id,courseId:course.id,dueDate:due,estimatedHours:4,recommendedStart:initialStart}}));
 const result=await sync(c);assert.equal(result.notifications.length,1);assert.equal(result.notifications[0].assignment.id,tasks[0].id);assert.ok(new Date(result.notifications[0].scheduledFor)<initialStart);
 await action(c,'updateProgress',[tasks[0].id,50]);assert.equal((await sync(c)).notifications.length,0,'Started tasks stop alerting and the later task is not due to start yet');
});

test('36. Deleted notifications stay hidden and deletion is limited to the owner',async()=>{
 const email=`dismiss-${suffix}@example.invalid`;emails.push(email);const c=await login(email);
 const user=await db.user.findUniqueOrThrow({where:{email}}),course=await db.course.create({data:{name:'Dismiss reminders',userId:user.id}});
 for(const title of ['Delete one','Delete another'])await db.assignment.create({data:{title,courseId:course.id,userId:user.id,dueDate:new Date(Date.now()+86400000),recommendedStart:new Date(Date.now()-60000)}});
 const remove=(request,body,origin=base)=>request('/api/notifications',{method:'DELETE',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
 const initial=await sync(c);assert.equal(initial.notifications.length,2);
 const foreign=await db.notification.findFirstOrThrow({where:{userId:ub.id}});
 assert.equal((await remove(c,{id:foreign.id})).status,404);
 assert.equal((await db.notification.findUniqueOrThrow({where:{id:foreign.id}})).dismissedAt,null);
 assert.equal((await remove(client(),{all:true})).status,401);
 assert.equal((await remove(c,{all:true},'https://foreign.invalid')).status,403);
 for(const body of [{},{all:false},{id:42}])assert.equal((await remove(c,body)).status,400);
 assert.equal((await remove(c,{id:initial.notifications[0].id})).status,200);
 assert.equal((await sync(c)).notifications.length,1);
 assert.equal((await remove(c,{all:true})).status,200);
 const empty=await sync(c);assert.equal(empty.notifications.length,0);assert.equal(empty.unreadCount,0);
 assert.equal((await(await c('/api/notifications')).json()).notifications.length,0);
 await db.assignment.updateMany({where:{userId:user.id},data:{recommendedStart:new Date(Date.now()-120000)}});
 assert.equal((await sync(c)).notifications.length,0);
 assert.equal(await db.assignment.count({where:{userId:user.id}}),2);
 assert.equal(await db.notification.count({where:{userId:user.id,dismissedAt:{not:null}}}),2);
 assert.equal((await sync(b)).notifications.length,1);
});
