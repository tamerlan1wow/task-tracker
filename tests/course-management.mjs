import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
const manifest = JSON.parse(readFileSync(new URL(`../${process.env.TEST_BUILD_DIR || '.next'}/server/server-reference-manifest.json`, import.meta.url), 'utf8'));
const db = new PrismaClient();
const base = process.env.TEST_BASE_URL || 'http://localhost:3000';
const suffix = crypto.randomBytes(8).toString('hex');
const emails = [`course-a-${suffix}@example.invalid`, `course-b-${suffix}@example.invalid`];
let first, second, userA, userB, courseA, courseB;

function client() {
  const cookies = new Map();
  return async (path, options = {}) => {
    const response = await fetch(base + path, {
      redirect: 'manual', ...options,
      headers: { cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '), ...options.headers },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const value = cookie.split(';')[0];
      const separator = value.indexOf('=');
      cookies.set(value.slice(0, separator), value.slice(separator + 1));
    }
    return response;
  };
}

async function signIn(email) {
  const request = client();
  const password = crypto.randomBytes(20).toString('hex');
  const registration = await request('/api/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Course Test', email, password }),
  });
  assert.equal(registration.status, 200);
  const { csrfToken } = await (await request('/api/auth/csrf')).json();
  const login = await request('/api/auth/callback/credentials', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' },
    body: new URLSearchParams({ csrfToken, email, password, callbackUrl: base + '/dashboard' }),
  });
  assert.equal(login.status, 200);
  assert.equal((await (await request('/api/auth/session')).json()).user.email, email);
  return request;
}

async function action(request, name, args) {
  const entry = Object.entries(manifest.node).find(([, value]) => value.exportedName === name);
  assert.ok(entry, `${name} must be available`);
  const response = await request('/dashboard', {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'Next-Action': entry[0], Origin: base },
    body: JSON.stringify(args),
  });
  return { status: response.status, body: await response.text() };
}

before(async () => {
  first = await signIn(emails[0]);
  second = await signIn(emails[1]);
  userA = await db.user.findUniqueOrThrow({ where: { email: emails[0] } });
  userB = await db.user.findUniqueOrThrow({ where: { email: emails[1] } });
  courseA = await db.course.create({ data: { name: 'Owner A course', color: '#3b82f6', userId: userA.id } });
  courseB = await db.course.create({ data: { name: 'Owner B course', color: '#10b981', userId: userB.id } });
});

after(async () => {
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
});

test('8. Assignment creation accepts own courses and rejects another user course', async () => {
  const data = { title: 'Owner check', dueDate: new Date(Date.now() + 86400000).toISOString(), difficulty: 'GREEN' };
  const own = await action(first, 'createAssignment', [{ ...data, courseId: courseA.id }]);
  assert.equal(own.status, 200);
  assert.equal(await db.assignment.count({ where: { userId: userA.id, courseId: courseA.id } }), 1);
  await action(first, 'createAssignment', [{ ...data, courseId: courseB.id }]);
  assert.equal(await db.assignment.count({ where: { userId: userA.id, courseId: courseB.id } }), 0, 'Cannot attach a task to a different user course');
  await action(client(), 'createAssignment', [{ ...data, courseId: courseA.id }]);
  assert.equal(await db.assignment.count({ where: { courseId: courseA.id } }), 1);
});

test('8. Personal pages do not expose another user courses or assignments', async () => {
  for (const path of ['/dashboard', '/calendar']) {
    const response = await first(path);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.ok(!html.includes('Owner B course'), path);
  }
});

test('9. Home background uses an existing public image', async () => {
  const response = await fetch(base);
  const html = await response.text();
  const match = html.match(/background-image:url\(&#x27;([^&]+)&#x27;\)/) || html.match(/background-image:url\(['"]?([^)'";]+)['"]?\)/);
  assert.ok(match, 'Home page has a background image');
  assert.equal((await fetch(base + match[1])).status, 200, 'Home background file must exist');
});

test('12. Only the owner can edit a course, with valid name and color', async () => {
  await action(first, 'updateCourse', [courseA.id, '  Updated course  ', '#a855f7']);
  let saved = await db.course.findUniqueOrThrow({ where: { id: courseA.id } });
  assert.equal(saved.name, 'Updated course');
  assert.equal(saved.color, '#a855f7');
  for (const request of [second, client()]) {
    await action(request, 'updateCourse', [courseA.id, 'Foreign edit', '#000000']);
  }
  for (const [name, color] of [['   ', '#000000'], ['Invalid color', 'red']]) {
    await action(first, 'updateCourse', [courseA.id, name, color]);
  }
  saved = await db.course.findUniqueOrThrow({ where: { id: courseA.id } });
  assert.equal(saved.name, 'Updated course');
  assert.equal(saved.color, '#a855f7');
  assert.equal(await db.assignment.count({ where: { courseId: courseA.id } }), 1, 'Editing preserves tasks');
});

test('13. Deleting own course removes its tasks and preserves other users data', async () => {
  const linked = await db.assignment.create({ data: { title: 'Delete cascade check', dueDate: new Date(), courseId: courseB.id, userId: userB.id } });
  await action(first, 'deleteCourse', [courseB.id]);
  assert.ok(await db.course.findUnique({ where: { id: courseB.id } }));
  await action(client(), 'deleteCourse', [courseB.id]);
  assert.ok(await db.assignment.findUnique({ where: { id: linked.id } }));
  await action(second, 'deleteCourse', [courseB.id]);
  assert.equal(await db.course.findUnique({ where: { id: courseB.id } }), null);
  assert.equal(await db.assignment.findUnique({ where: { id: linked.id } }), null);
  assert.ok(await db.course.findUnique({ where: { id: courseA.id } }));
});
