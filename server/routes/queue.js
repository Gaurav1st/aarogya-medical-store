const express = require("express");
const router = express.Router();
const Appointment = require("../models/Appointment");
const handleError = require("../config/errors");

// ─── In-memory queue state (resets daily on server restart) ───────────────────
const queueState = {
  status: "Closed",          // Consulting | Paused | Lunch Break | Closed
  currentToken: 0,           // token number currently being seen
  avgConsultMins: 10,        // average minutes per patient
  schedule: {
    clinicStart: "09:00",
    clinicEnd:   "21:00",
    lunchStart:  "13:00",
    lunchEnd:    "14:00",
  },
  lunchStartedAt: null,      // Date.now() when lunch started
  pausedAt: null,            // Date.now() when paused
  extraDelayMins: 0,         // accumulated extra delay (pause time, etc.)
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayStr() {
  // Use local date to match appointment date strings entered by admin
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function getTokensSortedToday() {
  const appts = await Appointment.find({
    date: todayStr(),
    tokenNumber: { $ne: null },
    status: { $nin: ["Cancelled"] },
  }).sort({ tokenNumber: 1 });
  return appts;
}

function lunchRemainingMins() {
  if (queueState.status !== "Lunch Break" || !queueState.lunchStartedAt) return 0;
  const lunchDurationMs =
    (parseTimeToMins(queueState.schedule.lunchEnd) -
      parseTimeToMins(queueState.schedule.lunchStart)) *
    60000;
  const elapsed = Date.now() - queueState.lunchStartedAt;
  const remaining = lunchDurationMs - elapsed;
  return remaining > 0 ? Math.ceil(remaining / 60000) : 0;
}

function parseTimeToMins(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function calcETA(peopleAhead) {
  let mins = peopleAhead * queueState.avgConsultMins + queueState.extraDelayMins;
  if (queueState.status === "Lunch Break") {
    mins += lunchRemainingMins();
  }
  if (mins <= 0) return "Your turn soon";
  if (mins < 60) return `~${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `~${h}h ${m}m` : `~${h}h`;
}

// ─── GET /api/queue/state ─────────────────────────────────────────────────────
router.get("/state", async (req, res) => {
  try {
    const tokens = await getTokensSortedToday();
    const waiting = tokens.filter(
      (a) => a.tokenNumber > queueState.currentToken && a.status !== "Completed"
    );
    const completed = tokens.filter((a) => a.status === "Completed");

    // avg wait of completed patients (simple: completedCount * avgConsult)
    const avgWait =
      completed.length > 0
        ? `~${Math.round(completed.length * queueState.avgConsultMins)} min total`
        : "-";

    res.json({
      success: true,
      data: {
        status: queueState.status,
        currentToken: queueState.currentToken,
        avgConsultMins: queueState.avgConsultMins,
        schedule: queueState.schedule,
        waitingCount: waiting.length,
        completedCount: completed.length,
        lunchRemainingMins: lunchRemainingMins(),
        avgWait,
        extraDelayMins: queueState.extraDelayMins,
      },
    });
  } catch (error) {
    handleError(res, error);
  }
});

// ─── GET /api/queue/patient?phone=XXXXXXXXXX ──────────────────────────────────
router.get("/patient", async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) return res.status(400).json({ success: false, message: "Phone required" });

    const today = todayStr();
    const appt = await Appointment.findOne({
      phone,
      date: today,
      tokenNumber: { $ne: null },
      status: { $nin: ["Cancelled", "Completed"] },
    }).sort({ tokenNumber: 1 });

    if (!appt) {
      return res.json({ success: true, data: null });
    }

    const peopleAhead = Math.max(0, appt.tokenNumber - queueState.currentToken - 1);
    const eta = calcETA(peopleAhead);

    res.json({
      success: true,
      data: {
        tokenNumber: appt.tokenNumber,
        currentToken: queueState.currentToken,
        peopleAhead,
        eta,
        queueStatus: queueState.status,
        patientName: appt.patientName,
        lunchRemainingMins: lunchRemainingMins(),
      },
    });
  } catch (error) {
    handleError(res, error);
  }
});

// ─── POST /api/queue/action ───────────────────────────────────────────────────
router.post("/action", async (req, res) => {
  try {
    const { action } = req.body;

    if (action === "start") {
      queueState.status = "Consulting";
      queueState.currentToken = 0;
      queueState.extraDelayMins = 0;
      queueState.lunchStartedAt = null;
      queueState.pausedAt = null;
    }

    else if (action === "next") {
      const tokens = await getTokensSortedToday();
      const next = tokens.find(
        (a) => a.tokenNumber > queueState.currentToken && a.status !== "Completed"
      );
      if (next) {
        queueState.currentToken = next.tokenNumber;
        queueState.status = "Consulting";
        await Appointment.findByIdAndUpdate(next._id, { status: "Completed" });
      }
    }

    else if (action === "previous") {
      if (queueState.currentToken > 1) {
        queueState.currentToken = queueState.currentToken - 1;
        queueState.status = "Consulting";
      }
    }

    else if (action === "skip") {
      const tokens = await getTokensSortedToday();
      // find next token after current, skip one
      const remaining = tokens.filter(
        (a) => a.tokenNumber > queueState.currentToken && a.status !== "Completed"
      );
      if (remaining.length > 1) {
        queueState.currentToken = remaining[1].tokenNumber;
        queueState.status = "Consulting";
        await Appointment.findByIdAndUpdate(remaining[1]._id, { status: "Completed" });
      } else if (remaining.length === 1) {
        // only one left, skip means move past them
        queueState.currentToken = remaining[0].tokenNumber;
      }
    }

    else if (action === "complete") {
      const tokens = await getTokensSortedToday();
      const cur = tokens.find((a) => a.tokenNumber === queueState.currentToken);
      if (cur) {
        await Appointment.findByIdAndUpdate(cur._id, { status: "Completed" });
      }
      queueState.status = "Consulting";
    }

    else if (action === "pause") {
      queueState.status = "Paused";
      queueState.pausedAt = Date.now();
    }

    else if (action === "resume") {
      if (queueState.pausedAt) {
        const pausedMins = Math.ceil((Date.now() - queueState.pausedAt) / 60000);
        queueState.extraDelayMins += pausedMins;
        queueState.pausedAt = null;
      }
      queueState.status = "Consulting";
    }

    else if (action === "lunch_start") {
      queueState.status = "Lunch Break";
      queueState.lunchStartedAt = Date.now();
    }

    else if (action === "lunch_end") {
      queueState.status = "Consulting";
      queueState.lunchStartedAt = null;
    }

    else if (action === "close") {
      queueState.status = "Closed";
    }

    else if (action === "update_schedule") {
      const { avgConsultMins, clinicStart, clinicEnd, lunchStart, lunchEnd } = req.body;
      if (avgConsultMins) queueState.avgConsultMins = Number(avgConsultMins);
      if (clinicStart)    queueState.schedule.clinicStart = clinicStart;
      if (clinicEnd)      queueState.schedule.clinicEnd   = clinicEnd;
      if (lunchStart)     queueState.schedule.lunchStart  = lunchStart;
      if (lunchEnd)       queueState.schedule.lunchEnd    = lunchEnd;
    }

    else {
      return res.status(400).json({ success: false, message: "Unknown action" });
    }

    res.json({ success: true, data: { status: queueState.status, currentToken: queueState.currentToken } });
  } catch (error) {
    handleError(res, error);
  }
});

module.exports = router;
