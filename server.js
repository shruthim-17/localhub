const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { translate } = require('google-translate-api-x');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const isNetlifyRuntime = process.env.NETLIFY === 'true'
  || Boolean(process.env.URL && process.env.SITE_ID);
const isProductionDeployment = process.env.NODE_ENV === 'production'
  || (isNetlifyRuntime && process.env.NETLIFY_DEV !== 'true');

const allowedCorsOrigins = new Set([
  'https://karyamitra-preview.netlify.app',
  'https://localhost',
  'http://localhost',
  'http://127.0.0.1:3000',
  'capacitor://localhost'
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.vary('Origin');
  if (allowedCorsOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-admin-key');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use((req, res, next) => {
  if (!Buffer.isBuffer(req.body)) return next();
  if (req.is('application/x-www-form-urlencoded')) {
    req.body = Object.fromEntries(new URLSearchParams(req.body.toString('utf8')));
    return next();
  }
  if (!req.is('application/json')) return next();
  try {
    req.body = req.body.length ? JSON.parse(req.body.toString('utf8')) : {};
  } catch (error) {
    return res.status(400).json({ success: false, error: 'Invalid JSON request body.' });
  }
  next();
});
app.use(bodyParser.json({ limit: '700kb' }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

const translationCache = new Map();

app.get('/api/translate', async (req, res) => {
  const text = String(req.query.text || '').trim();
  const target = String(req.query.target || 'en').trim().toLowerCase();
  const source = String(req.query.source || 'en').trim().toLowerCase();
  if (!text || target === source) return res.json({ success: true, text });

  const cacheKey = source + '|' + target + '|' + text;
  if (translationCache.has(cacheKey)) return res.json({ success: true, text: translationCache.get(cacheKey) });

  try {
    const result = await translate(text, { from: source, to: target });
    const translated = result && result.text ? result.text : text;
    translationCache.set(cacheKey, translated);
    res.json({ success: true, text: translated });
  } catch (error) {
    console.warn('Translation unavailable:', error.message);
    res.json({ success: false, text });
  }
});

function hashPassword(password) {
  return crypto.createHash('sha256').update('karyamitra_salt_' + password).digest('hex');
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizePhone(value) {
  return String(value || '').replace(/[\s()-]/g, '').toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeEmailHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

async function sendFreeEmail({ to, subject, text, html }) {
  const emailUser = String(process.env.EMAIL_USER || '').trim();
  const appPassword = String(process.env.EMAIL_APP_PASSWORD || '').replace(/\s/g, '');
  if (!emailUser || !appPassword) return { sent: false, reason: 'not_configured' };
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: emailUser, pass: appPassword }
  });
  await transporter.sendMail({
    from: `KaryaMitra <${emailUser}>`,
    to,
    subject,
    text,
    ...(html ? { html } : {})
  });
  return { sent: true };
}

function sendEmailInBackground(to, subject, text, html) {
  if (!to || !String(process.env.EMAIL_USER || '').trim() || !String(process.env.EMAIL_APP_PASSWORD || '').trim()) return;
  sendFreeEmail({ to, subject, text, html }).then(result => {
    if (!result.sent) console.warn('Email notification skipped: Gmail SMTP is not configured.');
  }).catch(error => {
    console.error('Email notification failed:', error.message);
  });
}

function hashEmailOtp(email, purpose, otp) {
  const secret = process.env.OTP_SECRET || captchaSecret || 'karyamitra-email-otp-dev';
  return crypto.createHmac('sha256', secret).update(email + ':' + purpose + ':' + otp).digest('hex');
}

function hashesMatch(first, second) {
  const firstBuffer = Buffer.from(String(first || ''), 'hex');
  const secondBuffer = Buffer.from(String(second || ''), 'hex');
  return firstBuffer.length === secondBuffer.length && firstBuffer.length > 0
    && crypto.timingSafeEqual(firstBuffer, secondBuffer);
}

function storageUnavailable(res, operation) {
  if (!isProductionDeployment || mongoReady) return false;
  res.status(503).json({
    success: false,
    error: operation + ' is temporarily unavailable because persistent storage is not connected.'
  });
  return true;
}

// Empty in-memory stores support explicit local/test mode without demo records.
const users = [];
let jobs = [];
let services = [];
let posts = [];
const bookingRecords = [];
const applicationRecords = [];
const feedbackRecords = [];
const supportRecords = [];
const messageRecords = [];
const helpLogRecords = [];
const emailOtpRecords = [];
const reportRecords = [];
const adminAuditRecords = [];

const configuredMongoUri = process.env.MONGODB_URI;
const mongoUri = configuredMongoUri || 'mongodb://127.0.0.1:27017/karyamitra';
const useMongo = process.env.USE_IN_MEMORY !== 'true';
let mongoReady = false;
let databaseConnectionPromise = null;
const otpStore = new Map();
const captchaSecret = process.env.CAPTCHA_SECRET
  || (isProductionDeployment ? '' : 'karyamitra-captcha-secret');
const authSecretReady = !isProductionDeployment || captchaSecret.length >= 32;

function createLoginChallenge() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let index = 0; index < 6; index += 1) code += alphabet[crypto.randomInt(alphabet.length)];
  const expiresAt = Date.now() + 5 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ code, expiresAt })).toString('base64url');
  const signature = crypto.createHmac('sha256', captchaSecret).update(payload).digest('base64url');
  const challengeId = payload + '.' + signature;
  return { challengeId, code };
}

// Mongoose Schemas
const userSchema = new mongoose.Schema({
  id: Number,
  phone: String,
  name: String,
  email: { type: String, unique: true },
  passwordHash: String,
  termsAcceptedAt: Date,
  role: String,
  location: String,
  area: String,
  city: String,
  state: String,
  verified: Boolean,
  phoneVerified: Boolean,
  experience: String,
  skills: String,
  bio: String,
  verificationStatus: { type: String, enum: ['none', 'pending', 'verified'], default: 'none' },
  suspended: { type: Boolean, default: false },
  verificationProofs: [{
    id: Number,
    kind: String,
    imageData: String,
    caption: String,
    location: String,
    capturedAt: String,
    captureSource: { type: String, enum: ['live_camera', 'fallback_camera'], default: 'fallback_camera' }
  }],
  trustScore: { type: Number, default: null },
  ratingCount: { type: Number, default: 0 },
  language: { type: String, default: 'en-US' },
  voiceEnabled: { type: Boolean, default: false },
  tourCompleted: { type: Boolean, default: false },
  workerAvailable: { type: Boolean, default: false },
  lastLoginAt: Date,
  notificationsClearedAt: { type: Date, default: null },
  actions: [String],
}, { timestamps: true });

const jobSchema = new mongoose.Schema({
  id: Number,
  title: String,
  category: String,
  salary: String,
  date: String,
  time: String,
  timing: String,
  location: String,
  area: String,
  city: String,
  state: String,
  phone: String,
  contactName: String,
  ownerPhone: String,
  ownerEmail: String,
  description: String,
  distance: String,
  status: { type: String, default: 'active' }, // 'active', 'fulfilled', 'deleted'
  closedAt: String,
}, { timestamps: true });

const serviceSchema = new mongoose.Schema({
  id: Number,
  title: String,
  category: String,
  icon: String,
  price: String,
  date: String,
  time: String,
  timing: String,
  providerName: String,
  phone: String,
  ownerPhone: String,
  ownerEmail: String,
  location: String,
  area: String,
  city: String,
  state: String,
  description: String,
  rating: { type: Number, default: null },
  status: { type: String, default: 'active' }
}, { timestamps: true });

const replySchema = new mongoose.Schema({
  id: { type: String, required: true },
  authorName: { type: String, required: true },
  authorEmail: { type: String, required: true },
  message: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const postSchema = new mongoose.Schema({
  id: Number,
  type: String,
  category: String,
  title: String,
  detail: String,
  date: String,
  time: String,
  timing: String,
  contactName: String,
  phone: String,
  ownerPhone: String,
  ownerEmail: String,
  location: String,
  area: String,
  city: String,
  state: String,
  helpfulCount: { type: Number, default: 0 },
  helpfulBy: { type: [String], default: [] },
  replies: { type: [replySchema], default: [] },
}, { timestamps: true });

const bookingSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  serviceId: { type: Number, required: true },
  serviceTitle: { type: String, required: true },
  requesterEmail: { type: String, required: true, lowercase: true, trim: true },
  requesterName: { type: String, required: true },
  providerEmail: { type: String, default: '' },
  status: { type: String, default: 'requested' },
}, { timestamps: true });

const jobApplicationSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  jobId: { type: Number, required: true },
  jobTitle: { type: String, required: true },
  applicantEmail: { type: String, required: true, lowercase: true, trim: true },
  applicantName: { type: String, required: true },
  employerEmail: { type: String, default: '' },
  status: { type: String, default: 'submitted' },
}, { timestamps: true });
jobApplicationSchema.index({ jobId: 1, applicantEmail: 1 }, { unique: true });

const feedbackSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  authorEmail: { type: String, required: true, lowercase: true, trim: true },
  targetEmail: { type: String, required: true, lowercase: true, trim: true },
  type: String,
  recordId: Number,
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '' },
}, { timestamps: true });

const supportRequestSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  ticketNumber: { type: String, default: '', index: true },
  name: { type: String, required: true },
  email: { type: String, default: '' },
  language: { type: String, default: 'en-US' },
  issue: { type: String, required: true },
  chatHistory: [{
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true }
  }],
  status: { type: String, default: 'open' },
  assignedAgent: { type: String, default: '' },
  replies: [{
    id: Number,
    senderRole: String,
    senderName: String,
    message: String,
    createdAt: String
  }],
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const messageSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  threadId: { type: String, required: true, index: true },
  listingType: { type: String, required: true },
  listingId: { type: String, required: true },
  listingTitle: { type: String, required: true },
  ownerEmail: { type: String, required: true, lowercase: true, trim: true },
  ownerName: { type: String, default: '' },
  participantEmail: { type: String, required: true, lowercase: true, trim: true },
  participantName: { type: String, default: '' },
  senderEmail: { type: String, required: true, lowercase: true, trim: true },
  senderName: { type: String, default: '' },
  text: { type: String, required: true },
  readBy: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

const helpLogSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  chatId: { type: String, default: '' },
  userEmail: { type: String, default: '' },
  userName: { type: String, default: '' },
  question: { type: String, required: true },
  answer: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

const emailOtpSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  otpHash: { type: String, required: true },
  purpose: { type: String, enum: ['verify', 'reset'], required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
}, { timestamps: true });
emailOtpSchema.index({ email: 1, purpose: 1 }, { unique: true });

const reportSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  targetType: { type: String, enum: ['job', 'service', 'community', 'message'], required: true },
  targetId: { type: String, required: true },
  targetEmail: { type: String, required: true, lowercase: true, trim: true },
  reporterEmail: { type: String, required: true, lowercase: true, trim: true },
  reason: { type: String, required: true },
  details: { type: String, default: '' },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

