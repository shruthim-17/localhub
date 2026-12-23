const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const nodemailer = require('nodemailer');

process.env.NODE_ENV = 'test';
process.env.NETLIFY = 'false';
process.env.NETLIFY_DEV = 'true';
process.env.URL = '';
process.env.SITE_ID = '';
process.env.USE_IN_MEMORY = 'true';
process.env.CAPTCHA_SECRET = 'local-test-only-secret';
process.env.EMAIL_USER = '';
process.env.EMAIL_APP_PASSWORD = '';
process.env.ADMIN_ACCESS_KEY = '';

const { sendFreeEmail } = require('../server');
const { handler } = require('../netlify/functions/api');

function request(method, path, body, rawUrlPath = path, extraHeaders = {}) {
  const url = new URL(rawUrlPath, 'https://preview.local');
  return handler({
    httpMethod: method,
    path,
    rawPath: path,
    rawUrl: url.toString(),
    queryStringParameters: Object.fromEntries(url.searchParams),
    headers: { host: 'preview.local', 'content-type': 'application/json', ...extraHeaders },
    body: body ? JSON.stringify(body) : null,
    isBase64Encoded: false
  }, {});
}

test('Netlify handler links new listings and fulfilled jobs to profile history', async () => {
  assert.deepEqual(await sendFreeEmail({
    to: 'recipient@example.test',
    subject: 'Test',
    text: 'Not delivered'
  }), { sent: false, reason: 'not_configured' });

  const preflight = await request(
    'OPTIONS',
    '/.netlify/functions/api/health',
    null,
    '/api/health',
    { origin: 'capacitor://localhost' }
  );
  assert.equal(preflight.statusCode, 204);
  assert.equal(preflight.headers['access-control-allow-origin'], 'capacitor://localhost');
  assert.match(preflight.headers['access-control-allow-methods'], /PATCH/);
  assert.match(preflight.headers['access-control-allow-headers'], /x-admin-key/i);

  const health = await request('GET', '/.netlify/functions/api/health', null, '/api/health');
  assert.equal(health.statusCode, 200);
  assert.equal(JSON.parse(health.body).database, 'in-memory');
  assert.equal(JSON.parse(health.body).emailOtpEnabled, Boolean(process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD));

  const getChallenge = async () => JSON.parse((await request('GET', '/.netlify/functions/api/login-challenge', null, '/api/login-challenge')).body);
  const initialStats = JSON.parse((await request('GET', '/.netlify/functions/api/stats', null, '/api/stats')).body);
  assert.deepEqual({
    totalUsers: initialStats.totalUsers,
    activeMembers: initialStats.activeMembers,
    activeJobs: initialStats.activeJobs,
    activeServices: initialStats.activeServices,
    totalPosts: initialStats.totalPosts,
    avgRating: initialStats.avgRating
  }, { totalUsers: 0, activeMembers: 0, activeJobs: 0, activeServices: 0, totalPosts: 0, avgRating: null });
  assert.deepEqual(initialStats.categories.jobs, []);
  assert.deepEqual(initialStats.categories.services, []);
  assert.deepEqual(initialStats.categories.posts, []);
  assert.deepEqual(initialStats.locations, []);

  const firstChallenge = await getChallenge();
  const refreshedChallenge = await getChallenge();
  assert.match(firstChallenge.code, /^[A-Z2-9]{6}$/);
  assert.match(refreshedChallenge.code, /^[A-Z2-9]{6}$/);

  const account = {
    name: 'Preview Tester',
    email: 'preview-test-' + Date.now() + '@example.test',
    password: 'pass123',
    termsAccepted: true,
    location: 'Kukatpally, Hyderabad',
    challengeId: refreshedChallenge.challengeId,
    challengeAnswer: refreshedChallenge.code
  };
  const termsRejected = await request('POST', '/.netlify/functions/api/register', {
    ...account,
    termsAccepted: false
  }, '/api/register');
  assert.equal(termsRejected.statusCode, 400, termsRejected.body);
  assert.match(JSON.parse(termsRejected.body).error, /accept the Terms of Service and Privacy Policy/i);
  const registration = await request('POST', '/.netlify/functions/api/register', account, '/api/register');
  assert.equal(registration.statusCode, 200, registration.body);
  const registeredUser = JSON.parse(registration.body).user;
  assert.equal(registeredUser.trustScore, null);
  assert.equal(registeredUser.ratingCount, 0);
  assert.equal(registeredUser.language, 'en-US');
  assert.equal(registeredUser.voiceEnabled, false);
  assert.equal(registeredUser.tourCompleted, false);
  assert.equal(registeredUser.verified, false);
  assert.equal(registeredUser.emailVerified, false);
  assert.equal(registeredUser.phoneVerified, false);
  assert.equal(registeredUser.location, account.location);
  assert.ok(registeredUser.termsAcceptedAt);
  assert.ok(Number.isFinite(Date.parse(registeredUser.termsAcceptedAt)));

  const applicantAccount = {
    name: 'Preview Applicant',
    email: 'preview-applicant-' + Date.now() + '@example.test',
    password: 'pass123'
  };
  const applicantChallenge = await getChallenge();
  const applicantRegistration = await request('POST', '/.netlify/functions/api/register', {
    ...applicantAccount,
    termsAccepted: true,
    challengeId: applicantChallenge.challengeId,
    challengeAnswer: applicantChallenge.code
  }, '/api/register');
  assert.equal(applicantRegistration.statusCode, 200, applicantRegistration.body);
  assert.equal(JSON.parse(applicantRegistration.body).user.verified, false);
  assert.equal(JSON.parse(applicantRegistration.body).user.location, '');

  const loginChallenge = await getChallenge();
  const loginWithoutTerms = await request('POST', '/.netlify/functions/api/login', {
    email: account.email,
    password: account.password,
    termsAccepted: false,
    challengeId: loginChallenge.challengeId,
    challengeAnswer: loginChallenge.code
  }, '/api/login');
  assert.equal(loginWithoutTerms.statusCode, 400, loginWithoutTerms.body);
  assert.match(JSON.parse(loginWithoutTerms.body).error, /accept the Terms of Service and Privacy Policy/i);

  const login = await request('POST', '/.netlify/functions/api/login', {
    email: account.email,
    password: account.password,
    termsAccepted: true,
    challengeId: loginChallenge.challengeId,
    challengeAnswer: loginChallenge.code
  }, '/api/login');
  assert.equal(login.statusCode, 200, login.body);
  const loggedInUser = JSON.parse(login.body).user;
  assert.equal(loggedInUser.voiceEnabled, false);
  assert.ok(Number.isFinite(Date.parse(loggedInUser.termsAcceptedAt)));
  assert.ok(Date.parse(loggedInUser.termsAcceptedAt) >= Date.parse(registeredUser.termsAcceptedAt));

  const heartbeatStartedAt = Date.now();
  const heartbeat = await request('POST', '/.netlify/functions/api/user/heartbeat', {
    email: account.email
  }, '/api/user/heartbeat');
  assert.equal(heartbeat.statusCode, 200, heartbeat.body);
  const heartbeatUser = JSON.parse(heartbeat.body).user;
  assert.ok(Date.parse(heartbeatUser.lastLoginAt) >= heartbeatStartedAt);
  assert.ok(Date.parse(heartbeatUser.lastLoginAt) <= Date.now());

  const missingEmailConfiguration = await request('POST', '/.netlify/functions/api/auth/send-email-otp', {
    email: account.email,
    purpose: 'reset'
  }, '/api/auth/send-email-otp');
  assert.equal(missingEmailConfiguration.statusCode, 503);
  assert.equal(
    JSON.parse(missingEmailConfiguration.body).error,
    'Email OTP is not configured yet. Please contact Support/Admin for a 1-time reset code.'
  );

  const originalCreateTransport = nodemailer.createTransport;
  const originalEmailUser = process.env.EMAIL_USER;
  const originalAppPassword = process.env.EMAIL_APP_PASSWORD;
  let deliveredOtpEmail;
  process.env.EMAIL_USER = 'smtp-test@example.test';
  process.env.EMAIL_APP_PASSWORD = 'test-app-password';
  nodemailer.createTransport = () => ({
    sendMail: async message => {
      deliveredOtpEmail = message;
      return { messageId: 'test-message' };
    }
  });
  try {
    const sendVerifyCode = await request('POST', '/.netlify/functions/api/auth/send-email-otp', {
      email: account.email,
      purpose: 'verify'
    }, '/api/auth/send-email-otp');
    assert.equal(sendVerifyCode.statusCode, 200, sendVerifyCode.body);
    const verifyCode = deliveredOtpEmail.text.match(/code is (\d{6})/)[1];
    const verifyEmail = await request('POST', '/.netlify/functions/api/auth/verify-email-otp', {
      email: account.email,
      purpose: 'verify',
      otp: verifyCode
    }, '/api/auth/verify-email-otp');
    assert.equal(verifyEmail.statusCode, 200, verifyEmail.body);
    assert.equal(JSON.parse(verifyEmail.body).user.verified, true);
    assert.equal(JSON.parse(verifyEmail.body).user.emailVerified, true);
    assert.equal(JSON.parse(verifyEmail.body).user.phoneVerified, false);

    const sendResetCode = await request('POST', '/.netlify/functions/api/auth/send-email-otp', {
      email: account.email,
      purpose: 'reset'
    }, '/api/auth/send-email-otp');
    assert.equal(sendResetCode.statusCode, 200, sendResetCode.body);
    const resetCode = deliveredOtpEmail.text.match(/code is (\d{6})/)[1];
    const resetPassword = await request('POST', '/.netlify/functions/api/auth/verify-email-otp', {
      email: account.email,
      purpose: 'reset',
      otp: resetCode,
      newPassword: 'new-pass-123'
    }, '/api/auth/verify-email-otp');
    assert.equal(resetPassword.statusCode, 200, resetPassword.body);
    account.password = 'new-pass-123';
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    process.env.EMAIL_USER = originalEmailUser;
    process.env.EMAIL_APP_PASSWORD = originalAppPassword;
  }

  const resetLoginChallenge = await getChallenge();
  const resetLogin = await request('POST', '/.netlify/functions/api/login', {
    email: account.email,
    password: account.password,
    termsAccepted: true,
    challengeId: resetLoginChallenge.challengeId,
    challengeAnswer: resetLoginChallenge.code
  }, '/api/login');
  assert.equal(resetLogin.statusCode, 200, resetLogin.body);

  const jobTitle = 'Preview Job ' + Date.now();
  const job = await request('POST', '/.netlify/functions/api/post', {
    type: 'job',
    title: jobTitle,
    category: 'Live Category Filter',
    salary: '500/hr',
    date: '2026-12-24',
    time: '09:30',
    contactName: account.name,
    email: account.email.toUpperCase(),
    phone: '+1 (555) 010-0200',
    location: 'Hyderabad, Telangana'
  }, '/api/post');
  assert.equal(job.statusCode, 200, job.body);
  const jobRecord = JSON.parse(job.body).job;
  assert.equal(jobRecord.ownerEmail, account.email);
  assert.equal(jobRecord.ownerPhone, '+15550100200');
  assert.equal(jobRecord.date, '2026-12-24');
  assert.equal(jobRecord.time, '09:30');
  assert.equal(jobRecord.timing, '2026-12-24 · 09:30');
  assert.equal(jobRecord.city, 'Hyderabad');
  assert.equal(jobRecord.state, 'Telangana');
  const categorySearch = await request(
    'GET',
    '/.netlify/functions/api/jobs?q=Live%20Category%20Filter',
    null,
    '/api/jobs?q=Live%20Category%20Filter'
  );
  assert.equal(categorySearch.statusCode, 200, categorySearch.body);
  assert.equal(categorySearch.headers['cache-control'], 'no-store');
  assert.equal(JSON.parse(categorySearch.body).jobs[0].id, jobRecord.id);
  assert.ok(JSON.parse(categorySearch.body).categories.some(item => item.name === 'Live Category Filter'));

  const application = await request('POST', '/.netlify/functions/api/applications', {
    jobId: jobRecord.id,
    email: applicantAccount.email
  }, '/api/applications');
  assert.equal(application.statusCode, 201, application.body);
  const duplicateApplication = await request('POST', '/.netlify/functions/api/applications', {
    jobId: jobRecord.id,
    email: applicantAccount.email
  }, '/api/applications');
  assert.equal(duplicateApplication.statusCode, 409);
  const jobApplicants = await request(
    'GET',
    '/.netlify/functions/api/applications?jobId=' + jobRecord.id + '&email=' + encodeURIComponent(account.email),
    null,
    '/api/applications?jobId=' + jobRecord.id + '&email=' + encodeURIComponent(account.email)
  );
  assert.equal(jobApplicants.statusCode, 200, jobApplicants.body);
  const listedApplicant = JSON.parse(jobApplicants.body).applications[0];
  assert.equal(listedApplicant.applicantName, applicantAccount.name);
  assert.ok(listedApplicant.id);
  const privateJobApplicants = await request(
    'GET',
    '/.netlify/functions/api/applications?jobId=' + jobRecord.id + '&email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/applications?jobId=' + jobRecord.id + '&email=' + encodeURIComponent(applicantAccount.email)
  );
  assert.equal(privateJobApplicants.statusCode, 403);

  const serviceTitle = 'Preview Service ' + Date.now();
  const service = await request('POST', '/.netlify/functions/api/post', {
    type: 'service',
    title: serviceTitle,
    contactName: account.name,
    email: account.email.toUpperCase(),
    phone: '+1 (555) 010-0200',
    location: 'Hyderabad, Telangana'
  }, '/api/post');
  assert.equal(service.statusCode, 200, service.body);
  const serviceRecord = JSON.parse(service.body).service;
  assert.equal(serviceRecord.ownerEmail, account.email);
  assert.equal(serviceRecord.ownerPhone, '+15550100200');
  assert.equal(serviceRecord.time, '');
  assert.equal(serviceRecord.timing, '');

  const booking = await request('POST', '/.netlify/functions/api/bookings', {
    serviceId: serviceRecord.id,
    email: applicantAccount.email
  }, '/api/bookings');
  assert.equal(booking.statusCode, 201, booking.body);

  const communityTitle = 'Preview Community ' + Date.now();
  const community = await request('POST', '/.netlify/functions/api/post', {
    type: 'community',
    title: communityTitle,
    time: '00:00',
    contactName: account.name,
    email: account.email.toUpperCase(),
    phone: '+1 (555) 010-0200',
    location: 'Hyderabad, Telangana'
  }, '/api/post');
  assert.equal(community.statusCode, 200, community.body);
  const postRecord = JSON.parse(community.body).post;
  assert.equal(postRecord.ownerEmail, account.email);
  assert.equal(postRecord.ownerPhone, '+15550100200');
  assert.equal(postRecord.time, '');
  assert.equal(postRecord.timing, '');

  const beforeFulfillResponse = await request(
    'GET',
    '/.netlify/functions/api/user/history?email=' + encodeURIComponent(account.email),
    null,
    '/api/user/history?email=' + encodeURIComponent(account.email)
  );
  assert.equal(beforeFulfillResponse.headers['cache-control'], 'no-store');
  const beforeFulfill = JSON.parse(beforeFulfillResponse.body);
  assert.equal(beforeFulfill.jobCount, 1);
  assert.equal(beforeFulfill.activeJobCount, 1);
  assert.equal(beforeFulfill.fulfilledJobCount, 0);
  assert.equal(beforeFulfill.fulfilledJobs.length, 0);
  assert.equal(beforeFulfill.serviceCount, 1);
  assert.equal(beforeFulfill.postCount, 1);
  assert.equal(beforeFulfill.myIncomingBookings.length, 1);
  assert.equal(beforeFulfill.myServices[0].title, serviceTitle);
  assert.equal(beforeFulfill.myPosts[0].title, communityTitle);

  const phoneHistory = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/user/history?phone=' + encodeURIComponent('+1 (555) 010-0200'),
    null,
    '/api/user/history?phone=' + encodeURIComponent('+1 (555) 010-0200')
  )).body);
  assert.equal(phoneHistory.jobCount, 1);
  assert.equal(phoneHistory.serviceCount, 1);
  assert.equal(phoneHistory.postCount, 1);

  const helpful = await request('POST', '/.netlify/functions/api/posts/' + postRecord.id + '/helpful', {
    email: applicantAccount.email
  }, '/api/posts/' + postRecord.id + '/helpful');
  assert.equal(helpful.statusCode, 200, helpful.body);
  assert.equal(JSON.parse(helpful.body).helpfulCount, 1);
  assert.equal(JSON.parse(helpful.body).helpful, true);
  const helpfulToggle = await request('POST', '/.netlify/functions/api/posts/' + postRecord.id + '/helpful', {
    email: applicantAccount.email
  }, '/api/posts/' + postRecord.id + '/helpful');
  assert.equal(JSON.parse(helpfulToggle.body).helpfulCount, 0);
  assert.equal(JSON.parse(helpfulToggle.body).helpful, false);

  const reply = await request('POST', '/.netlify/functions/api/posts/' + postRecord.id + '/reply', {
    email: applicantAccount.email,
    message: 'I can help with this.'
  }, '/api/posts/' + postRecord.id + '/reply');
  assert.equal(reply.statusCode, 201, reply.body);

  const feedback = await request('POST', '/.netlify/functions/api/feedback', {
    authorEmail: applicantAccount.email,
    targetEmail: account.email,
    type: 'service',
    recordId: serviceRecord.id,
    rating: 4,
    comment: 'Helpful service.'
  }, '/api/feedback');
  assert.equal(feedback.statusCode, 200, feedback.body);
  assert.equal(JSON.parse(feedback.body).trustScore, 4);
  const profileWithFeedback = await request(
    'GET',
    '/.netlify/functions/api/user/profile?email=' + encodeURIComponent(account.email),
    null,
    '/api/user/profile?email=' + encodeURIComponent(account.email)
  );
  assert.equal(profileWithFeedback.statusCode, 200, profileWithFeedback.body);
  assert.ok(Date.parse(JSON.parse(profileWithFeedback.body).user.lastLoginAt) >= Date.now() - 5000);
  const recentFeedback = JSON.parse(profileWithFeedback.body).recentFeedbacks[0];
  assert.equal(recentFeedback.authorName, applicantAccount.name);
  assert.equal(recentFeedback.rating, 4);
  assert.equal(recentFeedback.comment, 'Helpful service.');
  assert.ok(recentFeedback.createdAt);
  const applicantFeedback = await request('POST', '/.netlify/functions/api/feedback', {
    authorEmail: account.email,
    applicationId: listedApplicant.id,
    type: 'job',
    recordId: jobRecord.id,
    rating: 5,
    comment: 'Reliable helper.'
  }, '/api/feedback');
  assert.equal(applicantFeedback.statusCode, 200, applicantFeedback.body);
  const duplicateFeedback = await request('POST', '/.netlify/functions/api/feedback', {
    authorEmail: applicantAccount.email,
    targetEmail: account.email,
    type: 'service',
    recordId: serviceRecord.id,
    rating: 5
  }, '/api/feedback');
  assert.equal(duplicateFeedback.statusCode, 409);

  const profileUpdate = await request('PATCH', '/.netlify/functions/api/user/profile', {
    email: account.email,
    phone: '+919876543210',
    location: 'Secunderabad, Telangana',
    area: 'Marredpally',
    city: 'Secunderabad',
    state: 'Telangana',
    language: 'hi-IN',
    voiceEnabled: false,
    tourCompleted: true,
    workerAvailable: true,
    experience: 'Five years local trade experience',
    skills: 'Plumbing, fixture repair',
    bio: 'Local independent professional.'
  }, '/api/user/profile');
  assert.equal(profileUpdate.statusCode, 200, profileUpdate.body);
  const updatedProfile = JSON.parse(profileUpdate.body).user;
  assert.equal(updatedProfile.phone, '+919876543210');
  assert.equal(updatedProfile.location, 'Secunderabad, Telangana');
  assert.equal(updatedProfile.area, 'Marredpally');
  assert.equal(updatedProfile.city, 'Secunderabad');
  assert.equal(updatedProfile.state, 'Telangana');
  assert.equal(updatedProfile.language, 'hi-IN');
  assert.equal(updatedProfile.voiceEnabled, false);
  assert.equal(updatedProfile.tourCompleted, true);
  assert.equal(updatedProfile.workerAvailable, true);
  assert.equal(updatedProfile.experience, 'Five years local trade experience');
  assert.equal(updatedProfile.skills, 'Plumbing, fixture repair');
  assert.equal(updatedProfile.bio, 'Local independent professional.');
  const invalidTourCompleted = await request('PATCH', '/.netlify/functions/api/user/profile', {
    email: account.email,
    tourCompleted: 'true'
  }, '/api/user/profile');
  assert.equal(invalidTourCompleted.statusCode, 400);
  const availabilityOff = await request('PATCH', '/.netlify/functions/api/user/profile', {
    email: account.email,
    workerAvailable: false
  }, '/api/user/profile');
  assert.equal(availabilityOff.statusCode, 200, availabilityOff.body);
  assert.equal(JSON.parse(availabilityOff.body).user.workerAvailable, false);

  const adminHeaders = { 'x-admin-key': 'karyamitra-admin-dev' };
  const proofImage = 'data:image/jpeg;base64,' + Buffer.from('small test photo').toString('base64');
  const uploadedProof = await request('POST', '/.netlify/functions/api/user/proofs', {
    email: account.email,
    kind: 'shopfront',
    caption: 'Workshop entrance',
    location: 'Hyderabad',
    capturedAt: new Date().toISOString(),
    imageData: proofImage
  }, '/api/user/proofs');
  assert.equal(uploadedProof.statusCode, 201, uploadedProof.body);
  const proofId = JSON.parse(uploadedProof.body).proof.id;
  assert.equal(JSON.parse(uploadedProof.body).user.verificationStatus, 'pending');
  const proofTooLarge = await request('POST', '/.netlify/functions/api/user/proofs', {
    email: account.email,
    kind: 'tools',
    capturedAt: new Date().toISOString(),
    imageData: 'data:image/jpeg;base64,' + Buffer.alloc(400 * 1024 + 1, 1).toString('base64')
  }, '/api/user/proofs');
  assert.equal(proofTooLarge.statusCode, 413);
  const liveCameraProof = await request('POST', '/.netlify/functions/api/user/proofs', {
    email: account.email,
    kind: 'tools',
    caption: 'Current tools',
    location: 'Secunderabad',
    capturedAt: new Date().toISOString(),
    captureSource: 'live_camera',
    imageData: proofImage
  }, '/api/user/proofs');
  assert.equal(liveCameraProof.statusCode, 201, liveCameraProof.body);
  const liveCameraResult = JSON.parse(liveCameraProof.body);
  assert.equal(liveCameraResult.proof.captureSource, 'live_camera');
  assert.equal(liveCameraResult.user.verificationStatus, 'verified');
  const adminProofApproval = await request('PATCH', '/.netlify/functions/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', {
    action: 'approve'
  }, '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', adminHeaders);
  assert.equal(adminProofApproval.statusCode, 200, adminProofApproval.body);
  assert.equal(JSON.parse(adminProofApproval.body).user.verificationStatus, 'verified');
  const adminProofRejection = await request('PATCH', '/.netlify/functions/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', {
    action: 'reject'
  }, '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', adminHeaders);
  assert.equal(adminProofRejection.statusCode, 200, adminProofRejection.body);
  assert.equal(JSON.parse(adminProofRejection.body).user.verificationStatus, 'none');
  const adminProofReapproval = await request('PATCH', '/.netlify/functions/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', {
    action: 'approve'
  }, '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', adminHeaders);
  assert.equal(adminProofReapproval.statusCode, 200, adminProofReapproval.body);
  assert.equal(JSON.parse(adminProofReapproval.body).user.verificationStatus, 'verified');
  const publicProofs = await request(
    'GET',
    '/.netlify/functions/api/listings/owner-proofs?email=' + encodeURIComponent(account.email),
    null,
    '/api/listings/owner-proofs?email=' + encodeURIComponent(account.email)
  );
  assert.equal(publicProofs.statusCode, 200, publicProofs.body);
  assert.equal(JSON.parse(publicProofs.body).intro.proofs.find(item => item.id === proofId).id, proofId);
  assert.equal(JSON.parse(publicProofs.body).intro.proofs.find(item => item.captureSource === 'live_camera').id, liveCameraResult.proof.id);
  assert.equal(JSON.parse(publicProofs.body).intro.bio, 'Local independent professional.');
  const serviceWithProof = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/services',
    null,
    '/api/services'
  )).body).services.find(item => item.id === serviceRecord.id);
  assert.equal(serviceWithProof.ownerVerificationStatus, 'verified');
  assert.equal(serviceWithProof.ownerProofCount, 2);
  assert.equal(serviceWithProof.ownerProofs[0].id, proofId);

  const reportResponse = await request('POST', '/.netlify/functions/api/reports', {
    targetType: 'job',
    targetId: String(jobRecord.id),
    targetEmail: account.email,
    reporterEmail: applicantAccount.email,
    reason: 'Misleading listing',
    details: 'Please verify the details.'
  }, '/api/reports');
  assert.equal(reportResponse.statusCode, 201, reportResponse.body);
  const submittedReport = JSON.parse(reportResponse.body).report;
  const adminReportList = await request('GET', '/.netlify/functions/api/admin/reports', null, '/api/admin/reports', adminHeaders);
  assert.equal(adminReportList.statusCode, 200, adminReportList.body);
  assert.ok(JSON.parse(adminReportList.body).reports.some(report => report.id === submittedReport.id));
  const resolvedReport = await request('PATCH', '/.netlify/functions/api/admin/reports/' + submittedReport.id, {
    status: 'resolved'
  }, '/api/admin/reports/' + submittedReport.id, adminHeaders);
  assert.equal(resolvedReport.statusCode, 200, resolvedReport.body);
  assert.equal(JSON.parse(resolvedReport.body).report.status, 'resolved');

  const resetCodePath = '/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/reset-code';
  const unauthorizedResetCode = await request(
    'POST',
    '/.netlify/functions/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/reset-code',
    null,
    resetCodePath
  );
  assert.equal(unauthorizedResetCode.statusCode, 401);
  const generatedResetCode = await request(
    'POST',
    '/.netlify/functions/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/reset-code',
    null,
    resetCodePath,
    adminHeaders
  );
  assert.equal(generatedResetCode.statusCode, 200, generatedResetCode.body);
  const resetCodeData = JSON.parse(generatedResetCode.body);
  assert.equal(resetCodeData.email, applicantAccount.email);
  assert.match(resetCodeData.resetCode, /^\d{6}$/);
  assert.ok(new Date(resetCodeData.expiresAt).getTime() > Date.now());
  assert.ok(new Date(resetCodeData.expiresAt).getTime() <= Date.now() + 15 * 60 * 1000);
  const adminCodePasswordReset = await request('POST', '/.netlify/functions/api/auth/verify-email-otp', {
    email: applicantAccount.email,
    purpose: 'reset',
    otp: resetCodeData.resetCode,
    newPassword: 'admin-reset-pass-123'
  }, '/api/auth/verify-email-otp');
  assert.equal(adminCodePasswordReset.statusCode, 200, adminCodePasswordReset.body);
  const reusedResetCode = await request('POST', '/.netlify/functions/api/auth/verify-email-otp', {
    email: applicantAccount.email,
    purpose: 'reset',
    otp: resetCodeData.resetCode,
    newPassword: 'another-reset-pass-123'
  }, '/api/auth/verify-email-otp');
  assert.equal(reusedResetCode.statusCode, 400);
  applicantAccount.password = 'admin-reset-pass-123';
  const applicantLoginChallenge = await getChallenge();
  const applicantLogin = await request('POST', '/.netlify/functions/api/login', {
    email: applicantAccount.email,
    password: applicantAccount.password,
    termsAccepted: true,
    challengeId: applicantLoginChallenge.challengeId,
    challengeAnswer: applicantLoginChallenge.code
  }, '/api/login');
  assert.equal(applicantLogin.statusCode, 200, applicantLogin.body);

  const phoneVerificationWithoutNumber = await request(
    'PATCH',
    '/.netlify/functions/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/verify-phone',
    { phoneVerified: true },
    '/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/verify-phone',
    adminHeaders
  );
  assert.equal(phoneVerificationWithoutNumber.statusCode, 409);
  const unauthorizedPhoneVerification = await request(
    'PATCH',
    '/.netlify/functions/api/admin/users/' + encodeURIComponent(account.email) + '/verify-phone',
    { phoneVerified: true },
    '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-phone'
  );
  assert.equal(unauthorizedPhoneVerification.statusCode, 401);
  const phoneVerification = await request(
    'PATCH',
    '/.netlify/functions/api/admin/users/' + encodeURIComponent(account.email) + '/verify-phone',
    { phoneVerified: true },
    '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-phone',
    adminHeaders
  );
  assert.equal(phoneVerification.statusCode, 200, phoneVerification.body);
  assert.equal(JSON.parse(phoneVerification.body).user.phoneVerified, true);
  assert.equal(JSON.parse(phoneVerification.body).user.verified, true);
  const verifiedServiceListing = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/services',
    null,
    '/api/services'
  )).body);
  const verifiedJobListing = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/jobs',
    null,
    '/api/jobs'
  )).body);
  const verifiedCommunityListing = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/posts',
    null,
    '/api/posts'
  )).body);
  assert.equal(verifiedServiceListing.services.find(item => item.id === serviceRecord.id).ownerPhoneVerified, true);
  assert.equal(verifiedJobListing.jobs.find(item => item.id === jobRecord.id).ownerPhoneVerified, true);
  assert.equal(verifiedCommunityListing.posts.find(item => item.id === postRecord.id).ownerPhoneVerified, true);

  const fulfill = await request(
    'POST',
    '/.netlify/functions/api/jobs/' + jobRecord.id + '/fulfill',
    null,
    '/api/jobs/' + jobRecord.id + '/fulfill'
  );
  assert.equal(fulfill.statusCode, 200, fulfill.body);

  const supportHistory = [
    { role: 'user', text: 'How do I update my profile?' },
    { role: 'assistant', text: 'Open your profile to edit it.' },
    ...Array.from({ length: 99 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      text: 'Transcript turn ' + index
    }))
  ];
  const support = await request('POST', '/.netlify/functions/api/support/request', {
    email: applicantAccount.email,
    name: 'Preview Applicant',
    language: 'en-US',
    issue: 'Test support persistence.',
    chatHistory: supportHistory
  }, '/api/support/request');
  assert.equal(support.statusCode, 200, support.body);
  const supportResult = JSON.parse(support.body);
  const supportRequestId = supportResult.requestId;
  assert.ok(supportRequestId);
  assert.equal(supportResult.ticketNumber, 'KM-' + String(supportRequestId).slice(-6));

  const unauthorizedAdmin = await request('GET', '/.netlify/functions/api/admin/support/requests', null, '/api/admin/support/requests');
  assert.equal(unauthorizedAdmin.statusCode, 401);
  const unauthorizedOverview = await request('GET', '/.netlify/functions/api/admin/overview', null, '/api/admin/overview');
  assert.equal(unauthorizedOverview.statusCode, 401);
  const adminAssignment = await request('PATCH', '/.netlify/functions/api/admin/support/requests/' + supportRequestId, {
    status: 'assigned',
    assignedAgent: 'Preview Agent',
    senderName: 'Preview Agent',
    message: 'We are looking into this.'
  }, '/api/admin/support/requests/' + supportRequestId, adminHeaders);
  assert.equal(adminAssignment.statusCode, 200, adminAssignment.body);
  const assignedTicket = JSON.parse(adminAssignment.body).request;
  assert.equal(assignedTicket.status, 'assigned');
  assert.equal(assignedTicket.assignedAgent, 'Preview Agent');
  assert.equal(assignedTicket.replies[0].senderRole, 'agent');
  const userTicketList = await request(
    'GET',
    '/.netlify/functions/api/support/my-requests?email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/support/my-requests?email=' + encodeURIComponent(applicantAccount.email)
  );
  assert.equal(JSON.parse(userTicketList.body).requests[0].assignedAgent, 'Preview Agent');
  const listedUserTicket = JSON.parse(userTicketList.body).requests.find(item => item.id === supportRequestId);
  assert.deepEqual(listedUserTicket.chatHistory, supportHistory);
  assert.equal(listedUserTicket.replies.length, 1);
  const userTicketReply = await request('POST', '/.netlify/functions/api/support/requests/' + supportRequestId + '/reply', {
    email: applicantAccount.email,
    name: applicantAccount.name,
    message: 'Thank you for the update.'
  }, '/api/support/requests/' + supportRequestId + '/reply');
  assert.equal(userTicketReply.statusCode, 201, userTicketReply.body);
  const ticketLookup = await request(
    'GET',
    '/.netlify/functions/api/support/ticket/' + supportResult.ticketNumber.toLowerCase(),
    null,
    '/api/support/ticket/' + supportResult.ticketNumber.toLowerCase()
  );
  assert.equal(ticketLookup.statusCode, 200, ticketLookup.body);
  assert.equal(ticketLookup.headers['cache-control'], 'no-store');
  const lookedUpTicket = JSON.parse(ticketLookup.body).ticket;
  assert.equal(lookedUpTicket.ticketNumber, supportResult.ticketNumber);
  assert.equal(lookedUpTicket.assignedAgent, 'Preview Agent');
  assert.equal(lookedUpTicket.replies.length, 2);
  assert.deepEqual(lookedUpTicket.chatHistory, supportHistory);
  assert.equal(Object.hasOwn(lookedUpTicket, 'email'), false);
  const actualNow = Date.now;
  Date.now = () => actualNow() + 24 * 60 * 60 * 1000 + 1;
  try {
    const expiredTicketReply = await request('POST', '/.netlify/functions/api/support/requests/' + supportRequestId + '/reply', {
      email: applicantAccount.email,
      message: 'This reply should be rejected.'
    }, '/api/support/requests/' + supportRequestId + '/reply');
    assert.equal(expiredTicketReply.statusCode, 400, expiredTicketReply.body);
    assert.equal(JSON.parse(expiredTicketReply.body).error, 'This support chat is closed. Please start a fresh Help chat for new issues.');
  } finally {
    Date.now = actualNow;
  }
  const resolvedTicket = await request('PATCH', '/.netlify/functions/api/admin/support/requests/' + supportResult.ticketNumber, {
    status: 'resolved'
  }, '/api/admin/support/requests/' + supportResult.ticketNumber, adminHeaders);
  assert.equal(resolvedTicket.statusCode, 200, resolvedTicket.body);
  const resolvedTicketRecord = JSON.parse(resolvedTicket.body).request;
  assert.equal(resolvedTicketRecord.status, 'resolved');
  assert.ok(resolvedTicketRecord.updatedAt);
  const resolvedTicketReply = await request('POST', '/.netlify/functions/api/support/requests/' + supportRequestId + '/reply', {
    email: applicantAccount.email,
    message: 'This resolved reply should be rejected.'
  }, '/api/support/requests/' + supportRequestId + '/reply');
  assert.equal(resolvedTicketReply.statusCode, 400, resolvedTicketReply.body);
  assert.equal(JSON.parse(resolvedTicketReply.body).error, 'This support chat is closed. Please start a fresh Help chat for new issues.');
  const adminTicketList = await request(
    'GET',
    '/.netlify/functions/api/admin/support/requests',
    null,
    '/api/admin/support/requests',
    adminHeaders
  );
  assert.equal(adminTicketList.statusCode, 200, adminTicketList.body);
  assert.equal(adminTicketList.headers['cache-control'], 'no-store');
  const resolvedListedTicket = JSON.parse(adminTicketList.body).requests.find(item => item.id === supportRequestId);
  assert.equal(resolvedListedTicket.status, 'resolved');
  assert.equal(resolvedListedTicket.replies.length, 2);

  const firstDirectMessage = await request('POST', '/.netlify/functions/api/messages', {
    listingType: 'service',
    listingId: serviceRecord.id,
    senderEmail: applicantAccount.email,
    senderName: applicantAccount.name,
    text: 'Is this service available?'
  }, '/api/messages');
  assert.equal(firstDirectMessage.statusCode, 201, firstDirectMessage.body);
  const conversation = JSON.parse(firstDirectMessage.body).message;
  assert.equal(conversation.threadId, 'service:' + serviceRecord.id + ':' + applicantAccount.email);
  const ownerInbox = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/messages/threads?email=' + encodeURIComponent(account.email),
    null,
    '/api/messages/threads?email=' + encodeURIComponent(account.email)
  )).body);
  assert.equal(ownerInbox.totalUnread, 1);
  assert.equal(ownerInbox.threads[0].unreadCount, 1);
  const ownerThread = await request(
    'GET',
    '/.netlify/functions/api/messages/thread?threadId=' + encodeURIComponent(conversation.threadId) + '&viewerEmail=' + encodeURIComponent(account.email),
    null,
    '/api/messages/thread?threadId=' + encodeURIComponent(conversation.threadId) + '&viewerEmail=' + encodeURIComponent(account.email)
  );
  assert.equal(ownerThread.statusCode, 200, ownerThread.body);
  assert.equal(ownerThread.headers['cache-control'], 'no-store');
  assert.equal(JSON.parse(ownerThread.body).messages[0].text, 'Is this service available?');
  const clearedOwnerInbox = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/messages/threads?email=' + encodeURIComponent(account.email),
    null,
    '/api/messages/threads?email=' + encodeURIComponent(account.email)
  )).body);
  assert.equal(clearedOwnerInbox.totalUnread, 0);
  const ownerMessage = await request('POST', '/.netlify/functions/api/messages', {
    listingType: 'service',
    listingId: serviceRecord.id,
    threadId: conversation.threadId,
    senderEmail: account.email,
    senderName: account.name,
    text: 'Yes, it is available.'
  }, '/api/messages');
  assert.equal(ownerMessage.statusCode, 201, ownerMessage.body);
  const participantInbox = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/messages/threads?email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/messages/threads?email=' + encodeURIComponent(applicantAccount.email)
  )).body);
  assert.equal(participantInbox.totalUnread, 1);
  assert.equal(participantInbox.threads[0].lastMessage.text, 'Yes, it is available.');
  const clearedNotifications = await request('POST', '/.netlify/functions/api/notifications/clear', {
    email: applicantAccount.email
  }, '/api/notifications/clear');
  assert.equal(clearedNotifications.statusCode, 200, clearedNotifications.body);
  const clearedNotificationsResult = JSON.parse(clearedNotifications.body);
  assert.match(clearedNotificationsResult.notificationsClearedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(clearedNotificationsResult.user.notificationsClearedAt, clearedNotificationsResult.notificationsClearedAt);
  const participantInboxAfterClear = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/messages/threads?email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/messages/threads?email=' + encodeURIComponent(applicantAccount.email)
  )).body);
  assert.equal(participantInboxAfterClear.totalUnread, 0);
  assert.ok(participantInboxAfterClear.notificationsClearedAt);
  const messageAfterClear = await request('POST', '/.netlify/functions/api/messages', {
    listingType: 'service',
    listingId: serviceRecord.id,
    threadId: conversation.threadId,
    senderEmail: account.email,
    senderName: account.name,
    text: 'A new message after notification clear.'
  }, '/api/messages');
  assert.equal(messageAfterClear.statusCode, 201, messageAfterClear.body);
  const participantInboxAfterNewMessage = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/messages/threads?email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/messages/threads?email=' + encodeURIComponent(applicantAccount.email)
  )).body);
  assert.equal(participantInboxAfterNewMessage.totalUnread, 1);
  const ownerMessageId = JSON.parse(ownerMessage.body).message.id;
  const unauthorizedMessageDelete = await request('DELETE', '/.netlify/functions/api/messages/' + ownerMessageId, {
    senderEmail: applicantAccount.email
  }, '/api/messages/' + ownerMessageId);
  assert.equal(unauthorizedMessageDelete.statusCode, 404);
  const deletedOwnMessage = await request('DELETE', '/.netlify/functions/api/messages/' + ownerMessageId, {
    senderEmail: account.email
  }, '/api/messages/' + ownerMessageId);
  assert.equal(deletedOwnMessage.statusCode, 200, deletedOwnMessage.body);

  const services = JSON.parse((await request('GET', '/.netlify/functions/api/services', null, '/api/services')).body);
  assert.ok(services.services.some(item => item.title === serviceTitle));
  const posts = JSON.parse((await request('GET', '/.netlify/functions/api/posts', null, '/api/posts')).body);
  const savedPost = posts.posts.find(item => item.title === communityTitle);
  assert.ok(savedPost);
  assert.equal(savedPost.replies.length, 1);
  assert.equal(savedPost.replies[0].message, 'I can help with this.');
  assert.equal(savedPost.helpfulCount, 0);

  const bookings = JSON.parse((await request('GET', '/.netlify/functions/api/bookings?email=' + encodeURIComponent(applicantAccount.email), null, '/api/bookings?email=' + encodeURIComponent(applicantAccount.email))).body);
  assert.equal(bookings.bookings.length, 1);
  const applications = JSON.parse((await request('GET', '/.netlify/functions/api/applications?email=' + encodeURIComponent(applicantAccount.email), null, '/api/applications?email=' + encodeURIComponent(applicantAccount.email))).body);
  assert.equal(applications.applications.length, 1);

  const history = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/user/history?email=' + encodeURIComponent(account.email),
    null,
    '/api/user/history?email=' + encodeURIComponent(account.email)
  )).body);
  assert.ok(history.myServices.some(item => item.title === serviceTitle), JSON.stringify(history));
  assert.ok(history.myPosts.some(item => item.title === communityTitle), JSON.stringify(history));
  assert.equal(history.jobCount, 1, JSON.stringify(history));
  assert.equal(history.activeJobCount, 0, JSON.stringify(history));
  assert.equal(history.fulfilledJobCount, 1, JSON.stringify(history));
  assert.equal(history.activeJobs.length, 0, JSON.stringify(history));
  assert.equal(history.fulfilledJobs.length, 1, JSON.stringify(history));
  assert.equal(history.fulfilledJobs[0].title, jobTitle);
  assert.ok(history.fulfilledJobs[0].closedAt);
  assert.equal(history.serviceCount, 1, JSON.stringify(history));
  assert.equal(history.postCount, 1, JSON.stringify(history));
  assert.equal(history.bookingCount, 0, JSON.stringify(history));
  assert.equal(history.applicationCount, 0, JSON.stringify(history));
  assert.equal(history.myJobs.find(item => item.title === jobTitle).status, 'fulfilled');

  const applicantHistory = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/user/history?email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/user/history?email=' + encodeURIComponent(applicantAccount.email)
  )).body);
  assert.equal(applicantHistory.bookingCount, 1);
  assert.equal(applicantHistory.applicationCount, 1);
  assert.equal(applicantHistory.myBookings.length, 1);
  assert.equal(applicantHistory.myApplications.length, 1);
  const nameOnlyHistory = JSON.parse((await request(
    'GET',
    '/.netlify/functions/api/user/history?name=Preview',
    null,
    '/api/user/history?name=Preview'
  )).body);
  assert.equal(nameOnlyHistory.jobCount, 0);

  const finalStats = JSON.parse((await request('GET', '/.netlify/functions/api/stats', null, '/api/stats')).body);
  assert.equal(finalStats.totalUsers, 2);
  assert.equal(finalStats.activeJobs, 0);
  assert.equal(finalStats.activeServices, 1);
  assert.equal(finalStats.totalPosts, 1);
  assert.equal(finalStats.avgRating, 4.5);
  assert.ok(Array.isArray(finalStats.categories.jobs));
  assert.ok(Array.isArray(finalStats.categories.services));
  assert.ok(Array.isArray(finalStats.categories.posts));
  assert.ok(Array.isArray(finalStats.locations));

  const help = await request('POST', '/.netlify/functions/api/help', {
    question: 'How do I use Telugu voice?',
    chatId: 'recent-help-chat-test',
    email: applicantAccount.email,
    name: applicantAccount.name
  }, '/api/help');
  assert.equal(help.statusCode, 200, help.body);
  assert.equal(JSON.parse(help.body).success, true);
  const recentHelpLogs = await request(
    'GET',
    '/.netlify/functions/api/help/my-logs?email=' + encodeURIComponent(applicantAccount.email),
    null,
    '/api/help/my-logs?email=' + encodeURIComponent(applicantAccount.email)
  );
  assert.equal(recentHelpLogs.statusCode, 200, recentHelpLogs.body);
  assert.equal(recentHelpLogs.headers['cache-control'], 'no-store');
  const savedHelpLogs = JSON.parse(recentHelpLogs.body).logs;
  assert.ok(savedHelpLogs.some(log => log.chatId === 'recent-help-chat-test'));
  const savedHelpLog = savedHelpLogs.find(log => log.chatId === 'recent-help-chat-test');
  assert.equal(savedHelpLog.question, 'How do I use Telugu voice?');
  assert.equal(typeof savedHelpLog.answer, 'string');
  const overviewResponse = await request(
    'GET',
    '/.netlify/functions/api/admin/overview',
    null,
    '/api/admin/overview',
    adminHeaders
  );
  assert.equal(overviewResponse.statusCode, 200, overviewResponse.body);
  assert.equal(overviewResponse.headers['cache-control'], 'no-store');
  const overview = JSON.parse(overviewResponse.body);
  assert.equal(overview.users.length, 2);
  const overviewAccount = overview.users.find(user => user.email === account.email);
  assert.equal(overviewAccount.phoneVerified, true);
  assert.equal(overviewAccount.verificationStatus, 'verified');
  assert.equal(overviewAccount.proofCount, 2);
  assert.equal(Object.hasOwn(overviewAccount.verificationProofs[0], 'imageData'), false);
  assert.ok(overview.users.every(user => !Object.hasOwn(user, 'passwordHash')));
  assert.equal(overview.users.find(user => user.email === account.email).emailVerified, true);
  assert.equal(overview.users.find(user => user.email === account.email).phoneVerified, true);
  assert.ok(overview.jobs.some(item => item.title === jobTitle && item.owner.email === account.email));
  assert.ok(overview.services.some(item => item.title === serviceTitle));
  assert.ok(overview.posts.some(item => item.title === communityTitle));
  assert.ok(overview.helpLogs.some(log => log.question === 'How do I use Telugu voice?' && log.userEmail === applicantAccount.email));
  assert.ok(overview.supportRequests.some(ticket => ticket.id === supportRequestId
    && ticket.ticketNumber === supportResult.ticketNumber
    && ticket.status === 'resolved'
    && ticket.chatHistory.length === supportHistory.length
    && ticket.replies.length === 2));

  for (const [type, id] of [['jobs', jobRecord.id], ['services', serviceRecord.id], ['posts', postRecord.id]]) {
    const unauthorizedDelete = await request('DELETE', '/.netlify/functions/api/' + type + '/' + id, {
      ownerEmail: applicantAccount.email
    }, '/api/' + type + '/' + id);
    assert.equal(unauthorizedDelete.statusCode, 403, unauthorizedDelete.body);
    const authorizedDelete = await request('DELETE', '/.netlify/functions/api/' + type + '/' + id, {
      ownerEmail: account.email
    }, '/api/' + type + '/' + id);
    assert.equal(authorizedDelete.statusCode, 200, authorizedDelete.body);
  }

  const suspendApplicant = await request('PATCH', '/.netlify/functions/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/suspend', {
    suspended: true
  }, '/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/suspend', adminHeaders);
  assert.equal(suspendApplicant.statusCode, 200, suspendApplicant.body);
  assert.equal(JSON.parse(suspendApplicant.body).user.suspended, true);
  const suspendedLoginChallenge = await getChallenge();
  const suspendedLogin = await request('POST', '/.netlify/functions/api/login', {
    email: applicantAccount.email,
    password: applicantAccount.password,
    termsAccepted: true,
    challengeId: suspendedLoginChallenge.challengeId,
    challengeAnswer: suspendedLoginChallenge.code
  }, '/api/login');
  assert.equal(suspendedLogin.statusCode, 403, suspendedLogin.body);
  const suspendedPost = await request('POST', '/.netlify/functions/api/post', {
    type: 'community',
    title: 'Suspended account must not post',
    contactName: applicantAccount.name,
    email: applicantAccount.email,
    location: 'Hyderabad'
  }, '/api/post');
  assert.equal(suspendedPost.statusCode, 403, suspendedPost.body);
  const unblockApplicant = await request('PATCH', '/.netlify/functions/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/suspend', {
    suspended: false
  }, '/api/admin/users/' + encodeURIComponent(applicantAccount.email) + '/suspend', adminHeaders);
  assert.equal(unblockApplicant.statusCode, 200, unblockApplicant.body);
  assert.equal(JSON.parse(unblockApplicant.body).user.suspended, false);

  const priorityListings = [
    { title: 'Hyperlocal Priority Area', area: 'Kukatpally', city: 'Hyderabad', state: 'Telangana', location: 'Kukatpally, Hyderabad, Telangana' },
    { title: 'Hyperlocal Priority City', area: 'Madhapur', city: 'Hyderabad', state: 'Telangana', location: 'Madhapur, Hyderabad, Telangana' },
    { title: 'Hyperlocal Priority State', area: 'Hanamkonda', city: 'Warangal', state: 'Telangana', location: 'Hanamkonda, Warangal, Telangana' },
    { title: 'Hyperlocal Priority Other', area: 'Downtown', city: 'Portland', state: 'Oregon', location: 'Downtown, Portland, Oregon' }
  ];
  for (const listing of priorityListings) {
    const created = await request('POST', '/.netlify/functions/api/post', {
      type: 'job',
      ...listing,
      category: 'Hyperlocal Priority',
      contactName: account.name,
      email: account.email,
      phone: '+1 (555) 010-0200'
    }, '/api/post');
    assert.equal(created.statusCode, 200, created.body);
  }
  const priorityResponse = await request(
    'GET',
    '/.netlify/functions/api/jobs?area=Kukatpally&city=Hyderabad&state=Telangana&q=Hyperlocal%20Priority',
    null,
    '/api/jobs?area=Kukatpally&city=Hyderabad&state=Telangana&q=Hyperlocal%20Priority'
  );
  assert.equal(priorityResponse.statusCode, 200, priorityResponse.body);
  const priorityResult = JSON.parse(priorityResponse.body);
  assert.deepEqual(priorityResult.jobs.map(item => item.title), priorityListings.map(item => item.title));
  assert.deepEqual(priorityResult.jobs.map(item => item.matchTier), ['area', 'city', 'state', undefined]);
  assert.equal(priorityResult.areaCount, 1);
  assert.equal(priorityResult.cityCount, 2);
  assert.equal(priorityResult.stateCount, 3);
  assert.equal(priorityResult.total, 4);

  const narrowedPriorityPath = '/api/jobs?area=Kukatpally&city=Hyderabad&state=Telangana&q='
    + encodeURIComponent(priorityListings[0].title);
  const narrowedPriorityResponse = await request(
    'GET',
    '/.netlify/functions/api' + narrowedPriorityPath,
    null,
    narrowedPriorityPath
  );
  assert.equal(narrowedPriorityResponse.statusCode, 200, narrowedPriorityResponse.body);
  const narrowedPriorityResult = JSON.parse(narrowedPriorityResponse.body);
  assert.equal(narrowedPriorityResult.total, 1);
  assert.equal(narrowedPriorityResult.areaCount, 1);
  assert.equal(narrowedPriorityResult.cityCount, 1);
  assert.equal(narrowedPriorityResult.stateCount, 1);

  const locationCountListings = [
    { type: 'job', endpoint: '/api/jobs', collection: 'jobs', title: 'Count Check Job' },
    { type: 'service', endpoint: '/api/services', collection: 'services', title: 'Count Check Service' },
    { type: 'community', endpoint: '/api/posts', collection: 'posts', title: 'Count Check Community' }
  ];
  const countCheckSuffix = String(Date.now());
  for (const listing of locationCountListings) {
    const title = listing.title + ' ' + countCheckSuffix;
    const created = await request('POST', '/.netlify/functions/api/post', {
      type: listing.type,
      title,
      category: 'Location Count Check',
      contactName: account.name,
      email: account.email,
      phone: '+1 (555) 010-0200',
      location: 'Kukatpally, Hyderabad, Telangana'
    }, '/api/post');
    assert.equal(created.statusCode, 200, created.body);

    const locationQuery = '?area=Kukatpally&city=Hyderabad&state=Telangana&q=' + encodeURIComponent(title);
    const listingResponse = await request(
      'GET',
      '/.netlify/functions/api' + listing.endpoint + locationQuery,
      null,
      listing.endpoint + locationQuery
    );
    assert.equal(listingResponse.statusCode, 200, listingResponse.body);
    const result = JSON.parse(listingResponse.body);
    assert.equal(result[listing.collection].length, 1);
    assert.equal(result.areaCount, 1);
    assert.equal(result.cityCount, 1);
    assert.equal(result.stateCount, 1);
  }

  const ownerKey = 'test-owner-access-key';
  const agentKey = 'test-agent-access-key';
  process.env.ADMIN_ACCESS_KEY = ownerKey;
  process.env.AGENT_ACCESS_KEY = agentKey;
  const ownerSession = await request('GET', '/api/admin/session', null, '/api/admin/session', { 'x-admin-key': ownerKey });
  assert.equal(ownerSession.statusCode, 200, ownerSession.body);
  assert.equal(JSON.parse(ownerSession.body).role, 'owner');
  const agentSession = await request('GET', '/api/admin/session', null, '/api/admin/session', { 'x-admin-key': agentKey });
  assert.equal(agentSession.statusCode, 200, agentSession.body);
  assert.equal(JSON.parse(agentSession.body).role, 'agent');
  assert.equal((await request('GET', '/api/admin/overview', null, '/api/admin/overview', { 'x-admin-key': agentKey })).statusCode, 403);
  assert.equal((await request('GET', '/api/admin/reports', null, '/api/admin/reports', { 'x-admin-key': agentKey })).statusCode, 200);
  const agentTicketList = await request('GET', '/api/admin/support/requests', null, '/api/admin/support/requests', { 'x-admin-key': agentKey });
  assert.equal(agentTicketList.statusCode, 200, agentTicketList.body);
  const agentTicketReply = await request('PATCH', '/api/admin/support/requests/' + supportRequestId, {
    message: 'Agent reply is allowed.'
  }, '/api/admin/support/requests/' + supportRequestId, { 'x-admin-key': agentKey });
  assert.equal(agentTicketReply.statusCode, 200, agentTicketReply.body);
  const repliedTicket = JSON.parse(agentTicketReply.body).request;
  assert.equal(repliedTicket.status, 'resolved');
  assert.equal(repliedTicket.replies.at(-1).message, 'Agent reply is allowed.');
  assert.equal((await request('PATCH', '/api/admin/support/requests/' + supportRequestId, {
    status: 'open'
  }, '/api/admin/support/requests/' + supportRequestId, { 'x-admin-key': agentKey })).statusCode, 403);
  assert.equal((await request('PATCH', '/api/admin/support/requests/' + supportRequestId, {
    assignedAgent: 'Agent Test'
  }, '/api/admin/support/requests/' + supportRequestId, { 'x-admin-key': agentKey })).statusCode, 403);
  assert.equal((await request('PATCH', '/api/admin/reports/1', {
    status: 'resolved'
  }, '/api/admin/reports/1', { 'x-admin-key': agentKey })).statusCode, 403);
  assert.equal((await request('DELETE', '/api/jobs/not-a-number', null, '/api/jobs/not-a-number', {
    'x-admin-key': agentKey
  })).statusCode, 403);
  const agentSuspend = await request('PATCH', '/api/admin/users/' + encodeURIComponent(account.email) + '/suspend', {
    suspended: true
  }, '/api/admin/users/' + encodeURIComponent(account.email) + '/suspend', { 'x-admin-key': agentKey });
  assert.equal(agentSuspend.statusCode, 403);
  const agentVerifyProofs = await request('PATCH', '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', {
    action: 'approve'
  }, '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-proofs', { 'x-admin-key': agentKey });
  assert.equal(agentVerifyProofs.statusCode, 403);
  const agentVerify = await request('PATCH', '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-phone', {
    phoneVerified: true
  }, '/api/admin/users/' + encodeURIComponent(account.email) + '/verify-phone', { 'x-admin-key': agentKey });
  assert.equal(agentVerify.statusCode, 403);

  const adminDeleteListings = [
    { type: 'job', endpoint: '/api/jobs' },
    { type: 'service', endpoint: '/api/services' },
    { type: 'community', endpoint: '/api/posts' }
  ];
  for (const listing of adminDeleteListings) {
    const created = await request('POST', '/.netlify/functions/api/post', {
      type: listing.type,
      title: 'Admin deletion check ' + listing.type + ' ' + Date.now(),
      contactName: account.name,
      email: account.email,
      phone: '+1 (555) 010-0200',
      location: 'Hyderabad, Telangana'
    }, '/api/post');
    assert.equal(created.statusCode, 200, created.body);
    const record = JSON.parse(created.body)[listing.type === 'community' ? 'post' : listing.type];
    const deletePath = listing.endpoint + '/' + record.id;
    const agentDelete = await request('DELETE', deletePath, { ownerEmail: account.email }, deletePath, { 'x-admin-key': agentKey });
    assert.equal(agentDelete.statusCode, 403, agentDelete.body);
    const ownerDelete = await request('DELETE', deletePath, null, deletePath, { 'x-admin-key': ownerKey });
    assert.equal(ownerDelete.statusCode, 200, ownerDelete.body);
  }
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
      assert.equal((await request('GET', '/api/admin/overview')).statusCode, 503);
      assert.equal((await request('GET', '/api/admin/support/requests')).statusCode, 503);
      assert.equal((await request('POST', '/api/help', { question: 'Help' })).statusCode, 503);
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `;
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    NETLIFY: 'false',
    NETLIFY_DEV: 'false',
    URL: 'https://karyamitra-preview.netlify.app',
    SITE_ID: 'test-site-id',
    USE_IN_MEMORY: 'true',
    MONGODB_URI: '',
    CAPTCHA_SECRET: '',
    ADMIN_ACCESS_KEY: '',
    AGENT_ACCESS_KEY: ''
  };
  execFileSync(process.execPath, ['-e', childScript], { env, stdio: 'pipe' });
});
