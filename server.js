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
app.use(bodyParser.json());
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
  role: String,
  location: String,
  verified: Boolean,
  phoneVerified: Boolean,
  trustScore: { type: Number, default: null },
  ratingCount: { type: Number, default: 0 },
  language: { type: String, default: 'en-US' },
  voiceEnabled: { type: Boolean, default: false },
  lastLoginAt: Date,
  actions: [String],
}, { timestamps: true });

const jobSchema = new mongoose.Schema({
  id: Number,
  title: String,
  salary: String,
  timing: String,
  location: String,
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
  providerName: String,
  phone: String,
  ownerPhone: String,
  ownerEmail: String,
  location: String,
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
  contactName: String,
  phone: String,
  ownerPhone: String,
  ownerEmail: String,
  location: String,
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
    authMode: ready ? 'password' : 'unavailable'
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
  const location = String(req.body.location || 'Hyderabad, Telangana').trim().slice(0, 120) || 'Hyderabad, Telangana';

  if (!trimmedName || !normalizedEmail || !trimmedPassword || trimmedPassword.length < 6) {
    return res.status(400).json({ success: false, error: 'Full name, valid email, and a password of at least 6 characters are required.' });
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
    role: 'Customer',
    location,
    verified: false,
    phoneVerified: false,
    trustScore: null,
    ratingCount: 0,
    language: 'en-US',
    voiceEnabled: false,
    lastLoginAt: new Date(),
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

  const lastLoginAt = new Date();
  if (mongoReady) await User.updateOne({ email: normalizedEmail }, { $set: { lastLoginAt } });
  else user.lastLoginAt = lastLoginAt;

  res.json({
    success: true,
    message: 'Logged in successfully!',
    user: publicUser({ ...user, lastLoginAt })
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
    id: user.id, name: user.name, email: user.email, phone: user.phone || '', location: user.location || '', role: user.role || 'Customer',
    emailVerified: Boolean(user.verified), verified: Boolean(user.verified || user.phoneVerified), phoneVerified: Boolean(user.phoneVerified),
    trustScore: typeof user.trustScore === 'number' ? user.trustScore : null,
    ratingCount: user.ratingCount || 0, language: user.language || 'en-US', voiceEnabled: user.voiceEnabled === true,
    active, lastLoginAt: user.lastLoginAt || null
  };
}

function matchesCity(location, city) {
  if (!city) return true;
  return String(location || '').toLowerCase().includes(String(city).trim().toLowerCase());
}

async function addOwnerPhoneVerification(listings) {
  const ownerEmails = Array.from(new Set(listings.map(item => normalizeEmail(item.ownerEmail)).filter(Boolean)));
  if (!ownerEmails.length) return listings.map(item => ({ ...item, ownerPhoneVerified: false }));
  const owners = mongoReady
    ? await User.find({ email: { $in: ownerEmails } }).select('email phoneVerified').lean()
    : users.filter(user => ownerEmails.includes(normalizeEmail(user.email)));
  const verificationByEmail = new Map(owners.map(user => [normalizeEmail(user.email), Boolean(user.phoneVerified)]));
  return listings.map(item => ({
    ...item,
    ownerPhoneVerified: verificationByEmail.get(normalizeEmail(item.ownerEmail)) === true
  }));
}

app.get('/api/user/profile', async (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'A valid email is required.' });
  const user = mongoReady ? await User.findOne({ email }).lean() : users.find(item => item.email === email);
  if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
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
  if (req.body.language !== undefined) {
    const language = String(req.body.language).trim();
    if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(language)) return res.status(400).json({ success: false, error: 'Choose a valid assistant language.' });
    updates.language = language;
  }
  if (req.body.voiceEnabled !== undefined) {
    if (typeof req.body.voiceEnabled !== 'boolean') return res.status(400).json({ success: false, error: 'Voice preference must be true or false.' });
    updates.voiceEnabled = req.body.voiceEnabled;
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
  let totalUsers;
  let activeJobs;
  let activeServices;
  let totalPosts;
  let ratings;
  if (mongoReady) {
    [totalUsers, activeJobs, activeServices, totalPosts, ratings] = await Promise.all([
      User.countDocuments(),
      Job.countDocuments({ status: 'active' }),
      Service.countDocuments({ status: { $ne: 'deleted' } }),
      Post.countDocuments(),
      Feedback.aggregate([{ $group: { _id: null, avgRating: { $avg: '$rating' } } }])
    ]);
  } else {
    totalUsers = users.length;
    activeJobs = jobs.filter(job => job.status === 'active').length;
    activeServices = services.filter(service => service.status !== 'deleted').length;
    totalPosts = posts.length;
    ratings = feedbackRecords.map(item => item.rating);
  }
  const avgRating = Array.isArray(ratings)
    ? (ratings.length ? ratings.reduce((sum, item) => sum + (typeof item === 'number' ? item : item.avgRating), 0) / ratings.length : null)
    : null;
  res.json({ success: true, totalUsers, activeJobs, activeServices, totalPosts, avgRating });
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
  const list = mongoReady
    ? cleanDocuments(await JobApplication.find({ applicantEmail: email }).sort({ createdAt: -1 }))
    : applicationRecords.filter(item => item.applicantEmail === email);
  res.json({ success: true, applications: list });
});

app.post('/api/feedback', async (req, res) => {
  if (storageUnavailable(res, 'Feedback')) return;
  const authorEmail = normalizeEmail(req.body.authorEmail);
  const targetEmail = normalizeEmail(req.body.targetEmail);
  const type = String(req.body.type || '').trim();
  const recordId = Number(req.body.recordId);
  const score = Number(req.body.rating);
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

function adminAuthorized(req, res) {
  if (isProductionDeployment && !process.env.ADMIN_ACCESS_KEY) {
    res.status(503).json({ success: false, error: 'Admin support access is not configured.' });
    return false;
  }
  const expectedKey = process.env.ADMIN_ACCESS_KEY || (!isProductionDeployment ? 'karyamitra-admin-dev' : '');
  const suppliedKey = String(req.get('x-admin-key') || '');
  const expectedBuffer = Buffer.from(expectedKey);
  const suppliedBuffer = Buffer.from(suppliedKey);
  if (!expectedBuffer.length || expectedBuffer.length !== suppliedBuffer.length
    || !crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    res.status(401).json({ success: false, error: 'A valid admin key is required.' });
    return false;
  }
  return true;
}

app.use('/api/admin', (req, res, next) => {
  if (!adminAuthorized(req, res)) return;
  next();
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
      User.find({}).select('name email phone phoneVerified location verified lastLoginAt').lean(),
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
      verified: Boolean(user.verified || user.phoneVerified), lastLoginAt: user.lastLoginAt || null
    }));
    allJobs = jobs.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    allServices = services.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    allPosts = posts.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    recentHelpLogs = helpLogRecords.slice(0, 100);
    supportRequests = supportRecords.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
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
  const allowedStatuses = ['open', 'assigned', 'resolved'];
  const updates = {};
  if (req.body.status !== undefined) {
    if (!allowedStatuses.includes(req.body.status)) return res.status(400).json({ success: false, error: 'Choose open, assigned, or resolved status.' });
    updates.status = req.body.status;
  }
  if (req.body.assignedAgent !== undefined) updates.assignedAgent = String(req.body.assignedAgent || '').trim().slice(0, 100);
  let agentReply = null;
  if (req.body.message !== undefined) {
    const message = String(req.body.message || '').trim();
    if (!message || message.length > 5000) return res.status(400).json({ success: false, error: 'Agent reply must be between 1 and 5,000 characters.' });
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
    ticket = await SupportRequest.findOneAndUpdate({ id: requestId }, update, { new: true });
  } else {
    ticket = supportRecords.find(item => item.id === requestId);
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
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, threads, totalUnread: threads.reduce((total, thread) => total + thread.unreadCount, 0) });
});

