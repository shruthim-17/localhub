const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');

process.env.NODE_ENV = 'test';
process.env.NETLIFY = 'false';
process.env.USE_IN_MEMORY = 'true';
process.env.CAPTCHA_SECRET = 'local-test-only-secret';

const { handler } = require('../netlify/functions/api');

function request(method, path, body, rawUrlPath = path) {
  const url = new URL(rawUrlPath, 'https://preview.local');
  return handler({
    httpMethod: method,
    path,
    rawPath: path,
    rawUrl: url.toString(),
    queryStringParameters: Object.fromEntries(url.searchParams),
    headers: { host: 'preview.local', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : null,
    isBase64Encoded: false
  }, {});
}

test('Netlify handler links new listings and fulfilled jobs to profile history', async () => {
  const health = await request('GET', '/.netlify/functions/api/health', null, '/api/health');
  assert.equal(health.statusCode, 200);
  assert.equal(JSON.parse(health.body).database, 'in-memory');

  const getChallenge = async () => JSON.parse((await request('GET', '/.netlify/functions/api/login-challenge', null, '/api/login-challenge')).body);
  const firstChallenge = await getChallenge();
  const refreshedChallenge = await getChallenge();
  assert.match(firstChallenge.code, /^[A-Z2-9]{6}$/);
  assert.match(refreshedChallenge.code, /^[A-Z2-9]{6}$/);

  const account = {
    name: 'Preview Tester',
    email: 'preview-test-' + Date.now() + '@example.test',
    password: 'pass123',
    challengeId: refreshedChallenge.challengeId,
    challengeAnswer: refreshedChallenge.code
  };
  const registration = await request('POST', '/.netlify/functions/api/register', account, '/api/register');
  assert.equal(registration.statusCode, 200, registration.body);

  const loginChallenge = await getChallenge();
  const login = await request('POST', '/.netlify/functions/api/login', {
    email: account.email,
    password: account.password,
    challengeId: loginChallenge.challengeId,
    challengeAnswer: loginChallenge.code
  }, '/api/login');
  assert.equal(login.statusCode, 200, login.body);

  const jobTitle = 'Preview Job ' + Date.now();
  const job = await request('POST', '/.netlify/functions/api/post', {
    type: 'job',
    title: jobTitle,
    contactName: account.name,
    email: account.email,
    location: 'Hyderabad, Telangana'
  }, '/api/post');
  assert.equal(job.statusCode, 200, job.body);
  const jobRecord = JSON.parse(job.body).job;
  assert.equal(jobRecord.ownerEmail, account.email);

  const fulfill = await request(
    'POST',
    '/.netlify/functions/api/jobs/' + jobRecord.id + '/fulfill',
    null,
    '/api/jobs/' + jobRecord.id + '/fulfill'
  );
  assert.equal(fulfill.statusCode, 200, fulfill.body);

  const serviceTitle = 'Preview Service ' + Date.now();
  const service = await request('POST', '/.netlify/functions/api/post', {
    type: 'service',
    title: serviceTitle,
    contactName: account.name,
    email: account.email,
    location: 'Hyderabad, Telangana'
  }, '/api/post');
  assert.equal(service.statusCode, 200, service.body);
  assert.equal(JSON.parse(service.body).service.ownerEmail, account.email);

  const communityTitle = 'Preview Community ' + Date.now();
  const community = await request('POST', '/.netlify/functions/api/post', {
    type: 'community',
    title: communityTitle,
    contactName: account.name,
    email: account.email,
    location: 'Hyderabad, Telangana'
  }, '/api/post');
  assert.equal(community.statusCode, 200, community.body);
  assert.equal(JSON.parse(community.body).post.ownerEmail, account.email);

  const services = JSON.parse((await request('GET', '/.netlify/functions/api/services', null, '/api/services')).body);
  assert.ok(services.services.some(item => item.title === serviceTitle));
  const posts = JSON.parse((await request('GET', '/.netlify/functions/api/posts', null, '/api/posts')).body);
  assert.ok(posts.posts.some(item => item.title === communityTitle));
  const history = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/user/history?email=' + encodeURIComponent(account.email),
    null,
    '/api/user/history?email=' + encodeURIComponent(account.email)
  )).body);
  assert.ok(history.myServices.some(item => item.title === serviceTitle), JSON.stringify(history));
  assert.ok(history.myPosts.some(item => item.title === communityTitle), JSON.stringify(history));
  assert.equal(history.jobCount, 1, JSON.stringify(history));
  assert.equal(history.fulfilledJobCount, 1, JSON.stringify(history));
  assert.equal(history.serviceCount, 1, JSON.stringify(history));
  assert.equal(history.postCount, 1, JSON.stringify(history));
  assert.equal(history.myJobs.find(item => item.title === jobTitle).status, 'fulfilled');

  const help = await request('POST', '/.netlify/functions/api/help', { question: 'How do I use Telugu voice?' }, '/api/help');
  assert.equal(help.statusCode, 200, help.body);
  assert.equal(JSON.parse(help.body).success, true);
});

test('production refuses account and verification requests without persistent configuration', () => {
  const childScript = `
    const assert = require('node:assert/strict');
    const { handler } = require('./netlify/functions/api');
    const request = (method, path, body) => handler({
      httpMethod: method,
      path,
      rawPath: path,
      rawUrl: 'https://preview.local' + path,
      headers: { host: 'preview.local', 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : null,
      isBase64Encoded: false
    }, {});
    (async () => {
      assert.equal((await request('GET', '/api/health')).statusCode, 503);
      assert.equal((await request('GET', '/api/login-challenge')).statusCode, 503);
      assert.equal((await request('POST', '/api/register', { name: 'Test', email: 'test@example.test', password: 'pass123' })).statusCode, 503);
      assert.equal((await request('POST', '/api/login', { email: 'test@example.test', password: 'pass123' })).statusCode, 503);
      const post = await request('POST', '/api/post', { type: 'community', title: 'Must not be ephemeral' });
      assert.equal(post.statusCode, 503);
      assert.match(JSON.parse(post.body).error, /persistent storage/i);
      const fulfill = await request('POST', '/api/jobs/123/fulfill');
      assert.equal(fulfill.statusCode, 503);
      assert.equal((await request('POST', '/api/help', { question: 'Help' })).statusCode, 200);
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `;
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    NETLIFY: 'true',
    NETLIFY_DEV: 'false',
    USE_IN_MEMORY: 'true',
    MONGODB_URI: '',
    CAPTCHA_SECRET: ''
  };
  execFileSync(process.execPath, ['-e', childScript], { env, stdio: 'pipe' });
});