const adminAuditLogSchema = new mongoose.Schema({
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: String, required: true },
  targetEmail: { type: String, default: '' },
  actorRole: { type: String, enum: ['owner', 'member'], required: true },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

const User = mongoose.models.KaryaMitraUser || mongoose.model('KaryaMitraUser', userSchema);
const Job = mongoose.models.KaryaMitraJob || mongoose.model('KaryaMitraJob', jobSchema);
const Service = mongoose.models.KaryaMitraService || mongoose.model('KaryaMitraService', serviceSchema);
const Post = mongoose.models.KaryaMitraPost || mongoose.model('KaryaMitraPost', postSchema);
const Booking = mongoose.models.KaryaMitraBooking || mongoose.model('KaryaMitraBooking', bookingSchema);
const JobApplication = mongoose.models.KaryaMitraJobApplication || mongoose.model('KaryaMitraJobApplication', jobApplicationSchema);
const Feedback = mongoose.models.KaryaMitraFeedback || mongoose.model('KaryaMitraFeedback', feedbackSchema);
const SupportRequest = mongoose.models.KaryaMitraSupportRequest || mongoose.model('KaryaMitraSupportRequest', supportRequestSchema);
const Message = mongoose.models.KaryaMitraMessage || mongoose.model('KaryaMitraMessage', messageSchema);
const HelpLog = mongoose.models.KaryaMitraHelpLog || mongoose.model('KaryaMitraHelpLog', helpLogSchema);
const EmailOtp = mongoose.models.KaryaMitraEmailOtp || mongoose.model('KaryaMitraEmailOtp', emailOtpSchema);
const Report = mongoose.models.KaryaMitraReport || mongoose.model('KaryaMitraReport', reportSchema);
const AdminAuditLog = mongoose.models.KaryaMitraAdminAuditLog || mongoose.model('KaryaMitraAdminAuditLog', adminAuditLogSchema);

async function connectDatabase() {
  if (!useMongo) {
    if (isProductionDeployment) console.error('Persistent MongoDB storage is required in production.');
    return false;
  }
  if (mongoReady && mongoose.connection.readyState === 1) return true;
  if (databaseConnectionPromise) return databaseConnectionPromise;
  if (isProductionDeployment && !configuredMongoUri) {
    console.error('MONGODB_URI is required in production.');
    return false;
  }

  databaseConnectionPromise = mongoose.connect(mongoUri, {
    dbName: process.env.MONGODB_DB || 'karyamitra',
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000
  }).then(() => {
    mongoReady = true;
    console.log('MongoDB connected to karyamitra.');
    return true;
  }).catch((error) => {
    mongoReady = false;
    if (isProductionDeployment) {
      console.error('MongoDB unavailable; persistent account operations are disabled:', error.message);
    } else {
      console.warn('MongoDB unavailable; using in-memory store:', error.message);
    }
    return false;
  }).finally(() => {
    databaseConnectionPromise = null;
  });
  return databaseConnectionPromise;
}

async function initializeBackend() {
  await connectDatabase();
  return { database: mongoReady ? 'connected' : isProductionDeployment ? 'unavailable' : 'in-memory' };
}

function cleanDocuments(documents) {
  return documents.map((document) => {
    const item = document.toObject ? document.toObject() : document;
    delete item._id;
    delete item.__v;
    return item;
  });
}

// Health & Ping
app.get('/api/health', (req, res) => {
  const ready = !isProductionDeployment || (mongoReady && authSecretReady);
  res.status(ready ? 200 : 503).json({
    success: ready,
    database: mongoReady ? 'connected' : isProductionDeployment ? 'unavailable' : 'in-memory',
    authMode: ready ? 'password' : 'unavailable',
    emailOtpEnabled: Boolean(process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD)
  });
});

app.get('/api/login-challenge', (req, res) => {
  if (isProductionDeployment && (!mongoReady || !authSecretReady)) {
    return res.status(503).json({ success: false, error: 'Verification is temporarily unavailable. Please try again later.' });
  }
  res.json({ success: true, ...createLoginChallenge() });
});

function consumeLoginChallenge(challengeId, challengeAnswer) {
  const parts = String(challengeId || '').split('.');
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;
  const expectedSignature = crypto.createHmac('sha256', captchaSecret).update(payload).digest('base64url');
  const receivedSignature = Buffer.from(signature);
  const expectedSignatureBuffer = Buffer.from(expectedSignature);
  if (receivedSignature.length !== expectedSignatureBuffer.length || !crypto.timingSafeEqual(receivedSignature, expectedSignatureBuffer)) {
    return false;
  }

  let challenge;
  try {
    challenge = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch (error) {
    return false;
  }

  return challenge.expiresAt >= Date.now() && String(challengeAnswer || '').trim().toUpperCase() === challenge.code;
}

// Authentication
app.post('/api/register', async (req, res) => {
  if (isProductionDeployment && (!mongoReady || !authSecretReady)) {
    return res.status(503).json({ success: false, error: 'Account service is temporarily unavailable. Please try again later.' });
  }
  const { name, email, password, challengeId, challengeAnswer } = req.body;
  const normalizedEmail = email ? email.trim().toLowerCase() : '';
  const trimmedName = name ? name.trim() : '';
  const trimmedPassword = password ? password.trim() : '';
  const location = String(req.body.location || '').trim().slice(0, 120);

  if (!trimmedName || !normalizedEmail || !trimmedPassword || trimmedPassword.length < 6) {
    return res.status(400).json({ success: false, error: 'Full name, valid email, and a password of at least 6 characters are required.' });
  }
  if (req.body.termsAccepted !== true) {
    return res.status(400).json({ success: false, error: 'You must accept the Terms of Service and Privacy Policy to create an account.' });
  }
  if (!consumeLoginChallenge(challengeId, challengeAnswer)) {
    return res.status(400).json({ success: false, error: 'Enter the current security code correctly.' });
  }

  const existingUser = mongoReady
    ? await User.findOne({ email: normalizedEmail }).lean()
    : users.find((u) => u.email === normalizedEmail);

  if (existingUser) {
    return res.status(409).json({ success: false, error: 'An account already exists for this email. Please login.' });
  }

  const newUser = {
    id: Date.now(),
    name: trimmedName,
    email: normalizedEmail,
    passwordHash: hashPassword(trimmedPassword),
    termsAcceptedAt: new Date(),
    role: 'Customer',
    location,
    verified: false,
    phoneVerified: false,
    trustScore: null,
    ratingCount: 0,
    language: 'en-US',
    voiceEnabled: false,
    tourCompleted: false,
    lastLoginAt: new Date(),
    createdAt: new Date(),
    actions: ['My Requests', 'My Jobs', 'My Posts', 'Settings'],
  };

  if (mongoReady) await User.create(newUser);
  else users.push(newUser);

  res.json({
    success: true,
    message: 'Account created successfully!',
    user: publicUser(newUser)
  });
});

app.post('/api/login', async (req, res) => {
  if (isProductionDeployment && (!mongoReady || !authSecretReady)) {
    return res.status(503).json({ success: false, error: 'Account service is temporarily unavailable. Please try again later.' });
  }
  const { email, password, challengeId, challengeAnswer } = req.body;
  const normalizedEmail = email ? email.trim().toLowerCase() : '';
  const trimmedPassword = password ? password.trim() : '';

  if (!normalizedEmail || !trimmedPassword) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }
  if (req.body.termsAccepted !== true) {
    return res.status(400).json({ success: false, error: 'You must accept the Terms of Service and Privacy Policy to log in.' });
  }

  if (!consumeLoginChallenge(challengeId, challengeAnswer)) {
    return res.status(400).json({ success: false, error: 'Enter the current security code correctly.' });
  }

  const user = mongoReady
    ? await User.findOne({ email: normalizedEmail }).lean()
    : users.find((u) => u.email === normalizedEmail);

  if (!user) {
    return res.status(404).json({ success: false, error: 'No account found with this email. Please create an account.' });
  }

  const inputHash = hashPassword(trimmedPassword);
  if (user.passwordHash && user.passwordHash !== inputHash) {
    return res.status(401).json({ success: false, error: 'Incorrect password.' });
  }
  if (user.suspended) {
    return res.status(403).json({ success: false, error: 'This account is suspended. Contact KaryaMitra support for help.' });
  }

  const lastLoginAt = new Date();
  const termsAcceptedAt = new Date();
  if (mongoReady) {
    await User.updateOne({ email: normalizedEmail }, { $set: { lastLoginAt, termsAcceptedAt } });
  } else {
    user.lastLoginAt = lastLoginAt;
    user.termsAcceptedAt = termsAcceptedAt;
  }

  res.json({
    success: true,
    message: 'Logged in successfully!',
    user: publicUser({ ...user, lastLoginAt, termsAcceptedAt })
  });
});

app.post('/api/auth/send-email-otp', async (req, res) => {
  if (storageUnavailable(res, 'Email verification')) return;
  const email = normalizeEmail(req.body.email);
  const purpose = String(req.body.purpose || '').trim().toLowerCase();
  if (!isValidEmail(email) || !['verify', 'reset'].includes(purpose)) {
    return res.status(400).json({ success: false, error: 'Enter a valid email and choose verify or reset.' });
  }
  if (!String(process.env.EMAIL_USER || '').trim() || !String(process.env.EMAIL_APP_PASSWORD || '').trim()) {
    return res.status(503).json({
      success: false,
      error: 'Email OTP is not configured yet. Please contact Support/Admin for a 1-time reset code.'
    });
  }
  const otpSecret = String(process.env.OTP_SECRET || captchaSecret || '');
  if (isProductionDeployment && otpSecret.length < 32) {
    return res.status(503).json({ success: false, error: 'Email OTP verification is not configured securely.' });
  }
  const user = mongoReady
    ? await User.findOne({ email }).select('email verified').lean()
    : users.find(item => item.email === email);
  if (!user) return res.status(404).json({ success: false, error: 'No account was found for this email.' });
  if (purpose === 'verify' && user.verified) {
    return res.status(409).json({ success: false, error: 'This email is already verified.' });
  }

  const now = Date.now();
  const previousOtp = mongoReady
    ? await EmailOtp.findOne({ email, purpose }).lean()
    : emailOtpRecords.find(item => item.email === email && item.purpose === purpose);
  if (previousOtp && now - new Date(previousOtp.createdAt || 0).getTime() < 60 * 1000) {
    return res.status(429).json({ success: false, error: 'Please wait one minute before requesting another code.' });
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpRecord = {
    email,
    purpose,
    otpHash: hashEmailOtp(email, purpose, otp),
    expiresAt: new Date(now + 10 * 60 * 1000)
  };
  if (mongoReady) {
    await EmailOtp.deleteMany({ email, purpose });
    await EmailOtp.create(otpRecord);
  } else {
    const oldIndex = emailOtpRecords.findIndex(item => item.email === email && item.purpose === purpose);
    if (oldIndex >= 0) emailOtpRecords.splice(oldIndex, 1);
    emailOtpRecords.push({ ...otpRecord, createdAt: new Date(now) });
  }

  try {
    const result = await sendFreeEmail({
      to: email,
      subject: purpose === 'reset' ? 'Reset your KaryaMitra password' : 'Verify your KaryaMitra email',
      text: `Your KaryaMitra ${purpose === 'reset' ? 'password reset' : 'email verification'} code is ${otp}. It expires in 10 minutes.`,
      html: `<p>Your KaryaMitra ${purpose === 'reset' ? 'password reset' : 'email verification'} code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:5px">${otp}</p><p>It expires in 10 minutes.</p>`
    });
    if (!result.sent) {
      if (mongoReady) await EmailOtp.deleteMany({ email, purpose });
      else {
        const index = emailOtpRecords.findIndex(item => item.email === email && item.purpose === purpose);
        if (index >= 0) emailOtpRecords.splice(index, 1);
      }
      return res.status(503).json({
        success: false,
        error: 'Email OTP is not configured yet. Please contact Support/Admin for a 1-time reset code.'
      });
    }
  } catch (error) {
    if (mongoReady) await EmailOtp.deleteMany({ email, purpose });
    else {
      const index = emailOtpRecords.findIndex(item => item.email === email && item.purpose === purpose);
      if (index >= 0) emailOtpRecords.splice(index, 1);
    }
    console.error('Email OTP delivery failed:', error.message);
    return res.status(502).json({ success: false, error: 'The verification email could not be sent. Please try again later.' });
  }
  res.json({ success: true, message: 'A 6-digit code was sent to your email. It expires in 10 minutes.' });
});

app.post('/api/auth/verify-email-otp', async (req, res) => {
  if (storageUnavailable(res, 'Email verification')) return;
  const email = normalizeEmail(req.body.email);
  const purpose = String(req.body.purpose || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();
  const newPassword = String(req.body.newPassword || '').trim();
  if (!isValidEmail(email) || !['verify', 'reset'].includes(purpose) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ success: false, error: 'Enter a valid email, purpose, and 6-digit code.' });
  }
  if (purpose === 'reset' && newPassword.length < 6) {
    return res.status(400).json({ success: false, error: 'New password must be at least 6 characters.' });
  }
  const otpRecord = mongoReady
    ? await EmailOtp.findOne({ email, purpose, expiresAt: { $gt: new Date() } }).lean()
    : emailOtpRecords.find(item => item.email === email && item.purpose === purpose && new Date(item.expiresAt).getTime() > Date.now());
  if (!otpRecord || !hashesMatch(otpRecord.otpHash, hashEmailOtp(email, purpose, otp))) {
    return res.status(400).json({ success: false, error: 'The code is invalid or expired. Request a new code and try again.' });
  }
  const user = mongoReady
    ? await User.findOne({ email }).lean()
    : users.find(item => item.email === email);
  if (!user) return res.status(404).json({ success: false, error: 'No account was found for this email.' });

  if (mongoReady) {
    const consumedOtp = await EmailOtp.findOneAndDelete({
      _id: otpRecord._id,
      email,
      purpose,
      otpHash: otpRecord.otpHash,
      expiresAt: { $gt: new Date() }
    }).lean();
    if (!consumedOtp) {
      return res.status(400).json({ success: false, error: 'The code is invalid or expired. Request a new code and try again.' });
    }
    await User.updateOne({ email }, { $set: purpose === 'verify'
      ? { verified: true }
      : { passwordHash: hashPassword(newPassword) } });
    await EmailOtp.deleteMany({ email, purpose });
  } else {
    const index = emailOtpRecords.indexOf(otpRecord);
    if (index < 0) {
      return res.status(400).json({ success: false, error: 'The code is invalid or expired. Request a new code and try again.' });
    }
    emailOtpRecords.splice(index, 1);
    if (purpose === 'verify') user.verified = true;
    else user.passwordHash = hashPassword(newPassword);
  }
  const updatedUser = purpose === 'verify'
    ? (mongoReady ? await User.findOne({ email }).lean() : user)
    : null;
  res.json({
    success: true,
    message: purpose === 'verify' ? 'Email verified successfully.' : 'Password reset successfully. You can now sign in.',
    ...(updatedUser ? { user: publicUser(updatedUser) } : {})
  });
});

function publicUser(user) {
  const lastLoginAt = user.lastLoginAt ? new Date(user.lastLoginAt) : null;
  const active = Boolean(lastLoginAt && Date.now() - lastLoginAt.getTime() <= 24 * 60 * 60 * 1000);
  return {
    id: user.id, name: user.name, email: user.email, phone: user.phone || '', location: user.location || '',
    area: user.area || '', city: user.city || '', state: user.state || '', role: user.role || 'Customer',
    emailVerified: Boolean(user.verified), verified: Boolean(user.verified || user.phoneVerified), phoneVerified: Boolean(user.phoneVerified),
    trustScore: typeof user.trustScore === 'number' ? user.trustScore : null,
    ratingCount: user.ratingCount || 0, language: user.language || 'en-US', voiceEnabled: user.voiceEnabled === true,
    tourCompleted: user.tourCompleted === true,
    workerAvailable: user.workerAvailable === true,
    termsAcceptedAt: user.termsAcceptedAt || null,
    active, lastLoginAt: user.lastLoginAt || null,
    notificationsClearedAt: user.notificationsClearedAt ? new Date(user.notificationsClearedAt).toISOString() : null,
    experience: user.experience || '', skills: user.skills || '', bio: user.bio || '',
    verificationStatus: ['none', 'pending', 'verified'].includes(user.verificationStatus) ? user.verificationStatus : 'none',
    suspended: Boolean(user.suspended),
    proofCount: Array.isArray(user.verificationProofs) ? user.verificationProofs.length : 0,
    createdAt: user.createdAt || null
  };
}

function proofMetadata(proof) {
  return {
    id: Number(proof.id),
    kind: proof.kind || 'other',
    caption: proof.caption || '',
    location: proof.location || '',
    capturedAt: proof.capturedAt || '',
    captureSource: proof.captureSource === 'live_camera' ? 'live_camera' : 'fallback_camera'
  };
}

function publicProof(proof) {
  return { ...proofMetadata(proof), imageData: proof.imageData || '' };
}

function parseLocationMeta(location) {
  const parts = String(location || '').split(',').map(part => part.trim()).filter(Boolean);
  if (parts.length >= 3) return { area: parts[0], city: parts[1], state: parts[2] };
  if (parts.length === 2) return { area: '', city: parts[0], state: parts[1] };
  return { area: '', city: parts[0] || '', state: '' };
}

function normalizeLocationPart(value, fallback = '') {
  const part = value === undefined || value === null ? fallback : String(value).trim();
  return part.slice(0, 100);
}

function listingMatchesLocationPart(listing, part) {
  const target = String(part || '').trim().toLowerCase();
  if (!target) return false;
  return [listing.area, listing.city, listing.state, listing.location]
    .some(value => String(value || '').toLowerCase().includes(target));
}

function rankListingsByLocation(listings, query) {
  const area = normalizeLocationPart(query.area);
  const city = normalizeLocationPart(query.city || query.cityName);
  const state = normalizeLocationPart(query.state);
  if (!area && !city && !state) {
    return {
      listings: listings.slice().sort((left, right) =>
        new Date(right.createdAt || 0) - new Date(left.createdAt || 0)),
      areaCount: 0,
      cityCount: 0,
      stateCount: 0
    };
  }

  const ranked = listings.map(listing => {
    const matchTier = area && listingMatchesLocationPart(listing, area)
      ? 'area'
      : city && listingMatchesLocationPart(listing, city)
        ? 'city'
        : state && listingMatchesLocationPart(listing, state)
          ? 'state'
          : '';
    return { ...listing, ...(matchTier ? { matchTier } : {}) };
  });
  const tierOrder = { area: 0, city: 1, state: 2 };
  ranked.sort((left, right) => {
    const leftTier = Object.prototype.hasOwnProperty.call(tierOrder, left.matchTier) ? tierOrder[left.matchTier] : 3;
    const rightTier = Object.prototype.hasOwnProperty.call(tierOrder, right.matchTier) ? tierOrder[right.matchTier] : 3;
    return leftTier - rightTier || new Date(right.createdAt || 0) - new Date(left.createdAt || 0);
  });
  const areaCount = ranked.filter(listing => listing.matchTier === 'area').length;
  const cityCount = areaCount + ranked.filter(listing => listing.matchTier === 'city').length;
  const stateCount = cityCount + ranked.filter(listing => listing.matchTier === 'state').length;
  return { listings: ranked, areaCount, cityCount, stateCount };
}

function countListingsByLocation(listings, query) {
  return {
    areaCount: listings.filter(listing => listingMatchesLocationPart(listing, query.area)).length,
    cityCount: listings.filter(listing => listingMatchesLocationPart(listing, query.city || query.cityName)).length,
    stateCount: listings.filter(listing => listingMatchesLocationPart(listing, query.state)).length
  };
}

function countLiveCategories(records, field) {
  const counts = new Map();
  records.forEach(record => {
    const category = String(record[field] || '').trim();
    if (category) counts.set(category, (counts.get(category) || 0) + 1);
  });
  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
}

function listLiveLocations(records) {
  return Array.from(new Set(records.map(record => String(record.location || '').trim()).filter(Boolean)))
    .sort((left, right) => left.localeCompare(right));
}

async function addOwnerTrustMetadata(listings) {
  const ownerEmails = Array.from(new Set(listings.map(item => normalizeEmail(item.ownerEmail)).filter(Boolean)));
  const emptyMetadata = {
    ownerJoinedAt: null,
    ownerPhoneVerified: false,
    ownerVerificationStatus: 'none',
    ownerProofCount: 0,
    ownerExperience: '',
    ownerSkills: '',
    ownerBio: '',
    ownerProofs: []
  };
  if (!ownerEmails.length) return listings.map(item => ({ ...item, ...emptyMetadata }));
  const owners = mongoReady
    ? await User.find({ email: { $in: ownerEmails } })
      .select('email phoneVerified createdAt verificationStatus experience skills bio verificationProofs.id verificationProofs.kind verificationProofs.caption verificationProofs.location verificationProofs.capturedAt')
      .lean()
    : users.filter(user => ownerEmails.includes(normalizeEmail(user.email)));
  const metadataByEmail = new Map(owners.map(user => {
    const proofs = Array.isArray(user.verificationProofs) ? user.verificationProofs : [];
    return [normalizeEmail(user.email), {
      ownerJoinedAt: user.createdAt || null,
      ownerPhoneVerified: Boolean(user.phoneVerified),
      ownerVerificationStatus: ['none', 'pending', 'verified'].includes(user.verificationStatus) ? user.verificationStatus : 'none',
      ownerProofCount: proofs.length,
      ownerExperience: user.experience || '',
      ownerSkills: user.skills || '',
      ownerBio: user.bio || '',
      ownerProofs: proofs.map(proofMetadata)
    }];
  }));
  return listings.map(item => ({
    ...item,
    ...emptyMetadata,
    ...(metadataByEmail.get(normalizeEmail(item.ownerEmail)) || {})
  }));
}

app.get('/api/user/profile', async (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email is required.' });
  res.setHeader('Cache-Control', 'no-store');
  const now = new Date();
  const user = mongoReady
    ? await User.findOneAndUpdate({ email }, { $set: { lastLoginAt: now } }, { new: true }).lean()
    : users.find(item => {
      if (item.email !== email) return false;
      item.lastLoginAt = now;
      return true;
    });
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  const recentFeedbacks = mongoReady
    ? cleanDocuments(await Feedback.find({ targetEmail: email }).sort({ createdAt: -1 }).limit(5).select('authorEmail rating comment createdAt'))
    : feedbackRecords.filter(item => item.targetEmail === email).slice().sort((left, right) =>
      new Date(right.createdAt || 0) - new Date(left.createdAt || 0)).slice(0, 5);
  const authorEmails = Array.from(new Set(recentFeedbacks.map(item => normalizeEmail(item.authorEmail))));
  const authors = mongoReady
    ? await User.find({ email: { $in: authorEmails } }).select('email name').lean()
    : users.filter(item => authorEmails.includes(normalizeEmail(item.email)));
  const authorNames = new Map(authors.map(author => [normalizeEmail(author.email), author.name || 'Member']));
  res.json({
    success: true,
    user: publicUser(user),
    recentFeedbacks: recentFeedbacks.map(item => ({
      authorName: authorNames.get(normalizeEmail(item.authorEmail)) || 'Member',
      rating: item.rating,
      comment: item.comment || '',
      createdAt: item.createdAt || null
    }))
  });
});

app.post('/api/user/heartbeat', async (req, res) => {
  if (storageUnavailable(res, 'Profile heartbeat')) return;
  const email = normalizeEmail(req.body.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email is required.' });
  const now = new Date();
  const user = mongoReady
    ? await User.findOneAndUpdate({ email }, { $set: { lastLoginAt: now } }, { new: true }).lean()
    : users.find(item => {
      if (item.email !== email) return false;
      item.lastLoginAt = now;
      return true;
    });
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, user: publicUser(user) });
});