// Jobs Endpoints (Only returns active jobs)
app.get(['/api/jobs', '/api/work'], async (req, res) => {
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  const city = req.query.city ? req.query.city.trim() : '';
  let list = mongoReady 
    ? cleanDocuments(await Job.find({ status: { $ne: 'fulfilled', $nin: ['deleted', 'fulfilled'] } }).sort({ createdAt: -1 })) 
    : jobs.filter(j => j.status !== 'fulfilled' && j.status !== 'deleted');
  list = list.filter(job => matchesCity(job.location, city));
  
  if (q) {
    list = list.filter(j => 
      (j.title && j.title.toLowerCase().includes(q)) || 
      (j.location && j.location.toLowerCase().includes(q)) ||
      (j.description && j.description.toLowerCase().includes(q)) ||
      (j.salary && j.salary.toLowerCase().includes(q))
    );
  }

  const jobsWithOwnerVerification = await addOwnerPhoneVerification(list);
  res.json({ success: true, jobs: jobsWithOwnerVerification, total: jobsWithOwnerVerification.length });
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

// Delete Job
app.delete('/api/jobs/:id', async (req, res) => {
  const jobId = parseInt(req.params.id, 10);

  if (mongoReady) {
    await Job.deleteOne({ id: jobId });
  } else {
    jobs = jobs.filter(j => j.id !== jobId);
  }

  res.json({ success: true, message: 'Job listing removed successfully.' });
});

// Services Endpoints (Returns active services)
app.get('/api/services', async (req, res) => {
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  const city = req.query.city ? req.query.city.trim() : '';
  let list = mongoReady 
    ? cleanDocuments(await Service.find({ status: { $ne: 'deleted' } }).sort({ createdAt: -1 })) 
    : services.filter(s => s.status !== 'deleted');
  list = list.filter(service => matchesCity(service.location, city));

  if (q) {
    list = list.filter(s => 
      (s.title && s.title.toLowerCase().includes(q)) || 
      (s.category && s.category.toLowerCase().includes(q)) ||
      (s.description && s.description.toLowerCase().includes(q)) ||
      (s.providerName && s.providerName.toLowerCase().includes(q))
    );
  }

  const servicesWithOwnerVerification = await addOwnerPhoneVerification(list);
  res.json({ success: true, services: servicesWithOwnerVerification, total: servicesWithOwnerVerification.length });
});

// Delete Service Profile (Owner deletes their work profile)
app.delete('/api/services/:id', async (req, res) => {
  const serviceId = parseInt(req.params.id, 10);

  if (mongoReady) {
    await Service.deleteOne({ id: serviceId });
  } else {
    services = services.filter(s => s.id !== serviceId);
  }

  res.json({ success: true, message: 'Service work profile deleted successfully!' });
});

// Community Posts Endpoints
app.get(['/api/posts', '/api/community'], async (req, res) => {
  const q = req.query.q ? req.query.q.trim().toLowerCase() : '';
  const city = req.query.city ? req.query.city.trim() : '';
  let list = mongoReady ? cleanDocuments(await Post.find().sort({ createdAt: -1 })) : posts;
  list = list.filter(post => matchesCity(post.location, city));

  if (q) {
    list = list.filter(p => 
      (p.title && p.title.toLowerCase().includes(q)) || 
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.detail && p.detail.toLowerCase().includes(q)) ||
      (p.location && p.location.toLowerCase().includes(q))
    );
  }

  const postsWithOwnerVerification = await addOwnerPhoneVerification(list);
  res.json({ success: true, posts: postsWithOwnerVerification, total: postsWithOwnerVerification.length });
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
  const postId = parseInt(req.params.id, 10);
  if (mongoReady) await Post.deleteOne({ id: postId });
  else posts = posts.filter(p => p.id !== postId);

  res.json({ success: true, message: 'Community post removed.' });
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

  const { type, title, detail, description, salary, timing, price, category, location, phone, contactName, name, email } = req.body;
  const postType = String(type || 'job').trim().toLowerCase();
  const postTitle = String(title || '').trim();
  const postDesc = String(description || detail || '').trim();
  const contactEmail = normalizeEmail(email);
  const contactPerson = String(contactName || name || '').trim();
  const contactPhone = String(phone || '').trim();
  const ownerPhone = normalizePhone(contactPhone);
  const postLocation = String(location || '').trim();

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

  const newId = Date.now();

  if (postType === 'job' || postType === 'work') {
    const newJob = {
      id: newId,
      title: postTitle,
      salary: String(salary || '').trim(),
      timing: String(timing || '').trim(),
      location: postLocation,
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
      providerName: contactPerson,
      phone: contactPhone,
      ownerPhone,
      ownerEmail: contactEmail,
      location: postLocation,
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
    contactName: contactPerson,
    phone: contactPhone,
    ownerPhone,
    ownerEmail: contactEmail,
    location: postLocation,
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
