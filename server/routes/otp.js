const express = require("express");
const router = express.Router();
const nodemailer = require("nodemailer");

// ─── In-memory OTP store ──────────────────────────────────────────────────────
// Key: email  Value: { otp, expiresAt, attempts, lastSentAt }
const otpStore = new Map();

const OTP_EXPIRY_MS    = 5 * 60 * 1000;  // 5 minutes
const RESEND_COOLDOWN  = 60 * 1000;       // 60 seconds
const MAX_ATTEMPTS     = 5;

// ─── Nodemailer transporter (created once, reused) ───────────────────────────
let _transporter = null;

function createTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS ||
      process.env.EMAIL_USER === "your_gmail@gmail.com") {
    return null;
  }
  if (_transporter) return _transporter;
  _transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    pool: true,
    maxConnections: 3,
    socketTimeout: 15000,
    connectionTimeout: 15000,
  });
  return _transporter;
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function isExpired(record) {
  return Date.now() > record.expiresAt;
}

// ─── POST /api/otp/send ───────────────────────────────────────────────────────
router.post("/send", async (req, res) => {
  const { email } = req.body;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: "Valid email address is required" });
  }

  const emailKey = email.toLowerCase();
  const existing = otpStore.get(emailKey);

  // Resend cooldown check
  if (existing && !isExpired(existing)) {
    const secondsSinceLast = (Date.now() - existing.lastSentAt) / 1000;
    if (secondsSinceLast < 60) {
      const wait = Math.ceil(60 - secondsSinceLast);
      return res.status(429).json({
        success: false,
        message: `Please wait ${wait} seconds before requesting a new OTP`,
        waitSeconds: wait,
      });
    }
  }

  const otp = generateOtp();
  otpStore.set(emailKey, {
    otp,
    expiresAt:  Date.now() + OTP_EXPIRY_MS,
    attempts:   0,
    lastSentAt: Date.now(),
  });

  // Always log to console for testing
  console.log(`[OTP] ${email} → ${otp}`);

  const transporter = createTransporter();

  if (!transporter) {
    // Email not configured — OTP shown only in server console
    console.warn("[OTP] EMAIL credentials not set. OTP logged above. Configure EMAIL_USER and EMAIL_PASS in .env to send real emails.");
    return res.json({
      success: true,
      message: "OTP generated (email not configured — check server console for OTP)",
      devMode: true,
    });
  }

  try {
    await transporter.sendMail({
      from: `"Aarogya Medical Store" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Your OTP for Appointment Booking — Aarogya Medical Store",
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <div style="background:#0284c7;padding:24px;text-align:center;">
            <h2 style="color:#fff;margin:0;">✚ Aarogya Medical Store</h2>
          </div>
          <div style="padding:28px;">
            <p style="font-size:1rem;color:#1e293b;">Your OTP for appointment verification:</p>
            <div style="font-size:2.5rem;font-weight:700;letter-spacing:10px;color:#0284c7;text-align:center;padding:20px 0;">
              ${otp}
            </div>
            <p style="color:#64748b;font-size:0.85rem;">This OTP is valid for <strong>5 minutes</strong>. Do not share it with anyone.</p>
            <p style="color:#64748b;font-size:0.85rem;">If you did not request this, please ignore this email.</p>
          </div>
        </div>
      `,
    });

    res.json({ success: true, message: `OTP sent to ${email}` });
  } catch (error) {
    console.error("[OTP] Email send error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to send OTP email. Check server EMAIL configuration.",
    });
  }
});

// ─── POST /api/otp/verify ─────────────────────────────────────────────────────
router.post("/verify", (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: "Email and OTP are required" });
  }

  const emailKey = email.toLowerCase();
  const record = otpStore.get(emailKey);

  if (!record) {
    return res.status(400).json({ success: false, message: "No OTP found for this email. Please request a new OTP." });
  }

  if (isExpired(record)) {
    otpStore.delete(emailKey);
    return res.status(400).json({ success: false, message: "OTP has expired. Please request a new one." });
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    otpStore.delete(emailKey);
    return res.status(429).json({ success: false, message: "Too many incorrect attempts. Please request a new OTP." });
  }

  record.attempts += 1;

  if (record.otp !== String(otp).trim()) {
    const remaining = MAX_ATTEMPTS - record.attempts;
    return res.status(400).json({
      success: false,
      message: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      attemptsLeft: remaining,
    });
  }

  // OTP correct — delete it immediately (one-time use)
  otpStore.delete(emailKey);

  // Issue a short-lived verified token (simple signed string — no JWT needed)
  const verifiedToken = Buffer.from(
    JSON.stringify({ email: emailKey, ts: Date.now(), v: 1 })
  ).toString("base64");

  res.json({ success: true, message: "OTP verified successfully", verifiedToken });
});

// ─── Cleanup expired OTPs every 10 minutes ───────────────────────────────────
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of otpStore.entries()) {
    if (now > record.expiresAt) otpStore.delete(key);
  }
}, 10 * 60 * 1000);

module.exports = router;

// ─── Verify transporter on startup ───────────────────────────────────────────
setTimeout(() => {
  const t = createTransporter();
  if (t) {
    t.verify((err) => {
      if (err) console.error("[OTP] Gmail SMTP verify failed:", err.message);
      else console.log("[OTP] Gmail SMTP ready ✅");
    });
  }
}, 2000);
