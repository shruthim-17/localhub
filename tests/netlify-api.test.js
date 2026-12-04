const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');

process.env.NODE_ENV = 'test';
process.env.NETLIFY = 'false';
process.env.USE_IN_MEMORY = 'true';
process.env.CAPTCHA_SECRET = 'local-test-only-secret';

const { handler } = require('../netlify/functions/api');

function request(method, path, body, rawUrlPath = path) {
  return handler({
    httpMethod: method,
    path,
    rawPath: path,
    rawUrl: 'https://preview.local' + rawUrlPath,
    headers: { host: 'preview.local', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : null,
    isBase64Encoded: false
  }, {});
}

test('Netlify handler serves health, verification, account, and help routes', async () => {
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
