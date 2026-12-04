import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient(), base = process.env.TEST_BASE_URL || 'http://localhost:3000';
const suffix = crypto.randomBytes(8).toString('hex');
const emails = [`guards-${suffix}@example.invalid`, `normalized-${suffix}@example.invalid`, `race-${suffix}@example.invalid`];
const legacyEmails = [`Legacy-${suffix}@example.invalid`, `legacy-${suffix}@example.invalid`];
const legacyPasswordEmails = [`legacy-short-${suffix}@example.invalid`, `legacy-long-${suffix}@example.invalid`, `legacy-unicode-${suffix}@example.invalid`];
const invalidEmails = [`bad-email-${suffix}`, `${'a'.repeat(243)}${suffix}@example.invalid`];
const password = 'test-password-123';
const manifest = JSON.parse(readFileSync(new URL(`../${process.env.TEST_BUILD_DIR || '.next'}/server/server-reference-manifest.json`, import.meta.url), 'utf8'));
let request, user, course, assignment;
function client() {
  const cookies = new Map();
  return async (path, options = {}) => {
    const r = await fetch(base + path, {redirect:'manual', ...options, headers:{cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; '), ...options.headers}});
    for (const c of r.headers.getSetCookie()) {const v=c.split(';')[0], i=v.indexOf('='); cookies.set(v.slice(0,i),v.slice(i+1));}
    return r;
  };
}
async function register(body) {return fetch(base+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body)});}
async function login(email, pass = password) {
  const c=client(), {csrfToken}=await(await c('/api/auth/csrf')).json();
  await c('/api/auth/callback/credentials',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken,email,password:pass,callbackUrl:base+'/dashboard'})});
  return c;
}
async function action(c,name,args) {
  const entry=Object.entries(manifest.node).find(([,v])=>v.exportedName===name); assert.ok(entry,name);
  const r=await c('/dashboard',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8','Next-Action':entry[0],Origin:base},body:JSON.stringify(args, (_key,value)=>value===undefined?'$undefined':value)});
  const body=await r.text(); const line=body.split('\n').find(value=>value.startsWith('1:')); return {status:r.status,body:line?.slice(2) ?? body};
}
before(async()=>{
  assert.equal((await register({name:'Guard test',email:emails[0],password})).status,200);
  request=await login(emails[0]); user=await db.user.findUniqueOrThrow({where:{email:emails[0]}});
  course=await db.course.create({data:{name:'Preserved course',userId:user.id}});
  assignment=await db.assignment.create({data:{title:'Preserved task',courseId:course.id,userId:user.id,dueDate:new Date(Date.now()+86400000),estimatedHours:2}});
});
after(async()=>{await db.user.deleteMany({where:{email:{in:[...emails,...legacyEmails,...legacyPasswordEmails,...invalidEmails,` ${emails[1].toUpperCase()} `]}}});await db.$disconnect();});

test('38. Registration rejects malformed JSON, nonobjects, wrong field types and invalid bounds',async()=>{
  const invalid=['{',null,[],{}, {name:'Valid',email:[],password}, {name:3,email:emails[1],password}, {name:'   ',email:emails[1],password}, {name:'x'.repeat(101),email:emails[1],password}, {name:'Valid',email:invalidEmails[0],password}, {name:'Valid',email:invalidEmails[1],password}, {name:'Valid',email:emails[1],password:5}, {name:'Valid',email:emails[1],password:'12345'}, {name:'Valid',email:emails[1],password:'a'.repeat(73)}, {name:'Valid',email:emails[1],password:'я'.repeat(37)}];
  for(const body of invalid){const r=await register(body);assert.equal(r.status,400,JSON.stringify(body));assert.equal(typeof(await r.json()).error,'string');}
  assert.equal(await db.user.count({where:{email:emails[1]}}),0);
});
test('38. Registration trims names, normalizes email and login accepts normalized input',async()=>{
  assert.equal((await register({name:'  Guard user  ',email:` ${emails[1].toUpperCase()} `,password})).status,200);
  const saved=await db.user.findUnique({where:{email:emails[1]}});assert.ok(saved);assert.equal(saved.name,'Guard user');
  const c=await login(` ${emails[1].toUpperCase()} `);assert.equal((await(await c('/api/auth/session')).json()).user.email,emails[1]);
  assert.equal((await register({name:'Duplicate',email:emails[1],password})).status,409);
});
test('38/39. Concurrent duplicate registrations yield one success and an expected conflict',async()=>{
  const responses=await Promise.all([register({name:'Race',email:emails[2],password}),register({name:'Race',email:emails[2],password})]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
});
test('38. Course creation rejects invalid values without storing them, and trims valid names',async()=>{
  for(const [name,color] of [['','#123456'],[' '.repeat(3),'#123456'],['x'.repeat(101),'#123456'],[{},'#123456'],['Valid','red'],['Valid',{}]]) {
    const r=await action(request,'createCourse',[name,color]);assert.equal(r.status,200);assert.match(r.body,/"error"/);
  }
  assert.equal(await db.course.count({where:{userId:user.id}}),1);
  const result=await action(request,'createCourse',['  Valid trimmed course  ','#aabbcc']);assert.match(result.body,/"success":true/);
  assert.ok(await db.course.findFirst({where:{userId:user.id,name:'Valid trimmed course'}}));
});
test('38. Missing, null, empty and nonstring IDs never broaden mutations or create assignments',async()=>{
  const data={title:'Unexpected replacement',courseId:course.id,dueDate:new Date(Date.now()+86400000).toISOString(),difficulty:'GREEN'};
  for(const id of [undefined,null,'','   ',[],{},5]){
    for(const [name,args] of [['updateCourse',[id,'Changed','#112233']],['deleteCourse',[id]],['deleteAssignment',[id]],['updateAssignment',[id,data]],['startTimer',[id]],['pauseTimer',[id]],['saveActualTime',[id,1]],['updateProgress',[id,100]]]){
      const result=await action(request,name,args);assert.equal(result.status,200,`${name} ${JSON.stringify(id)}`);assert.match(result.body,/"error"/,name);
      const saved=await db.assignment.findUnique({where:{id:assignment.id}});assert.ok(saved,`${name} preserves task`);assert.equal(saved.title,'Preserved task');assert.equal(saved.progressPercent,0);assert.equal(saved.actualSeconds,0);assert.equal(saved.timerStartedAt,null);
      assert.equal((await db.course.findUniqueOrThrow({where:{id:course.id}})).name,'Preserved course');assert.equal(await db.assignment.count({where:{userId:user.id}}),1);
    }
  }
});
test('39. Missing owned records produce errors and successful deletes return success',async()=>{
  for(const name of ['deleteAssignment','deleteCourse']) assert.match((await action(request,name,['missing-'+suffix])).body,/"error"/);
  assert.match((await action(request,'deleteAssignment',[assignment.id])).body,/"success":true/);
  assert.match((await action(request,'deleteCourse',[course.id])).body,/"success":true/);
});


// The old registration route stored emails verbatim, so both accounts may already exist.
test('38. Exact legacy email case preserves separate existing accounts and passwords',async()=>{
  const upperPassword='upper-legacy-password',lowerPassword='lower-legacy-password';
  const [upper,lower]=await Promise.all([
    db.user.create({data:{name:'Legacy uppercase',email:legacyEmails[0],password:await bcrypt.hash(upperPassword,10)}}),
    db.user.create({data:{name:'Legacy lowercase',email:legacyEmails[1],password:await bcrypt.hash(lowerPassword,10)}}),
  ]);
  for(const [account,pass] of [[upper,upperPassword],[lower,lowerPassword]]){
    const c=await login(account.email,pass);
    const session=await(await c('/api/auth/session')).json();
    assert.equal(session.user?.id,account.id);assert.equal(session.user?.email,account.email);
  }
  const wrong=await login(lower.email,upperPassword);
  assert.equal((await(await wrong('/api/auth/session')).json())?.user,undefined);
});

test('38. Existing short and long bcrypt passwords remain usable after registration bounds tighten',async()=>{
  const passwords=['old','a'.repeat(100),'я'.repeat(37)];
  for(const [index,pass] of passwords.entries()){
    const account=await db.user.create({data:{name:'Legacy password',email:legacyPasswordEmails[index],password:await bcrypt.hash(pass,10)}});
    const c=await login(account.email,pass);
    const session=await(await c('/api/auth/session')).json();
    assert.equal(session?.user?.id,account.id,`legacy password ${index} authenticates`);
  }
});