app.patch('/api/user/profile', async (req, res) => {
  if (storageUnavailable(res, 'Profile updates')) return;
  const email = normalizeEmail(req.body.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email is required.' });

  const updates = {};
  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name || name.length > 100) return res.status(400).json({ success: false, error: 'Enter a name up to 100 characters.' });
    updates.name = name;
  }
  if (req.body.phone !== undefined) {
    const phone = String(req.body.phone).trim();
    if (phone && !/^\+?[0-9][0-9\s()-]{4,19}$/.test(phone)) {
      return res.status(400).json({ success: false, error: 'Enter a valid phone number.' });
    }
    updates.phone = phone;
  }
  if (req.body.location !== undefined) {
    const location = String(req.body.location).trim();
    if (location.length > 200) return res.status(400).json({ success: false, error: 'Location must be 200 characters or fewer.' });
    updates.location = location;
  }
  for (const field of ['area', 'city', 'state']) {
    if (req.body[field] !== undefined) {
      const value = String(req.body[field]).trim();
      if (value.length > 100) return res.status(400).json({ success: false, error: `${field[0].toUpperCase() + field.slice(1)} must be 100 characters or fewer.` });
      updates[field] = value;
    }
  }
  for (const [field, maximum, label] of [
    ['experience', 1000, 'Experience'],
    ['skills', 1000, 'Skills'],
    ['bio', 2000, 'Bio']
  ]) {
    if (req.body[field] !== undefined) {
      const value = String(req.body[field]).trim();
      if (value.length > maximum) return res.status(400).json({ success: false, error: `${label} must be ${maximum} characters or fewer.` });
      updates[field] = value;
    }
  }
  if (req.body.language !== undefined) {
    const language = String(req.body.language).trim();
    if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(language)) return res.status(400).json({ success: false, error: 'Choose a valid assistant language.' });
    updates.language = language;
  }
  if (req.body.voiceEnabled !== undefined) {
    if (typeof req.body.voiceEnabled !== 'boolean') return res.status(400).json({ success: false, error: 'Voice preference must be true or false.' });
    updates.voiceEnabled = req.body.voiceEnabled;
  }
  if (req.body.tourCompleted !== undefined) {
    if (typeof req.body.tourCompleted !== 'boolean') return res.status(400).json({ success: false, error: 'Tour completion must be true or false.' });
    updates.tourCompleted = req.body.tourCompleted;
  }
  if (req.body.workerAvailable !== undefined) {
    if (typeof req.body.workerAvailable !== 'boolean') return res.status(400).json({ success: false, error: 'Worker availability must be true or false.' });
    updates.workerAvailable = req.body.workerAvailable;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ success: false, error: 'No profile fields were provided.' });

  let user;
  if (mongoReady) {
    user = await User.findOne({ email }).lean();
    if (user && updates.phone !== undefined && String(user.phone || '') !== updates.phone) {
      updates.phoneVerified = false;
    }
    if (user) user = await User.findOneAndUpdate({ email }, { $set: updates }, { new: true, runValidators: true }).lean();
  } else {
    user = users.find(item => item.email === email);
    if (user) {
      if (updates.phone !== undefined && String(user.phone || '') !== updates.phone) user.phoneVerified = false;
      Object.assign(user, updates);
    }
  }
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  res.json({ success: true, user: publicUser(user) });
});

app.get('/api/listings/owner-proofs', async (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid owner email is required.' });
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => normalizeEmail(item.email) === email);
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    intro: {
      name: user.name || '',
      location: user.location || '',
      bio: user.bio || '',
      experience: user.experience || '',
      skills: user.skills || '',
      joinedAt: user.createdAt || null,
      phoneVerified: Boolean(user.phoneVerified),
      verificationStatus: ['none', 'pending', 'verified'].includes(user.verificationStatus) ? user.verificationStatus : 'none',
      proofs: (user.verificationProofs || []).map(publicProof)
    }
  });
});

app.post('/api/user/proofs', async (req, res) => {
  if (storageUnavailable(res, 'Shop and work photos')) return;
  const email = normalizeEmail(req.body.email);
  const kind = String(req.body.kind || '').trim().toLowerCase();
  const caption = String(req.body.caption || '').trim();
  const location = String(req.body.location || '').trim();
  const capturedAtInput = String(req.body.capturedAt || '');
  const captureSource = String(req.body.captureSource || 'fallback_camera').trim().toLowerCase();
  const imageData = String(req.body.imageData || '');
  const imageMatch = imageData.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!isValidEmail(email) || !['shopfront', 'office', 'tools', 'workplace', 'other'].includes(kind)
    || !['live_camera', 'fallback_camera'].includes(captureSource)) {
    return res.status(400).json({ success: false, error: 'A valid email and photo type are required.' });
  }
  if (!imageMatch || Buffer.from(imageMatch[2], 'base64').toString('base64') !== imageMatch[2]) {
    return res.status(400).json({ success: false, error: 'Upload a JPEG, PNG, or WebP photo.' });
  }
  const imageBytes = Buffer.from(imageMatch[2], 'base64');
  if (!imageBytes.length || imageBytes.length > 400 * 1024) {
    return res.status(413).json({ success: false, error: 'Each photo must be 400 KB or smaller.' });
  }
  if (caption.length > 120 || location.length > 200) {
    return res.status(400).json({ success: false, error: 'Caption must be 120 characters and location 200 characters or fewer.' });
  }
  const capturedAt = new Date(capturedAtInput);
  if (!capturedAtInput || Number.isNaN(capturedAt.getTime())) {
    return res.status(400).json({ success: false, error: 'A valid capture time is required.' });
  }
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => normalizeEmail(item.email) === email);
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  if (user.suspended) return res.status(403).json({ success: false, error: 'Suspended accounts cannot upload photos.' });
  const existingProofs = Array.isArray(user.verificationProofs) ? user.verificationProofs : [];
  if (existingProofs.length >= 4) return res.status(409).json({ success: false, error: 'You can upload up to 4 Shop/Work photos.' });
  let proofId = Date.now();
  while (existingProofs.some(proof => Number(proof.id) === proofId)) proofId += 1;
  const proof = {
    id: proofId,
    kind,
    imageData,
    caption,
    location,
    capturedAt: capturedAt.toISOString(),
    captureSource
  };
  const verificationStatus = captureSource === 'live_camera' || user.verificationStatus === 'verified'
    ? 'verified'
    : 'pending';
  let updatedUser;
  if (mongoReady) {
    updatedUser = await User.findOneAndUpdate(
      { email, suspended: { $ne: true }, 'verificationProofs.3': { $exists: false } },
      { $push: { verificationProofs: proof }, $set: { verificationStatus } },
      { new: true, runValidators: true }
    ).lean();
    if (!updatedUser) return res.status(409).json({ success: false, error: 'Photo limit reached or the profile changed. Refresh and try again.' });
  } else {
    user.verificationProofs = [...existingProofs, proof];
    user.verificationStatus = verificationStatus;
    updatedUser = user;
  }
  res.status(201).json({ success: true, user: publicUser(updatedUser), proof: publicProof(proof) });
});

