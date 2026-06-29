const express = require("express");
const router  = express.Router();
const https   = require("https");

// ─── In-memory OTP store ──────────────────────────────────────────────────────
const otpStore = new Map();

const OTP_EXPIRY_MS   = 5 * 60 * 1000;  // 5 minutes
const RESEND_COOLDOWN = 60 * 1000;       // 60 seconds
const MAX_ATTEMPTS    = 5;

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function isExpired(record) {
  return Date.now() > record.expiresAt;
}

// ─── Brevo API HTTP helper ────────────────────────────────────────────────────
async function sendBrevoEmail(toEmail, otp) {
  return new Promise((resolve, reject) => {
    if (!process.env.BREVO_API_KEY) {
      return reject(new Error("BREVO_API_KEY not set"));
    }

    const payload = JSON.stringify({
      to: [{ email: toEmail }],
      sender: { email: process.env.BREVO_FROM_EMAIL || "dwivedisonal88@gmail.com", name: "Aarogya Medical Store" },
      subject: "Your OTP for Appointment Booking — Aarogya Medical Store",
      htmlContent: `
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

    const options = {
      hostname: "api.brevo.com",
      port:     443,
      path:     "/v3/smtp/email",
      method:   "POST",
      headers:  {
        "Content-Type":  "application/json",
        "Content-Length": Buffer.byteLength(payload),
        "api-key":       process.env.BREVO_API_KEY,
      },
      timeout: 10000,
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ ok: true });
        } else {
          reject(new Error(`Brevo API error: ${res.statusCode} - ${data}`));
        }
      });
    });

    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Brevo API request timeout"));
    });

    req.write(payload);
    req.end();
  });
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

  // If no API key, just log to console (dev mode)
  if (!process.env.BREVO_API_KEY) {
    console.warn("[OTP] BREVO_API_KEY not set. OTP logged to console only (dev mode).");
    return res.json({
      success: true,
      message: "OTP generated (dev mode — check server console)",
      devMode: true,
    });
  }

  try {
    await sendBrevoEmail(email, otp);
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
