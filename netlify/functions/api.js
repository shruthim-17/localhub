const serverless = require('serverless-http');
const { app, initializeBackend } = require('../../server');

const expressHandler = serverless(app);
const netlifyFunctionPrefix = '/.netlify/functions/api';

function normalizeApiPath(pathname) {
  if (!pathname) return null;
  if (pathname === netlifyFunctionPrefix) return '/api';
  if (pathname.startsWith(netlifyFunctionPrefix + '/')) {
    return '/api' + pathname.slice(netlifyFunctionPrefix.length);
  }
  if (pathname === '/api' || pathname.startsWith('/api/')) return pathname;
  return null;
}

function getApiPath(event) {
  const rawUrlPath = event.rawUrl ? new URL(event.rawUrl).pathname : '';
  return normalizeApiPath(rawUrlPath)
    || normalizeApiPath(event.path)
    || '/api';
}

exports.handler = async (event, context) => {
  await initializeBackend();
  const path = getApiPath(event);
  return expressHandler({ ...event, path, rawPath: path }, context);
};