app.delete('/api/user/proofs/:id', async (req, res) => {
  if (storageUnavailable(res, 'Shop and work photos')) return;
  const email = normalizeEmail(req.body.email || req.query.email);
  const proofId = Number(req.params.id);
  if (!isValidEmail(email) || !Number.isSafeInteger(proofId)) {
    return res.status(400).json({ success: false, error: 'A valid email and photo ID are required.' });
  }
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => normalizeEmail(item.email) === email);
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  const proofs = Array.isArray(user.verificationProofs) ? user.verificationProofs : [];
  if (!proofs.some(proof => Number(proof.id) === proofId)) {
    return res.status(404).json({ success: false, error: 'Shop/Work photo not found.' });
  }
  const remainingProofs = proofs.filter(proof => Number(proof.id) !== proofId);
  const verificationStatus = user.verificationStatus === 'verified'
    ? (remainingProofs.length ? 'pending' : 'none')
    : (remainingProofs.length ? user.verificationStatus : 'none');
  let updatedUser;
  if (mongoReady) {
    updatedUser = await User.findOneAndUpdate(
      { email, 'verificationProofs.id': proofId },
      { $pull: { verificationProofs: { id: proofId } }, $set: { verificationStatus } },
      { new: true, runValidators: true }
    ).lean();
  } else {
    user.verificationProofs = remainingProofs;
    user.verificationStatus = verificationStatus;
    updatedUser = user;
  }
  res.json({ success: true, user: publicUser(updatedUser) });
});

app.post('/api/user/phone/request-otp', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').replace(/[\s()-]/g, '');
  if (!email || !phone) return res.status(400).json({ success: false, error: 'Email and phone number are required.' });
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return res.status(400).json({ success: false, error: 'Enter a valid phone number in international format, including the + country code.' });
  }
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => item.email === email);
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  const savedPhone = String(user.phone || '').replace(/[\s()-]/g, '');
  if (user.phoneVerified && savedPhone === phone) {
    return res.json({ success: true, alreadyVerified: true, message: 'This phone number is already verified.', user: publicUser(user) });
  }

  const localOtpMode = process.env.LOCAL_OTP_MODE === 'true';
  const providerUrl = process.env.OTP_API_URL;
  if (!localOtpMode && !providerUrl) {
    return res.status(503).json({ success: false, error: 'SMS verification is not configured. Set up an SMS provider, or enable LOCAL_OTP_MODE for development only.' });
  }

  const previousOtp = otpStore.get(email);
  if (previousOtp && previousOtp.phone === phone && previousOtp.resendAfter > Date.now()) {
    return res.status(429).json({ success: false, error: 'Please wait before requesting another verification code.' });
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  if (!localOtpMode) {
    try {
      const response = await fetch(providerUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (process.env.OTP_API_KEY || '') },
        body: JSON.stringify({ phone, message: 'Your KaryaMitra verification code is ' + otp })
      });
      if (!response.ok) throw new Error('OTP provider rejected the request.');
    } catch (error) {
      otpStore.delete(email);
      return res.status(502).json({ success: false, error: 'Could not send the verification code.' });
    }
  }
  otpStore.set(email, { otp, phone, expiresAt: Date.now() + 10 * 60 * 1000, resendAfter: Date.now() + 60 * 1000, attempts: 0 });
  const payload = { success: true, message: localOtpMode ? 'Development OTP generated.' : 'A verification code was sent to your phone.' };
  if (localOtpMode) payload.developmentOtp = otp;
  res.json(payload);
});

app.post('/api/user/phone/verify-otp', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();
  if (!email || !/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, error: 'Enter the six-digit verification code.' });
  const pending = otpStore.get(email);
  if (!pending || pending.expiresAt < Date.now()) {
    otpStore.delete(email);
    return res.status(400).json({ success: false, error: 'The OTP is invalid or expired.' });
  }
  if (pending.otp !== otp) {
    pending.attempts += 1;
    if (pending.attempts >= 5) otpStore.delete(email);
    return res.status(400).json({ success: false, error: 'The OTP is invalid or expired.' });
  }
  if (mongoReady) {
    const result = await User.updateOne({ email }, { $set: { phone: pending.phone, phoneVerified: true } });
    if (!result.matchedCount) {
      otpStore.delete(email);
      return res.status(404).json({ success: false, error: 'Profile not found.' });
    }
  }
  else {
    const user = users.find(item => item.email === email);
    if (!user) {
      otpStore.delete(email);
      return res.status(404).json({ success: false, error: 'Profile not found.' });
    }
    user.phone = pending.phone;
    user.phoneVerified = true;
  }
  otpStore.delete(email);
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => item.email === email);
  res.json({ success: true, user: publicUser(user) });
});

app.get('/api/stats', async (req, res) => {
  if (storageUnavailable(res, 'Live statistics')) return;
  let totalUsers;
  let activeMembers;
  let activeJobs;
  let activeServices;
  let totalPosts;
  let ratings;
  let liveJobs;
  let liveServices;
  let livePosts;
  if (mongoReady) {
    const activeSince = new Date(Date.now() - 24 * 60 * 60 * 1000);
    [totalUsers, activeMembers, activeJobs, activeServices, totalPosts, ratings, liveJobs, liveServices, livePosts] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastLoginAt: { $gte: activeSince }, suspended: { $ne: true } }),
      Job.countDocuments({ status: 'active' }),
      Service.countDocuments({ status: { $ne: 'deleted' } }),
      Post.countDocuments(),
      Feedback.aggregate([{ $group: { _id: null, avgRating: { $avg: '$rating' } } }]),
      Job.find({ status: 'active' }).select('category title location').lean(),
      Service.find({ status: { $ne: 'deleted' } }).select('category location').lean(),
      Post.find().select('category location').lean()
    ]);
  } else {
    totalUsers = users.length;
    activeMembers = users.filter(user => user.lastLoginAt
      && Date.now() - new Date(user.lastLoginAt).getTime() <= 24 * 60 * 60 * 1000
      && !user.suspended).length;
    activeJobs = jobs.filter(job => job.status === 'active').length;
    activeServices = services.filter(service => service.status !== 'deleted').length;
    totalPosts = posts.length;
    ratings = feedbackRecords.map(item => item.rating);
    liveJobs = jobs.filter(job => job.status === 'active');
    liveServices = services.filter(service => service.status !== 'deleted');
    livePosts = posts;
  }
  const avgRating = Array.isArray(ratings)
    ? (ratings.length ? ratings.reduce((sum, item) => sum + (typeof item === 'number' ? item : item.avgRating), 0) / ratings.length : null)
    : null;
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    totalUsers,
    activeMembers,
    activeJobs,
    activeServices,
    totalPosts,
    avgRating,
    categories: {
      jobs: countLiveCategories(liveJobs, 'category'),
      services: countLiveCategories(liveServices, 'category'),
      posts: countLiveCategories(livePosts, 'category')
    },
    locations: listLiveLocations([...liveJobs, ...liveServices, ...livePosts])
  });
});

app.post('/api/bookings', async (req, res) => {
  if (storageUnavailable(res, 'Booking requests')) return;
  const email = normalizeEmail(req.body.email);
  const serviceId = Number(req.body.serviceId);
  if (!isValidEmail(email) || !Number.isSafeInteger(serviceId)) {
    return res.status(400).json({ success: false, error: 'A valid email and service id are required.' });
  }
  const [user, service] = mongoReady
    ? await Promise.all([User.findOne({ email }).lean(), Service.findOne({ id: serviceId, status: { $ne: 'deleted' } }).lean()])
    : [users.find(item => item.email === email), services.find(item => item.id === serviceId && item.status !== 'deleted')];
  if (!user) return res.status(404).json({ success: false, error: 'Account not found.' });
  if (!service) return res.status(404).json({ success: false, error: 'Service listing not found.' });
  if (service.ownerEmail === email) return res.status(409).json({ success: false, error: 'You cannot book your own service.' });

  const booking = {
    id: Date.now(),
    serviceId,
    serviceTitle: service.title,
    requesterEmail: email,
    requesterName: user.name,
    providerEmail: service.ownerEmail || '',
    status: 'requested'
  };
  const savedBooking = mongoReady ? await Booking.create(booking) : (bookingRecords.unshift(booking), booking);
  sendEmailInBackground(
    booking.providerEmail,
    `New service booking: ${booking.serviceTitle}`,
    `${booking.requesterName} requested your service "${booking.serviceTitle}". Sign in to view the request.`
  );
  res.status(201).json({ success: true, booking: savedBooking.toObject ? cleanDocuments([savedBooking])[0] : savedBooking });
});

app.get('/api/bookings', async (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email is required.' });
  const list = mongoReady
    ? cleanDocuments(await Booking.find({ requesterEmail: email }).sort({ createdAt: -1 }))
    : bookingRecords.filter(item => item.requesterEmail === email);
  res.json({ success: true, bookings: list });
});

app.post('/api/applications', async (req, res) => {
  if (storageUnavailable(res, 'Job applications')) return;
  const email = normalizeEmail(req.body.email);
  const jobId = Number(req.body.jobId);
  if (!isValidEmail(email) || !Number.isSafeInteger(jobId)) {
    return res.status(400).json({ success: false, error: 'A valid email and job id are required.' });
  }
  const [user, job] = mongoReady
    ? await Promise.all([User.findOne({ email }).lean(), Job.findOne({ id: jobId, status: 'active' }).lean()])
    : [users.find(item => item.email === email), jobs.find(item => item.id === jobId && item.status === 'active')];
  if (!user) return res.status(404).json({ success: false, error: 'Account not found.' });
  if (!job) return res.status(404).json({ success: false, error: 'Active job listing not found.' });
  if (job.ownerEmail === email) return res.status(409).json({ success: false, error: 'You cannot apply to your own job.' });
  const existingApplication = mongoReady
    ? await JobApplication.findOne({ jobId, applicantEmail: email }).lean()
    : applicationRecords.find(item => item.jobId === jobId && item.applicantEmail === email);
  if (existingApplication) return res.status(409).json({ success: false, error: 'You have already applied to this job.' });

  const application = {
    id: Date.now(),
    jobId,
    jobTitle: job.title,
    applicantEmail: email,
    applicantName: user.name,
    employerEmail: job.ownerEmail || '',
    status: 'submitted'
  };
  try {
    const savedApplication = mongoReady
      ? await JobApplication.create(application)
      : (applicationRecords.unshift(application), application);
    sendEmailInBackground(
      application.employerEmail,
      `New application: ${application.jobTitle}`,
      `${application.applicantName} applied for "${application.jobTitle}". Sign in to review the application.`
    );
    res.status(201).json({ success: true, application: savedApplication.toObject ? cleanDocuments([savedApplication])[0] : savedApplication });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, error: 'You have already applied to this job.' });
    throw error;
  }
});

