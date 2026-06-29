const express  = require("express");
const router   = express.Router();
const nodemailer = require("nodemailer");

// ─── In-memory OTP store ──────────────────────────────────────────────────────
const otpStore = new Map();

const OTP_EXPIRY_MS   = 5 * 60 * 1000;  // 5 minutes
const RESEND_COOLDOWN = 60 * 1000;       // 60 seconds
const MAX_ATTEMPTS    = 5;

// ─── Brevo SMTP transporter (created once, reused) ───────────────────────────
let _transporter = null;

function getTransporter() {
  if (!process.env.BREVO_SMTP_USER || !process.env.BREVO_SMTP_PASS) return null;
  if (_transporter) return _transporter;
  _transporter = nodemailer.createTransport({
    host:   "smtp-relay.brevo.com",
    port:   587,
    secure: false,
    auth: {
      user: process.env.BREVO_SMTP_USER,
      pass: process.env.BREVO_SMTP_PASS,
    },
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

  // 60s resend cooldown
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

  console.log(`[OTP] ${email} → ${otp}`);

  const transporter = getTransporter();

  if (!transporter) {
    console.warn("[OTP] Brevo credentials not set. OTP logged to console only.");
    return res.json({ success: true, message: "OTP generated (dev mode — check server console)", devMode: true });
  }

  try {
    await transporter.sendMail({
      from:    `"Aarogya Medical Store" <${process.env.BREVO_FROM_EMAIL}>`,
      to:      email,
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
  } catch (err) {
    console.error("[OTP] Send error:", err.message);
    res.status(500).json({ success: false, message: "Failed to send OTP email. Please try again." });
  }
});

// ─── POST /api/otp/verify ─────────────────────────────────────────────────────
router.post("/verify", (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: "Email and OTP are required" });
  }

  const emailKey = email.toLowerCase();
  const record   = otpStore.get(emailKey);

  if (!record) {
    return res.status(400).json({ success: false, message: "No OTP found. Please request a new OTP." });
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

  otpStore.delete(emailKey);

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