app.get('/api/applications', async (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email is required.' });
  if (req.query.jobId !== undefined) {
    const jobId = Number(req.query.jobId);
    if (!Number.isSafeInteger(jobId)) return res.status(400).json({ success: false, error: 'A valid job ID is required.' });
    const job = mongoReady ? await Job.findOne({ id: jobId }).lean() : jobs.find(item => item.id === jobId);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found.' });
    if (normalizeEmail(job.ownerEmail) !== email) return res.status(403).json({ success: false, error: 'Only the job owner can view applicants.' });
    const applicants = mongoReady
      ? cleanDocuments(await JobApplication.find({ jobId }).sort({ createdAt: -1 }).select('applicantEmail applicantName status createdAt'))
      : applicationRecords.filter(item => item.jobId === jobId).slice().sort((left, right) =>
        new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
    return res.json({
      success: true,
      applications: applicants.map(item => ({
        id: item.id,
        applicantName: item.applicantName,
        status: item.status,
        createdAt: item.createdAt || null
      }))
    });
  }
  const list = mongoReady
    ? cleanDocuments(await JobApplication.find({ applicantEmail: email }).sort({ createdAt: -1 }))
    : applicationRecords.filter(item => item.applicantEmail === email);
  res.json({ success: true, applications: list });
});

app.post('/api/feedback', async (req, res) => {
  if (storageUnavailable(res, 'Feedback')) return;
  const authorEmail = normalizeEmail(req.body.authorEmail);
  const type = String(req.body.type || '').trim();
  const recordId = Number(req.body.recordId);
  const score = Number(req.body.rating);
  let targetEmail = normalizeEmail(req.body.targetEmail);
  if (req.body.applicationId !== undefined) {
    const applicationId = Number(req.body.applicationId);
    if (type !== 'job' || !Number.isSafeInteger(applicationId) || !Number.isSafeInteger(recordId)) {
      return res.status(400).json({ success: false, error: 'A valid job application is required for this feedback.' });
    }
    const application = mongoReady
      ? await JobApplication.findOne({ id: applicationId }).lean()
      : applicationRecords.find(item => item.id === applicationId);
    if (!application) return res.status(404).json({ success: false, error: 'Job application not found.' });
    if (normalizeEmail(application.employerEmail) !== authorEmail) {
      return res.status(403).json({ success: false, error: 'Only the employer can review this applicant.' });
    }
    if (application.jobId !== recordId) return res.status(400).json({ success: false, error: 'The application does not belong to this job.' });
    targetEmail = normalizeEmail(application.applicantEmail);
  }
  if (!isValidEmail(authorEmail) || !isValidEmail(targetEmail) || !Number.isInteger(score) || score < 1 || score > 5) {
    return res.status(400).json({ success: false, error: 'A valid author, target, and rating from 1 to 5 are required.' });
  }
  const [author, target] = mongoReady
    ? await Promise.all([User.findOne({ email: authorEmail }).lean(), User.findOne({ email: targetEmail }).lean()])
    : [users.find(item => item.email === authorEmail), users.find(item => item.email === targetEmail)];
  if (!author || !target) return res.status(404).json({ success: false, error: 'The author or listing owner account was not found.' });
  if (authorEmail === targetEmail) return res.status(400).json({ success: false, error: 'You cannot rate your own account.' });

  const duplicateQuery = { authorEmail, targetEmail, type, recordId: Number.isSafeInteger(recordId) ? recordId : null };
  const duplicate = mongoReady
    ? await Feedback.findOne(duplicateQuery).lean()
    : feedbackRecords.find(item => item.authorEmail === authorEmail && item.targetEmail === targetEmail && item.type === type && item.recordId === duplicateQuery.recordId);
  if (duplicate) return res.status(409).json({ success: false, error: 'You have already submitted feedback for this item.' });

  const feedback = {
    id: Date.now(),
    ...duplicateQuery,
    rating: score,
    comment: String(req.body.comment || '').trim().slice(0, 2000)
  };
  if (mongoReady) await Feedback.create(feedback);
  else feedbackRecords.unshift({ ...feedback, createdAt: new Date() });
  const userRatings = mongoReady
    ? await Feedback.find({ targetEmail }).select('rating').lean()
    : feedbackRecords.filter(item => item.targetEmail === targetEmail).map(item => item.rating);
  const trustScore = userRatings.reduce((sum, item) => sum + (typeof item === 'number' ? item : item.rating), 0) / userRatings.length;
  const ratingCount = userRatings.length;
  if (mongoReady) await User.updateOne({ email: targetEmail }, { $set: { trustScore, ratingCount } });
  else Object.assign(target, { trustScore, ratingCount });

  let serviceRating = null;
  if (type === 'service' && Number.isSafeInteger(recordId)) {
    const serviceRatings = mongoReady
      ? await Feedback.find({ type: 'service', recordId }).select('rating').lean()
      : feedbackRecords.filter(item => item.type === 'service' && item.recordId === recordId).map(item => item.rating);
    serviceRating = serviceRatings.reduce((sum, item) => sum + (typeof item === 'number' ? item : item.rating), 0) / serviceRatings.length;
    if (mongoReady) await Service.updateOne({ id: recordId, ownerEmail: targetEmail }, { $set: { rating: serviceRating } });
    else {
      const service = services.find(item => item.id === recordId && item.ownerEmail === targetEmail);
      if (service) service.rating = serviceRating;
    }
  }
  res.json({ success: true, trustScore, ratingCount, serviceRating });
});

app.post('/api/help', async (req, res) => {
  if (storageUnavailable(res, 'Help assistant')) return;
  const questionText = String(req.body.question || '').trim();
  const question = questionText.toLowerCase();
  if (!question) return res.status(400).json({ success: false, error: 'A question is required.' });
  const userEmail = normalizeEmail(req.body.email);
  if (userEmail && !isValidEmail(userEmail)) return res.status(400).json({ success: false, error: 'Enter a valid email address.' });
  const userName = String(req.body.name || '').trim().slice(0, 100);
  let answer = 'I can help with KaryaMitra navigation, language, voice, profiles, posts, phone verification, ratings, and support.';
  if (/phone|otp|verify/.test(question)) answer = 'Open your profile to save your phone number. An admin can mark it verified after checking it.';
  else if (/language|telugu|hindi|kannada|urdu|voice|speak|microphone/.test(question)) answer = 'Open your profile and choose Assistant language. The app text, voice commands, and spoken action announcements will use that language when a matching browser voice is installed.';
  else if (/post|job|service|community/.test(question)) answer = 'Use the Post button to choose a job, service, or community post. Your saved counts and activity history update automatically.';
  else if (/rating|trust/.test(question)) answer = 'Ratings from customers and service providers update the profile trust score and appear in the profile summary.';
  else if (/login|sign in|password/.test(question)) answer = 'Use your email and password on the login page. A login within the last 24 hours keeps your profile marked active.';
  const helpLog = {
    id: Date.now(),
    chatId: String(req.body.chatId || '').trim().slice(0, 100),
    userEmail,
    userName,
    question: questionText,
    answer,
    createdAt: new Date().toISOString()
  };
  if (mongoReady) await HelpLog.create(helpLog);
  else helpLogRecords.unshift(helpLog);
  res.json({ success: true, answer });
});

function formatSupportTicketNumber(id) {
  return 'KM-' + String(id).slice(-6);
}

function cleanSupportChatHistory(entries) {
  if (!Array.isArray(entries)) return [];
  const history = [];
  let remainingCharacters = 5000;
  for (const entry of entries) {
    if (!entry || !['user', 'assistant'].includes(entry.role) || typeof entry.text !== 'string') continue;
    const text = entry.text.trim().slice(0, Math.min(2000, remainingCharacters));
    if (!text) continue;
    history.push({ role: entry.role, text });
    remainingCharacters -= text.length;
    if (remainingCharacters <= 0) break;
  }
  return history;
}

app.post('/api/support/request', async (req, res) => {
  if (storageUnavailable(res, 'Support requests')) return;
  const issue = String(req.body.issue || '').trim();
  if (!issue) return res.status(400).json({ success: false, error: 'Please describe the issue.' });
  const email = normalizeEmail(req.body.email);
  if (email && !isValidEmail(email)) return res.status(400).json({ success: false, error: 'Enter a valid email address.' });
  const requestId = Date.now();
  const request = {
    id: requestId,
    ticketNumber: formatSupportTicketNumber(requestId),
    name: String(req.body.name || '').trim() || 'KaryaMitra member',
    email,
    language: String(req.body.language || 'en-US').trim(),
    issue: issue.slice(0, 5000),
    chatHistory: cleanSupportChatHistory(req.body.chatHistory),
    status: 'open',
    assignedAgent: '',
    replies: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const savedRequest = mongoReady ? await SupportRequest.create(request) : (supportRecords.unshift(request), request);
  const alertEmail = process.env.ADMIN_ALERT_EMAIL || process.env.EMAIL_USER || '';
  sendEmailInBackground(
    alertEmail,
    'New KaryaMitra support request ' + request.ticketNumber,
    `Ticket ${request.ticketNumber} was submitted by ${request.name}${request.email ? ` (${request.email})` : ''}.\n\n${request.issue}`
  );
  console.log('Human support request received:', request.id, request.email || request.name);
  res.json({
    success: true,
    requestId: savedRequest.id,
    ticketNumber: savedRequest.ticketNumber || formatSupportTicketNumber(savedRequest.id),
    message: 'Human support request sent.'
  });
});

app.get('/api/support/ticket/:ticketNumber', async (req, res) => {
  if (storageUnavailable(res, 'Support ticket lookup')) return;
  const ticketNumber = String(req.params.ticketNumber || '').trim().toUpperCase();
  if (!/^KM-\d{6}$/.test(ticketNumber)) {
    return res.status(400).json({ success: false, error: 'Enter a ticket number like KM-123456.' });
  }
  const ticket = mongoReady
    ? await SupportRequest.findOne({
      $or: [
        { ticketNumber: new RegExp('^' + ticketNumber + '$', 'i') },
        { $expr: { $eq: [{ $mod: ['$id', 1000000] }, Number(ticketNumber.slice(-6))] } }
      ]
    }).sort({ createdAt: -1 }).lean()
    : supportRecords.find(item => String(item.ticketNumber || formatSupportTicketNumber(item.id)).toUpperCase() === ticketNumber);
  if (!ticket) return res.status(404).json({ success: false, error: 'Support ticket not found.' });
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    ticket: {
      ticketNumber: ticket.ticketNumber || formatSupportTicketNumber(ticket.id),
      id: ticket.id,
      status: ticket.status || 'open',
      assignedAgent: ticket.assignedAgent || '',
      issue: ticket.issue || '',
      chatHistory: ticket.chatHistory || [],
      replies: ticket.replies || [],
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt
    }
  });
});

app.get('/api/support/my-requests', async (req, res) => {
  if (storageUnavailable(res, 'Support requests')) return;
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email address is required.' });
  const requests = mongoReady
    ? cleanDocuments(await SupportRequest.find({ email }).sort({ updatedAt: -1 }))
    : supportRecords.filter(item => normalizeEmail(item.email) === email).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    requests: requests.map(ticket => ({
      ...ticket,
      ticketNumber: ticket.ticketNumber || formatSupportTicketNumber(ticket.id)
    }))
  });
});

app.get('/api/help/my-logs', async (req, res) => {
  if (storageUnavailable(res, 'Help conversation history')) return;
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email address is required.' });
  const logs = mongoReady
    ? cleanDocuments(await HelpLog.find({ userEmail: email }).sort({ createdAt: -1 }))
    : helpLogRecords.filter(log => normalizeEmail(log.userEmail) === email).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, logs });
});

app.post('/api/support/requests/:id/reply', async (req, res) => {
  if (storageUnavailable(res, 'Support requests')) return;
  const email = normalizeEmail(req.body.email);
  const message = String(req.body.message || '').trim();
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid account email is required.' });
  if (!message || message.length > 5000) return res.status(400).json({ success: false, error: 'Reply must be between 1 and 5,000 characters.' });
  const requestId = Number(req.params.id);
  const ticket = mongoReady
    ? await SupportRequest.findOne({ id: requestId, email })
    : supportRecords.find(item => item.id === requestId && normalizeEmail(item.email) === email);
  if (!ticket) return res.status(404).json({ success: false, error: 'Support request not found.' });
  const latestAgentReplyAt = (ticket.replies || [])
    .filter(reply => reply.senderRole === 'agent')
    .reduce((latest, reply) => Math.max(latest, new Date(reply.createdAt || 0).getTime() || 0), 0);
  if (ticket.status === 'resolved' || (latestAgentReplyAt && Date.now() - latestAgentReplyAt >= 24 * 60 * 60 * 1000)) {
    return res.status(400).json({
      success: false,
      error: 'This support chat is closed. Please start a fresh Help chat for new issues.'
    });
  }
  if (!ticket.ticketNumber) ticket.ticketNumber = formatSupportTicketNumber(ticket.id);
  const reply = {
    id: Date.now(),
    senderRole: 'user',
    senderName: String(req.body.name || ticket.name || 'Member').trim().slice(0, 100),
    message,
    createdAt: new Date().toISOString()
  };
  if (mongoReady) {
    ticket.replies.push(reply);
    ticket.updatedAt = new Date();
    await ticket.save();
  } else {
    ticket.replies = ticket.replies || [];
    ticket.replies.push(reply);
    ticket.updatedAt = reply.createdAt;
  }
  res.status(201).json({ success: true, reply });
});

function matchesAdminKey(suppliedKey, configuredKey, developmentFallback) {
  const expectedKey = configuredKey || (!isProductionDeployment ? developmentFallback : '');
  const expectedBuffer = Buffer.from(expectedKey);
  const suppliedBuffer = Buffer.from(suppliedKey);
  return Boolean(expectedBuffer.length && expectedBuffer.length === suppliedBuffer.length
    && crypto.timingSafeEqual(expectedBuffer, suppliedBuffer));
}

function getAdminRole(req) {
  const suppliedKey = String(req.get('x-admin-key') || '');
  if (matchesAdminKey(suppliedKey, process.env.ADMIN_ACCESS_KEY, 'karyamitra-admin-dev')) return 'owner';
  if (matchesAdminKey(suppliedKey, process.env.AGENT_ACCESS_KEY, 'karyamitra-agent-dev')) return 'agent';
  return null;
}

function agentCanAccessAdminRoute(req) {
  if (req.method === 'GET' && (req.path === '/session' || req.path === '/reports' || req.path === '/support/requests')) return true;
  if (req.method !== 'PATCH' || !/^\/support\/requests\/[^/]+$/.test(req.path)) return false;
  const fields = Object.keys(req.body || {});
  return fields.length > 0 && fields.every(field => field === 'message' || field === 'reply');
}

async function recordAdminAudit(action, targetType, targetId, targetEmail = '', actorRole = 'owner') {
  const audit = {
    action,
    targetType,
    targetId: String(targetId),
    targetEmail: normalizeEmail(targetEmail),
    actorRole,
    createdAt: new Date()
  };
  if (mongoReady) await AdminAuditLog.create(audit);
  else adminAuditRecords.push(audit);
}

function adminAuthorized(req, res) {
  if (isProductionDeployment && !process.env.ADMIN_ACCESS_KEY && !process.env.AGENT_ACCESS_KEY) {
    res.status(503).json({ success: false, error: 'Admin support access is not configured.' });
    return false;
  }
  const role = getAdminRole(req);
  if (!role) {
    res.status(401).json({ success: false, error: 'A valid admin key is required.' });
    return false;
  }
  req.adminRole = role;
  if (role === 'agent' && !agentCanAccessAdminRoute(req)) {
    res.status(403).json({ success: false, error: 'Support agents can only reply to support tickets and read reports.' });
    return false;
  }
  return true;
}

app.use('/api/admin', (req, res, next) => {
  if (req.method === 'GET') res.setHeader('Cache-Control', 'no-store');
  if (!adminAuthorized(req, res)) return;
  next();
});

app.get('/api/admin/session', (req, res) => {
  res.json({ success: true, role: req.adminRole });
});

app.get('/api/admin/overview', async (req, res) => {
  if (storageUnavailable(res, 'Admin overview')) return;
  let adminUsers;
  let allJobs;
  let allServices;
  let allPosts;
  let recentHelpLogs;
  let supportRequests;
  if (mongoReady) {
    [adminUsers, allJobs, allServices, allPosts, recentHelpLogs, supportRequests] = await Promise.all([
      User.find({}).select('name email phone phoneVerified location verified lastLoginAt createdAt experience skills bio verificationStatus suspended verificationProofs.id verificationProofs.kind verificationProofs.caption verificationProofs.location verificationProofs.capturedAt').lean(),
      Job.find({}).sort({ createdAt: -1 }).lean(),
      Service.find({}).sort({ createdAt: -1 }).lean(),
      Post.find({}).sort({ createdAt: -1 }).lean(),
      HelpLog.find({}).sort({ createdAt: -1 }).limit(100).lean(),
      SupportRequest.find({}).sort({ createdAt: -1 }).lean()
    ]);
  } else {
    adminUsers = users.map(user => ({
      name: user.name, email: user.email, phone: user.phone || '', phoneVerified: Boolean(user.phoneVerified),
      emailVerified: Boolean(user.verified), location: user.location || '',
      verified: Boolean(user.verified || user.phoneVerified), lastLoginAt: user.lastLoginAt || null,
      createdAt: user.createdAt || null, experience: user.experience || '', skills: user.skills || '',
      bio: user.bio || '', verificationStatus: user.verificationStatus || 'none',
      suspended: Boolean(user.suspended), verificationProofs: user.verificationProofs || []
    }));
    allJobs = jobs.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    allServices = services.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    allPosts = posts.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    recentHelpLogs = helpLogRecords.slice(0, 100);
    supportRequests = supportRecords.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  adminUsers = adminUsers.map(user => ({
    ...user,
    verificationProofs: (user.verificationProofs || []).map(proofMetadata),
    proofCount: Array.isArray(user.verificationProofs) ? user.verificationProofs.length : 0,
    verificationStatus: ['none', 'pending', 'verified'].includes(user.verificationStatus) ? user.verificationStatus : 'none',
    suspended: Boolean(user.suspended)
  }));
  supportRequests = supportRequests.map(ticket => ({
    ...ticket,
    ticketNumber: ticket.ticketNumber || formatSupportTicketNumber(ticket.id)
  }));
  const usersByEmail = new Map(adminUsers.map(user => [normalizeEmail(user.email), user]));
  const withOwnerDetails = listing => ({
    ...listing,
    owner: usersByEmail.get(normalizeEmail(listing.ownerEmail)) || {
      name: listing.contactName || listing.providerName || '',
      email: listing.ownerEmail || '',
      phone: listing.ownerPhone || listing.phone || '',
      location: listing.location || '',
      verified: false
    }
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    users: adminUsers,
    jobs: allJobs.map(withOwnerDetails),
    services: allServices.map(withOwnerDetails),
    posts: allPosts.map(withOwnerDetails),
    helpLogs: recentHelpLogs,
    supportRequests
  });
});

app.get('/api/admin/reports', async (req, res) => {
  if (storageUnavailable(res, 'Reports')) return;
  const reports = mongoReady
    ? cleanDocuments(await Report.find({}).sort({ createdAt: -1 }).lean())
    : reportRecords.slice().sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, reports });
});

app.patch('/api/admin/reports/:id', async (req, res) => {
  if (storageUnavailable(res, 'Report updates')) return;
  const reportId = Number(req.params.id);
  const status = String(req.body.status || '').trim().toLowerCase();
  if (!Number.isSafeInteger(reportId) || !['open', 'resolved'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Provide a valid report ID and open or resolved status.' });
  }
  const report = mongoReady
    ? await Report.findOneAndUpdate({ id: reportId }, { $set: { status } }, { new: true, runValidators: true }).lean()
    : (() => {
      const current = reportRecords.find(item => item.id === reportId);
      if (current) current.status = status;
      return current || null;
    })();
  if (!report) return res.status(404).json({ success: false, error: 'Report not found.' });
  res.json({ success: true, report: mongoReady ? cleanDocuments([report])[0] : report });
});

app.patch('/api/admin/users/:email/verify-proofs', async (req, res) => {
  if (storageUnavailable(res, 'Shop/Work photo approvals')) return;
  const email = normalizeEmail(req.params.email);
  const action = String(req.body.action || '').trim().toLowerCase();
  if (!isValidEmail(email) || !['approve', 'reject'].includes(action)) {
    return res.status(400).json({ success: false, error: 'Provide a valid user email and approve or reject action.' });
  }
  const existingUser = mongoReady
    ? await User.findOne({ email }).select('email verificationProofs').lean()
    : users.find(user => normalizeEmail(user.email) === email);
  if (!existingUser) return res.status(404).json({ success: false, error: 'User not found.' });
  if (action === 'approve' && !(existingUser.verificationProofs || []).length) {
    return res.status(409).json({ success: false, error: 'The user must upload a Shop/Work photo before approval.' });
  }
  const verificationStatus = action === 'approve' ? 'verified' : 'none';
  const user = mongoReady
    ? await User.findOneAndUpdate({ email }, { $set: { verificationStatus } }, { new: true }).lean()
    : (existingUser.verificationStatus = verificationStatus, existingUser);
  res.json({ success: true, user: publicUser(user) });
});

app.patch('/api/admin/users/:email/suspend', async (req, res) => {
  if (storageUnavailable(res, 'Account suspension updates')) return;
  const email = normalizeEmail(req.params.email);
  if (!isValidEmail(email) || typeof req.body.suspended !== 'boolean') {
    return res.status(400).json({ success: false, error: 'Provide a valid user email and a boolean suspended value.' });
  }
  const user = mongoReady
    ? await User.findOneAndUpdate({ email }, { $set: { suspended: req.body.suspended } }, { new: true }).lean()
    : (() => {
      const account = users.find(item => normalizeEmail(item.email) === email);
      if (account) account.suspended = req.body.suspended;
      return account || null;
    })();
  if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
  if (req.body.suspended) await recordAdminAudit('user.suspended', 'user', email, email);
  else await recordAdminAudit('user.unsuspended', 'user', email, email);
  res.json({ success: true, user: publicUser(user) });
});

app.patch('/api/admin/users/:email/verify-phone', async (req, res) => {
  if (storageUnavailable(res, 'Phone verification updates')) return;
  const email = normalizeEmail(req.params.email);
  const phoneVerified = req.body.phoneVerified;
  if (!isValidEmail(email) || typeof phoneVerified !== 'boolean') {
    return res.status(400).json({ success: false, error: 'Provide a valid user email and a boolean phoneVerified value.' });
  }
  const existingUser = mongoReady
    ? await User.findOne({ email }).select('email phone').lean()
    : users.find(user => normalizeEmail(user.email) === email);
  if (!existingUser) return res.status(404).json({ success: false, error: 'User not found.' });
  if (phoneVerified && !String(existingUser.phone || '').trim()) {
    return res.status(409).json({ success: false, error: 'Save a phone number before verifying it.' });
  }
  const user = mongoReady
    ? await User.findOneAndUpdate({ email }, { $set: { phoneVerified } }, { new: true })
      .select('name email phone phoneVerified location verified lastLoginAt').lean()
    : (existingUser.phoneVerified = phoneVerified, existingUser);
  res.json({
    success: true,
    user: {
      name: user.name || '',
      email: user.email,
      phone: user.phone || '',
      phoneVerified: Boolean(user.phoneVerified),
      emailVerified: Boolean(user.verified),
      location: user.location || '',
      verified: Boolean(user.verified || user.phoneVerified),
      lastLoginAt: user.lastLoginAt || null
    }
  });
});

app.post('/api/admin/users/:email/reset-code', async (req, res) => {
  if (storageUnavailable(res, 'Admin password reset codes')) return;
  const email = normalizeEmail(req.params.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'Provide a valid user email.' });

  const user = mongoReady
    ? await User.findOne({ email }).select('email').lean()
    : users.find(item => normalizeEmail(item.email) === email);
  if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

  const otpSecret = String(process.env.OTP_SECRET || captchaSecret || '');
  if (isProductionDeployment && otpSecret.length < 32) {
    return res.status(503).json({ success: false, error: 'Password reset codes are not configured securely.' });
  }

  const now = Date.now();
  const resetCode = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(now + 15 * 60 * 1000);
  const otpRecord = {
    email,
    purpose: 'reset',
    otpHash: hashEmailOtp(email, 'reset', resetCode),
    expiresAt
  };
  if (mongoReady) {
    await EmailOtp.deleteMany({ email, purpose: 'reset' });
    await EmailOtp.create(otpRecord);
  } else {
    for (let index = emailOtpRecords.length - 1; index >= 0; index -= 1) {
      if (emailOtpRecords[index].email === email && emailOtpRecords[index].purpose === 'reset') {
        emailOtpRecords.splice(index, 1);
      }
    }
    emailOtpRecords.push({ ...otpRecord, createdAt: new Date(now) });
  }

  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, email, resetCode, expiresAt: expiresAt.toISOString() });
});

app.get('/api/admin/support/requests', async (req, res) => {
  if (storageUnavailable(res, 'Support requests')) return;
  const requests = mongoReady
    ? cleanDocuments(await SupportRequest.find({}).sort({ createdAt: -1 }))
    : supportRecords.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, requests });
});

app.patch('/api/admin/support/requests/:id', async (req, res) => {
  if (storageUnavailable(res, 'Support requests')) return;
  const requestId = Number(req.params.id);
  const ticketNumber = String(req.params.id || '').trim().toUpperCase();
  const allowedStatuses = ['open', 'assigned', 'resolved'];
  const updates = {};
  if (req.body.status !== undefined) {
    const status = String(req.body.status).trim().toLowerCase();
    if (!allowedStatuses.includes(status)) return res.status(400).json({ success: false, error: 'Choose open, assigned, or resolved status.' });
    updates.status = status;
  }
  if (req.body.assignedAgent !== undefined) updates.assignedAgent = String(req.body.assignedAgent || '').trim().slice(0, 100);
  let agentReply = null;
  const replyText = req.body.reply !== undefined ? req.body.reply : req.body.message;
  if (replyText !== undefined && String(replyText || '').trim()) {
    const message = String(replyText).trim();
    if (message.length > 5000) return res.status(400).json({ success: false, error: 'Agent reply must be 5,000 characters or fewer.' });
    agentReply = {
      id: Date.now(),
      senderRole: 'agent',
      senderName: String(req.body.senderName || updates.assignedAgent || 'Support agent').trim().slice(0, 100),
      message,
      createdAt: new Date().toISOString()
    };
  }
  if (!Object.keys(updates).length && !agentReply) return res.status(400).json({ success: false, error: 'Provide a status, assigned agent, or reply.' });
  let ticket;
  if (mongoReady) {
    const update = { $set: { ...updates, updatedAt: new Date() } };
    if (agentReply) update.$push = { replies: agentReply };
    const match = Number.isSafeInteger(requestId)
      ? { $or: [{ id: requestId }, { ticketNumber }] }
      : { ticketNumber };
    ticket = await SupportRequest.findOneAndUpdate(match, update, { new: true });
  } else {
    ticket = supportRecords.find(item => (Number.isSafeInteger(requestId) && Number(item.id) === requestId)
      || String(item.ticketNumber || formatSupportTicketNumber(item.id)).toUpperCase() === ticketNumber);
    if (ticket) {
      Object.assign(ticket, updates, { updatedAt: new Date().toISOString() });
      if (agentReply) {
        ticket.replies = ticket.replies || [];
        ticket.replies.push(agentReply);
      }
    }
  }
  if (!ticket) return res.status(404).json({ success: false, error: 'Support request not found.' });
  if (agentReply) {
    sendEmailInBackground(
      ticket.email,
      'A KaryaMitra support agent replied',
      `Hello ${ticket.name},\n\n${agentReply.senderName} replied to your support request:\n\n${agentReply.message}`
    );
  }
  res.json({ success: true, request: mongoReady ? cleanDocuments([ticket])[0] : ticket });
});

async function findMessageListing(listingType, listingId) {
  if (listingType === 'service') return mongoReady ? Service.findOne({ id: listingId }).lean() : services.find(item => String(item.id) === listingId);
  if (listingType === 'job') return mongoReady ? Job.findOne({ id: listingId }).lean() : jobs.find(item => String(item.id) === listingId);
  return mongoReady ? Post.findOne({ id: listingId }).lean() : posts.find(item => String(item.id) === listingId);
}

app.post('/api/messages', async (req, res) => {
  if (storageUnavailable(res, 'Direct messages')) return;
  const listingTypeInput = String(req.body.listingType || '').trim().toLowerCase();
  const listingType = ['work'].includes(listingTypeInput) ? 'job'
    : ['post', 'notice', 'help'].includes(listingTypeInput) ? 'community' : listingTypeInput;
  const listingId = String(req.body.listingId || '').trim();
  const senderEmail = normalizeEmail(req.body.senderEmail);
  const senderName = String(req.body.senderName || '').trim().slice(0, 100);
  const text = String(req.body.text || '').trim();
  if (!['service', 'job', 'community'].includes(listingType) || !listingId) {
    return res.status(400).json({ success: false, error: 'A valid listing type and listing ID are required.' });
  }
  if (!isValidEmail(senderEmail)) return res.status(400).json({ success: false, error: 'Sign in with a valid email address to message.' });
  if (!text || text.length > 5000) return res.status(400).json({ success: false, error: 'Message must be between 1 and 5,000 characters.' });

  const listing = await findMessageListing(listingType, listingId);
  if (!listing) return res.status(404).json({ success: false, error: 'Listing not found.' });
  const ownerEmail = normalizeEmail(listing.ownerEmail);
  const ownerName = String(listing.contactName || listing.providerName || '');
  const listingTitle = String(listing.title || 'Listing');
  let existingThread;
  if (req.body.threadId) {
    existingThread = mongoReady
      ? await Message.findOne({ threadId: String(req.body.threadId) }).lean()
      : messageRecords.find(item => item.threadId === String(req.body.threadId));
    if (!existingThread || existingThread.listingType !== listingType || existingThread.listingId !== listingId) {
      return res.status(404).json({ success: false, error: 'Conversation not found.' });
    }
  }
  const participantEmail = normalizeEmail(existingThread ? existingThread.participantEmail : (req.body.participantEmail || senderEmail));
  if (!isValidEmail(participantEmail) || senderEmail !== ownerEmail && senderEmail !== participantEmail) {
    return res.status(403).json({ success: false, error: 'Only the listing owner and conversation participant can reply.' });
  }
  if (!existingThread && participantEmail === ownerEmail) {
    return res.status(400).json({ success: false, error: 'Choose a conversation participant.' });
  }
  const threadId = existingThread ? existingThread.threadId : `${listingType}:${listingId}:${participantEmail}`;
  const participantName = existingThread
    ? existingThread.participantName
    : (participantEmail === senderEmail ? senderName : String(req.body.participantName || '').trim().slice(0, 100));
  const message = {
    id: Date.now(),
    threadId,
    listingType,
    listingId,
    listingTitle,
    ownerEmail,
    ownerName,
    participantEmail,
    participantName,
    senderEmail,
    senderName: senderName || (senderEmail === ownerEmail ? ownerName : participantName),
    text,
    readBy: [senderEmail],
    createdAt: new Date().toISOString()
  };
  const savedMessage = mongoReady ? await Message.create(message) : (messageRecords.push(message), message);
  const recipientEmail = senderEmail === ownerEmail ? participantEmail : ownerEmail;
  sendEmailInBackground(
    recipientEmail,
    `New KaryaMitra message: ${listingTitle}`,
    `${message.senderName || 'A member'} sent you a message about "${listingTitle}":\n\n${text}`,
    `<p>${escapeEmailHtml(message.senderName || 'A member')} sent you a message about <strong>${escapeEmailHtml(listingTitle)}</strong>.</p><p>${escapeEmailHtml(text)}</p>`
  );
  res.status(201).json({ success: true, message: mongoReady ? cleanDocuments([savedMessage])[0] : savedMessage });
});

app.delete('/api/messages/:id', async (req, res) => {
  if (storageUnavailable(res, 'Direct messages')) return;
  const messageId = Number(req.params.id);
  const senderEmail = normalizeEmail(req.body.senderEmail || req.query.senderEmail);
  if (!Number.isSafeInteger(messageId) || !isValidEmail(senderEmail)) {
    return res.status(400).json({ success: false, error: 'A valid message ID and sender email are required.' });
  }
  const deletedMessage = mongoReady
    ? await Message.findOneAndDelete({ id: messageId, senderEmail }).lean()
    : (() => {
      const index = messageRecords.findIndex(item => item.id === messageId && item.senderEmail === senderEmail);
      return index < 0 ? null : messageRecords.splice(index, 1)[0];
    })();
  if (!deletedMessage) return res.status(404).json({ success: false, error: 'Message not found or you are not its sender.' });
  res.json({ success: true, message: 'Message deleted.' });
});

app.get('/api/messages/thread', async (req, res) => {
  if (storageUnavailable(res, 'Direct messages')) return;
  const viewerEmail = normalizeEmail(req.query.viewerEmail);
  if (!isValidEmail(viewerEmail)) return res.status(400).json({ success: false, error: 'A valid viewer email is required.' });
  let query = {};
  if (req.query.threadId) {
    query.threadId = String(req.query.threadId);
  } else {
    const listingTypeInput = String(req.query.listingType || '').trim().toLowerCase();
    const listingType = ['work'].includes(listingTypeInput) ? 'job'
      : ['post', 'notice', 'help'].includes(listingTypeInput) ? 'community' : listingTypeInput;
    const listingId = String(req.query.listingId || '').trim();
    const participantEmail = normalizeEmail(req.query.participantEmail);
    if (!['service', 'job', 'community'].includes(listingType) || !listingId || !isValidEmail(participantEmail)) {
      return res.status(400).json({ success: false, error: 'Provide a thread ID or a valid listing and participant.' });
    }
    query.threadId = `${listingType}:${listingId}:${participantEmail}`;
  }
  let messages = mongoReady
    ? cleanDocuments(await Message.find(query).sort({ createdAt: 1 }))
    : messageRecords.filter(item => item.threadId === query.threadId).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const first = messages[0];
  if (first && viewerEmail !== first.ownerEmail && viewerEmail !== first.participantEmail) {
    return res.status(403).json({ success: false, error: 'You are not a participant in this conversation.' });
  }
  if (mongoReady && first) {
    await Message.updateMany({ threadId: query.threadId }, { $addToSet: { readBy: viewerEmail } });
    messages = cleanDocuments(await Message.find(query).sort({ createdAt: 1 }));
  } else if (first) {
    messageRecords.filter(item => item.threadId === query.threadId).forEach(item => {
      if (!item.readBy.includes(viewerEmail)) item.readBy.push(viewerEmail);
    });
    messages = messages.map(item => ({ ...item, readBy: item.readBy.includes(viewerEmail) ? item.readBy : [...item.readBy, viewerEmail] }));
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, messages });
});

app.post('/api/notifications/clear', async (req, res) => {
  if (storageUnavailable(res, 'Notification clearing')) return;
  const email = normalizeEmail(req.body.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email address is required.' });
  const clearedAt = new Date();
  let user;
  if (mongoReady) {
    user = await User.findOneAndUpdate(
      { email },
      { $set: { notificationsClearedAt: clearedAt } },
      { new: true, runValidators: true }
    ).lean();
    if (user) {
      await Message.updateMany(
        {
          $or: [{ ownerEmail: email }, { participantEmail: email }],
          createdAt: { $lte: clearedAt }
        },
        { $addToSet: { readBy: email } }
      );
    }
  } else {
    user = users.find(item => normalizeEmail(item.email) === email);
    if (user) {
      user.notificationsClearedAt = clearedAt;
      messageRecords.forEach(message => {
        const participates = message.ownerEmail === email || message.participantEmail === email;
        const createdAt = new Date(message.createdAt || 0).getTime();
        if (participates && createdAt <= clearedAt.getTime() && !message.readBy.includes(email)) {
          message.readBy.push(email);
        }
      });
    }
  }
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    notificationsClearedAt: clearedAt.toISOString(),
    user: publicUser(user)
  });
});

app.get('/api/messages/threads', async (req, res) => {
  if (storageUnavailable(res, 'Direct messages')) return;
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email address is required.' });
  const records = mongoReady
    ? cleanDocuments(await Message.find({ $or: [{ ownerEmail: email }, { participantEmail: email }] }).sort({ createdAt: 1 }))
    : messageRecords.filter(item => item.ownerEmail === email || item.participantEmail === email).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const grouped = new Map();
  records.forEach(message => {
    const thread = grouped.get(message.threadId) || {
      threadId: message.threadId,
      listingType: message.listingType,
      listingId: message.listingId,
      listingTitle: message.listingTitle,
      ownerEmail: message.ownerEmail,
      participantEmail: message.participantEmail,
      otherPartyName: email === message.ownerEmail ? message.participantName : message.ownerName,
      otherPartyEmail: email === message.ownerEmail ? message.participantEmail : message.ownerEmail,
      unreadCount: 0,
      lastMessage: null
    };
    thread.lastMessage = message;
    if (message.senderEmail !== email && !(message.readBy || []).includes(email)) thread.unreadCount += 1;
    grouped.set(message.threadId, thread);
  });
  const threads = Array.from(grouped.values()).sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));
  const user = mongoReady
    ? await User.findOne({ email }).select('notificationsClearedAt').lean()
    : users.find(item => normalizeEmail(item.email) === email);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    threads,
    totalUnread: threads.reduce((total, thread) => total + thread.unreadCount, 0),
    notificationsClearedAt: user ? user.notificationsClearedAt || null : null
  });
});

// Jobs Endpoints (Only returns active jobs)
app.get(['/api/jobs', '/api/work'], async (req, res) => {
  if (storageUnavailable(res, 'Live jobs')) return;
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  let list = mongoReady 
    ? cleanDocuments(await Job.find({ status: { $ne: 'fulfilled', $nin: ['deleted', 'fulfilled'] } }).sort({ createdAt: -1 })) 
    : jobs.filter(j => j.status !== 'fulfilled' && j.status !== 'deleted');
  const rankedListings = rankListingsByLocation(list, req.query);
  list = rankedListings.listings;
  const categories = countLiveCategories(list, 'category');
  
  if (q) {
    list = list.filter(j => 
      (j.title && j.title.toLowerCase().includes(q)) || 
      (j.category && j.category.toLowerCase().includes(q)) ||
      (j.location && j.location.toLowerCase().includes(q)) ||
      (j.description && j.description.toLowerCase().includes(q)) ||
      (j.salary && j.salary.toLowerCase().includes(q))
    );
  }

  const locationCounts = countListingsByLocation(list, req.query);
  const jobsWithOwnerVerification = await addOwnerTrustMetadata(list);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    jobs: jobsWithOwnerVerification,
    total: jobsWithOwnerVerification.length,
    ...locationCounts,
    categories
  });
});

// Mark Job as Fulfilled (Helper Found) -> Removes from public board and keeps in user history
app.post('/api/jobs/:id/fulfill', async (req, res) => {
  if (isProductionDeployment && !mongoReady) {
    return res.status(503).json({ success: false, error: 'Job updates are temporarily unavailable because persistent storage is not connected. Please try again later.' });
  }

  const jobId = parseInt(req.params.id, 10);
  if (!Number.isSafeInteger(jobId)) {
    return res.status(400).json({ success: false, error: 'Invalid job id.' });
  }
  const closedTimestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  if (mongoReady) {
    const result = await Job.updateOne({ id: jobId }, { $set: { status: 'fulfilled', closedAt: closedTimestamp } });
    if (!result.matchedCount) return res.status(404).json({ success: false, error: 'Job listing not found.' });
  } else {
    const j = jobs.find(item => item.id === jobId);
    if (!j) return res.status(404).json({ success: false, error: 'Job listing not found.' });
    j.status = 'fulfilled';
    j.closedAt = closedTimestamp;
  }

  res.json({ success: true, message: 'Job marked as fulfilled! Helper found and moved to history.' });
});

async function deleteOwnedListing(req, res, { id, Model, records, type }) {
  const adminRole = getAdminRole(req);
  if (adminRole === 'agent') {
    return res.status(403).json({ success: false, error: 'Support agents cannot delete listings or community posts.' });
  }
  if (storageUnavailable(res, `${type} deletion`)) return;
  if (!Number.isSafeInteger(id)) return res.status(400).json({ success: false, error: 'Invalid listing ID.' });
  const ownerEmail = normalizeEmail(req.body.ownerEmail || req.query.ownerEmail);
  const isAdmin = adminRole === 'owner';
  let deletedOwnerEmail = '';
  if (mongoReady) {
    const listing = await Model.findOne({ id }).select('ownerEmail').lean();
    if (!listing) return res.status(404).json({ success: false, error: `${type} not found.` });
    deletedOwnerEmail = normalizeEmail(listing.ownerEmail);
    if (!isAdmin && (!isValidEmail(ownerEmail) || normalizeEmail(listing.ownerEmail) !== ownerEmail)) {
      return res.status(403).json({ success: false, error: 'Only the listing owner or an administrator can delete this listing.' });
    }
    const deleted = await Model.deleteOne({ id, ...(isAdmin ? {} : { ownerEmail }) });
    if (!deleted.deletedCount) return res.status(404).json({ success: false, error: `${type} not found.` });
  } else {
    const index = records.findIndex(item => item.id === id);
    if (index < 0) return res.status(404).json({ success: false, error: `${type} not found.` });
    deletedOwnerEmail = normalizeEmail(records[index].ownerEmail);
    if (!isAdmin && (!isValidEmail(ownerEmail) || normalizeEmail(records[index].ownerEmail) !== ownerEmail)) {
      return res.status(403).json({ success: false, error: 'Only the listing owner or an administrator can delete this listing.' });
    }
    records.splice(index, 1);
  }
  await recordAdminAudit('listing.deleted', type, id, deletedOwnerEmail, isAdmin ? 'owner' : 'member');
  return res.json({ success: true, message: `${type} deleted successfully.` });
}

// Delete Job
app.delete('/api/jobs/:id', async (req, res) => {
  const jobId = Number(req.params.id);
  return deleteOwnedListing(req, res, { id: jobId, Model: Job, records: jobs, type: 'Job' });
});

// Services Endpoints (Returns active services)
app.get('/api/services', async (req, res) => {
  if (storageUnavailable(res, 'Live services')) return;
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  let list = mongoReady 
    ? cleanDocuments(await Service.find({ status: { $ne: 'deleted' } }).sort({ createdAt: -1 })) 
    : services.filter(s => s.status !== 'deleted');
  const rankedListings = rankListingsByLocation(list, req.query);
  list = rankedListings.listings;
  const categories = countLiveCategories(list, 'category');

  if (q) {
    list = list.filter(s => 
      (s.title && s.title.toLowerCase().includes(q)) || 
      (s.category && s.category.toLowerCase().includes(q)) ||
      (s.description && s.description.toLowerCase().includes(q)) ||
      (s.providerName && s.providerName.toLowerCase().includes(q))
    );
  }

  const locationCounts = countListingsByLocation(list, req.query);
  const servicesWithOwnerVerification = await addOwnerTrustMetadata(list);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    services: servicesWithOwnerVerification,
    total: servicesWithOwnerVerification.length,
    ...locationCounts,
    categories
  });
});

// Delete Service Profile (Owner deletes their work profile)
app.delete('/api/services/:id', async (req, res) => {
  const serviceId = Number(req.params.id);
  return deleteOwnedListing(req, res, { id: serviceId, Model: Service, records: services, type: 'Service' });
});

// Community Posts Endpoints
app.get(['/api/posts', '/api/community'], async (req, res) => {
  if (storageUnavailable(res, 'Live community posts')) return;
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  let list = mongoReady ? cleanDocuments(await Post.find().sort({ createdAt: -1 })) : posts;
  const rankedListings = rankListingsByLocation(list, req.query);
  list = rankedListings.listings;
  const categories = countLiveCategories(list, 'category');

  if (q) {
    list = list.filter(p => 
      (p.title && p.title.toLowerCase().includes(q)) || 
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.detail && p.detail.toLowerCase().includes(q)) ||
      (p.location && p.location.toLowerCase().includes(q))
    );
  }

  const locationCounts = countListingsByLocation(list, req.query);
  const postsWithOwnerVerification = await addOwnerTrustMetadata(list);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    posts: postsWithOwnerVerification,
    total: postsWithOwnerVerification.length,
    ...locationCounts,
    categories
  });
});

app.post('/api/posts/:id/helpful', async (req, res) => {
  if (storageUnavailable(res, 'Helpful votes')) return;
  const postId = Number(req.params.id);
  const email = normalizeEmail(req.body.email);
  if (!Number.isSafeInteger(postId) || !isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'A valid post id and email are required.' });
  }
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => item.email === email);
  if (!user) return res.status(404).json({ success: false, error: 'Account not found.' });
  let post = mongoReady ? await Post.findOne({ id: postId }).lean() : posts.find(item => item.id === postId);
  if (!post) return res.status(404).json({ success: false, error: 'Community post not found.' });
  const helpfulBy = Array.isArray(post.helpfulBy) ? post.helpfulBy : [];
  const alreadyHelpful = helpfulBy.includes(email);
  if (mongoReady) {
    const filter = { id: postId, helpfulBy: alreadyHelpful ? email : { $ne: email } };
    const update = alreadyHelpful
      ? { $pull: { helpfulBy: email }, $inc: { helpfulCount: -1 } }
      : { $addToSet: { helpfulBy: email }, $inc: { helpfulCount: 1 } };
    await Post.updateOne(filter, update);
    post = await Post.findOne({ id: postId }).lean();
  } else {
    post.helpfulBy = alreadyHelpful ? helpfulBy.filter(item => item !== email) : [...helpfulBy, email];
    post.helpfulCount = Math.max(0, (Number(post.helpfulCount) || 0) + (alreadyHelpful ? -1 : 1));
  }
  const isHelpful = (post.helpfulBy || []).includes(email);
  res.json({ success: true, helpful: isHelpful, helpfulCount: Math.max(0, Number(post.helpfulCount) || 0) });
});

app.post('/api/posts/:id/reply', async (req, res) => {
  if (storageUnavailable(res, 'Community replies')) return;
  const postId = Number(req.params.id);
  const email = normalizeEmail(req.body.email);
  const message = String(req.body.message || '').trim();
  if (!Number.isSafeInteger(postId) || !isValidEmail(email) || !message || message.length > 2000) {
    return res.status(400).json({ success: false, error: 'A valid post, email, and reply up to 2,000 characters are required.' });
  }
  const [user, post] = mongoReady
    ? await Promise.all([User.findOne({ email }).lean(), Post.findOne({ id: postId }).lean()])
    : [users.find(item => item.email === email), posts.find(item => item.id === postId)];
  if (!user) return res.status(404).json({ success: false, error: 'Account not found.' });
  if (!post) return res.status(404).json({ success: false, error: 'Community post not found.' });
  const reply = {
    id: crypto.randomUUID(),
    authorName: user.name,
    authorEmail: email,
    message,
    createdAt: new Date()
  };
  if (mongoReady) await Post.updateOne({ id: postId }, { $push: { replies: reply } });
  else {
    if (!Array.isArray(post.replies)) post.replies = [];
    post.replies.push(reply);
  }
  res.status(201).json({ success: true, reply });
});

// Delete Community Post
app.delete('/api/posts/:id', async (req, res) => {
  const postId = Number(req.params.id);
  return deleteOwnedListing(req, res, { id: postId, Model: Post, records: posts, type: 'Community post' });
});

app.post('/api/reports', async (req, res) => {
  if (storageUnavailable(res, 'Reports')) return;
  const targetType = String(req.body.targetType || '').trim().toLowerCase();
  const targetId = String(req.body.targetId || '').trim();
  const targetEmail = normalizeEmail(req.body.targetEmail);
  const reporterEmail = normalizeEmail(req.body.reporterEmail);
  const reason = String(req.body.reason || '').trim();
  const details = String(req.body.details || '').trim();
  if (!['job', 'service', 'community', 'message'].includes(targetType)
    || !targetId || targetId.length > 100
    || !isValidEmail(targetEmail) || !isValidEmail(reporterEmail)
    || reason.length < 2 || reason.length > 120 || details.length > 2000) {
    return res.status(400).json({ success: false, error: 'Provide a valid report target, reason, and optional details up to 2,000 characters.' });
  }
  const reporter = mongoReady
    ? await User.findOne({ email: reporterEmail }).select('email suspended').lean()
    : users.find(item => normalizeEmail(item.email) === reporterEmail);
  if (!reporter) return res.status(404).json({ success: false, error: 'Reporter account not found.' });
  if (reporter.suspended) return res.status(403).json({ success: false, error: 'Suspended accounts cannot submit reports.' });
  if (targetEmail === reporterEmail) return res.status(400).json({ success: false, error: 'You cannot report your own account.' });

  const targetIdNumber = Number(targetId);
  let validTarget = false;
  if (targetType === 'message') {
    if (!Number.isSafeInteger(targetIdNumber)) return res.status(400).json({ success: false, error: 'A valid message ID is required.' });
    const message = mongoReady
      ? await Message.findOne({ id: targetIdNumber }).select('senderEmail ownerEmail participantEmail').lean()
      : messageRecords.find(item => Number(item.id) === targetIdNumber);
    validTarget = Boolean(message
      && normalizeEmail(message.senderEmail) === targetEmail
      && [normalizeEmail(message.ownerEmail), normalizeEmail(message.participantEmail)].includes(reporterEmail));
  } else {
    if (!Number.isSafeInteger(targetIdNumber)) return res.status(400).json({ success: false, error: 'A valid listing ID is required.' });
    const Model = targetType === 'job' ? Job : targetType === 'service' ? Service : Post;
    const records = targetType === 'job' ? jobs : targetType === 'service' ? services : posts;
    const listing = mongoReady
      ? await Model.findOne({ id: targetIdNumber }).select('ownerEmail').lean()
      : records.find(item => item.id === targetIdNumber);
    validTarget = Boolean(listing && normalizeEmail(listing.ownerEmail) === targetEmail);
  }
  if (!validTarget) return res.status(404).json({ success: false, error: 'Report target not found or does not match that owner.' });

  const report = {
    id: Date.now(),
    targetType,
    targetId,
    targetEmail,
    reporterEmail,
    reason,
    details,
    status: 'open',
    createdAt: new Date()
  };
  if (mongoReady) await Report.create(report);
  else reportRecords.unshift(report);
  res.status(201).json({ success: true, report });
});

// User History Endpoint (All jobs active + fulfilled, services, and posts)
app.get('/api/user/history', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const phone = normalizePhone(req.query.phone);
  const email = normalizeEmail(req.query.email);

  const allJobs = mongoReady ? cleanDocuments(await Job.find().sort({ createdAt: -1 })) : jobs;
  const allServices = mongoReady ? cleanDocuments(await Service.find().sort({ createdAt: -1 })) : services;
  const allPosts = mongoReady ? cleanDocuments(await Post.find().sort({ createdAt: -1 })) : posts;

  const isOwner = (item) => {
    const ownerEmail = normalizeEmail(item.ownerEmail);
    if (email && ownerEmail === email) return true;
    if (phone && normalizePhone(item.ownerPhone) === phone) return true;
    return false;
  };

  const myJobs = allJobs.filter(isOwner);
  const activeJobs = myJobs.filter(job => job.status !== 'fulfilled');
  const fulfilledJobs = myJobs.filter(job => job.status === 'fulfilled');
  const myServices = allServices.filter(isOwner).filter(service => service.status !== 'deleted');
  const myPosts = allPosts.filter(isOwner);
  const myBookings = email && mongoReady
    ? cleanDocuments(await Booking.find({ requesterEmail: email }).sort({ createdAt: -1 }))
    : email ? bookingRecords.filter(item => normalizeEmail(item.requesterEmail) === email) : [];
  const myIncomingBookings = email && mongoReady
    ? cleanDocuments(await Booking.find({ providerEmail: email }).sort({ createdAt: -1 }))
    : email ? bookingRecords.filter(item => normalizeEmail(item.providerEmail) === email) : [];
  const myApplications = email && mongoReady
    ? cleanDocuments(await JobApplication.find({ applicantEmail: email }).sort({ createdAt: -1 }))
    : email ? applicationRecords.filter(item => normalizeEmail(item.applicantEmail) === email) : [];

  res.json({
    success: true,
    myJobs,
    activeJobs,
    fulfilledJobs,
    myServices,
    myPosts,
    myBookings,
    myIncomingBookings,
    myApplications,
    jobCount: myJobs.length,
    activeJobCount: activeJobs.length,
    fulfilledJobCount: fulfilledJobs.length,
    serviceCount: myServices.length,
    postCount: myPosts.length,
    bookingCount: myBookings.length,
    applicationCount: myApplications.length
  });
});

// Unified Search Endpoint
app.get('/api/search', async (req, res) => {
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  if (!q) {
    return res.json({ success: true, results: { jobs: [], services: [], posts: [], totalCount: 0 } });
  }

  const allJobs = mongoReady ? cleanDocuments(await Job.find({ status: { $ne: 'fulfilled' } })) : jobs.filter(j => j.status !== 'fulfilled');
  const allServices = mongoReady ? cleanDocuments(await Service.find()) : services;
  const allPosts = mongoReady ? cleanDocuments(await Post.find()) : posts;

  const matchedJobs = allJobs.filter(j => {
    const title = (j.title || '').toLowerCase();
    const desc = (j.description || j.detail || '').toLowerCase();
    const loc = (j.location || '').toLowerCase();
    return title.includes(q) || desc.includes(q) || loc.includes(q);
  });

  const matchedServices = allServices.filter(s => {
    const title = (s.title || s.name || '').toLowerCase();
    const category = (s.category || '').toLowerCase();
    const desc = (s.description || s.detail || '').toLowerCase();
    const prov = (s.providerName || '').toLowerCase();
    return title.includes(q) || category.includes(q) || desc.includes(q) || prov.includes(q);
  });

  const matchedPosts = allPosts.filter(p => {
    const title = (p.title || '').toLowerCase();
    const cat = (p.category || '').toLowerCase();
    const detail = (p.detail || p.content || '').toLowerCase();
    return title.includes(q) || cat.includes(q) || detail.includes(q);
  });

  res.json({
    success: true,
    results: {
      jobs: matchedJobs,
      services: matchedServices,
      posts: matchedPosts,
      totalCount: matchedJobs.length + matchedServices.length + matchedPosts.length
    }
  });
});

// Create Post Endpoint (Handles Job, Service, and Community types)
app.post('/api/post', async (req, res) => {
  if (storageUnavailable(res, 'Posting')) return;

  const { type, title, detail, description, salary, timing, date, time, price, category, location, phone, contactName, name, email } = req.body;
  const postType = String(type || 'job').trim().toLowerCase();
  const postTitle = String(title || '').trim();
  const postDesc = String(description || detail || '').trim();
  const contactEmail = normalizeEmail(email);
  const contactPerson = String(contactName || name || '').trim();
  const contactPhone = String(phone || '').trim();
  const ownerPhone = normalizePhone(contactPhone);
  const postLocation = String(location || '').trim();
  const postDate = String(date || '').trim();
  const submittedTime = String(time || '').trim();
  const postTime = submittedTime === '00:00' ? '' : submittedTime;
  const submittedTiming = String(timing || '').trim();
  const postTiming = [postDate, postTime].filter(Boolean).join(' · ')
    || (submittedTiming === '00:00' ? '' : submittedTiming);
  const parsedLocation = parseLocationMeta(postLocation);
  const locationMeta = {};
  for (const [field, fallback] of Object.entries(parsedLocation)) {
    const rawValue = req.body[field];
    if (rawValue !== undefined && String(rawValue).trim().length > 100) {
      return res.status(400).json({ success: false, error: `${field[0].toUpperCase() + field.slice(1)} must be 100 characters or fewer.` });
    }
    locationMeta[field] = normalizeLocationPart(rawValue, fallback);
  }

  if (!['job', 'work', 'service', 'community', 'help', 'notice'].includes(postType)) {
    return res.status(400).json({ success: false, error: 'Choose a valid post type.' });
  }
  if (!postTitle || postTitle.length > 150) return res.status(400).json({ success: false, error: 'Enter a title up to 150 characters.' });
  if (!contactPerson || contactPerson.length > 100) return res.status(400).json({ success: false, error: 'Enter a contact name up to 100 characters.' });
  if (!isValidEmail(contactEmail)) return res.status(400).json({ success: false, error: 'A valid account email is required to publish a listing.' });
  if (!postLocation || postLocation.length > 200) return res.status(400).json({ success: false, error: 'Enter a location up to 200 characters.' });
  if (postDesc.length > 5000) return res.status(400).json({ success: false, error: 'Description must be 5,000 characters or fewer.' });
  const owner = mongoReady ? await User.findOne({ email: contactEmail }).lean() : users.find(item => item.email === contactEmail);
  if (!owner) return res.status(404).json({ success: false, error: 'Create an account before publishing a listing.' });
  if (owner.suspended) return res.status(403).json({ success: false, error: 'Suspended accounts cannot post listings.' });

  const newId = Date.now();

  if (postType === 'job' || postType === 'work') {
    const newJob = {
      id: newId,
      title: postTitle,
      category: String(category || '').trim().slice(0, 100),
      salary: String(salary || '').trim(),
      date: postDate,
      time: postTime,
      timing: postTiming,
      location: postLocation,
      ...locationMeta,
      phone: contactPhone,
      contactName: contactPerson,
      ownerPhone,
      ownerEmail: contactEmail,
      description: postDesc,
      status: 'active',
      createdAt: new Date().toISOString()
    };

    if (mongoReady) await Job.create(newJob);
    else jobs.unshift(newJob);

    return res.json({ success: true, message: 'Job posted successfully!', job: newJob });
  }

  if (postType === 'service') {
    const iconMap = {
      'Plumbing': '🚰', 'Cleaning': '🧹', 'Electrical': '⚡', 'Carpentry': '🪚',
      'Home Repairs': '🏠', 'Painting': '🎨', 'Appliance Repair': '🔌',
      'Pest Control': '🐜', 'Packers & Movers': '📦', 'Gardening': '🌱'
    };
    const cat = String(category || '').trim();

    const newService = {
      id: newId,
      title: postTitle,
      category: cat,
      icon: iconMap[cat] || '🛠️',
      price: String(price || '').trim(),
      date: postDate,
      time: postTime,
      timing: postTiming,
      providerName: contactPerson,
      phone: contactPhone,
      ownerPhone,
      ownerEmail: contactEmail,
      location: postLocation,
      ...locationMeta,
      description: postDesc,
      rating: null,
      status: 'active',
      createdAt: new Date().toISOString()
    };

    if (mongoReady) await Service.create(newService);
    else services.unshift(newService);

    return res.json({ success: true, message: 'Service listed successfully!', service: newService });
  }

  // Community type
  const newPost = {
    id: newId,
    type: 'community',
    category: String(category || '').trim(),
    title: postTitle,
    detail: postDesc,
    date: postDate,
    time: postTime,
    timing: postTiming,
    contactName: contactPerson,
    phone: contactPhone,
    ownerPhone,
    ownerEmail: contactEmail,
    location: postLocation,
    ...locationMeta,
    helpfulCount: 0,
    helpfulBy: [],
    replies: [],
    createdAt: new Date().toISOString()
  };

  if (mongoReady) await Post.create(newPost);
  else posts.unshift(newPost);

  return res.json({ success: true, message: 'Community post published successfully!', post: newPost });
});

if (require.main === module) {
  initializeBackend().then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`KaryaMitra backend running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
    });
  }).catch((error) => {
    console.error('KaryaMitra backend failed to initialize:', error);
    process.exitCode = 1;
  });
}

module.exports = { app, initializeBackend, sendFreeEmail };
