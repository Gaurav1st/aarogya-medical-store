const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const Patient = require("../models/Patient");
const handleError = require("../config/errors");

const REPORTS_DIR = path.join(__dirname, "..", "uploads", "reports");
const ALLOWED_REPORT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

fs.mkdirSync(REPORTS_DIR, { recursive: true });

function sanitizeFileName(fileName) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, REPORTS_DIR);
  },
  filename: (_req, file, cb) => {
    const uniquePrefix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniquePrefix}-${sanitizeFileName(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_REPORT_TYPES.has(file.mimetype)) {
      return cb(new Error("Only PDF, JPG, and PNG files are allowed"));
    }
    cb(null, true);
  },
});

function buildPatientFilter(query) {
  const filter = {};

  if (query.type === "online") {
    filter.patientType = "Online";
  } else if (query.type === "walkin") {
    filter.patientType = "Walk-in";
  }

  if (query.search) {
    const term = query.search.trim();
    filter.$or = [
      { name: { $regex: term, $options: "i" } },
      { phone: { $regex: term, $options: "i" } },
      { doctor: { $regex: term, $options: "i" } },
      { disease: { $regex: term, $options: "i" } },
    ];
  }

  return filter;
}

function buildWalkInPayload(body) {
  return {
    name: body.name?.trim(),
    phone: body.phone?.trim(),
    age: Number(body.age) || 0,
    gender: body.gender || "Male",
    address: body.address?.trim() || "",
    disease: body.disease?.trim() || "",
    prescription: body.prescription?.trim() || "",
    doctor: body.doctor?.trim() || "",
    lastVisit: body.lastVisit || new Date().toISOString().split("T")[0],
    patientType: "Walk-in",
    notes: body.notes?.trim() || "",
    history: buildHistoryArray(body.history),
  };
}

function buildHistoryEntry(entry = {}) {
  return {
    date: entry.date || "",
    doctor: entry.doctor || "",
    symptoms: entry.symptoms || "",
    prescription: entry.prescription || "",
    notes: entry.notes || "",
  };
}

function buildHistoryArray(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history.map((entry) => buildHistoryEntry(entry));
}

function removeFileIfExists(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

function validatePatientPayload(payload) {
  if (!payload.name) {
    return "Patient name is required";
  }
  if (!payload.phone) {
    return "Phone number is required";
  }
  return null;
}

// GET ALL PATIENTS
router.get("/", async (req, res) => {
  try {
    const patients = await Patient.find(buildPatientFilter(req.query)).sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: patients.length,
      data: patients,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// GET ONLINE PATIENTS
router.get("/online", async (req, res) => {
  try {
    const patients = await Patient.find({ patientType: "Online" }).sort({
      createdAt: -1,
    });

    res.json({
      success: true,
      count: patients.length,
      data: patients,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// GET WALK-IN PATIENTS
router.get("/walkin", async (req, res) => {
  try {
    const patients = await Patient.find({ patientType: "Walk-in" }).sort({
      createdAt: -1,
    });

    res.json({
      success: true,
      count: patients.length,
      data: patients,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// GET SINGLE PATIENT (history view)
router.get("/:id", async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient Not Found",
      });
    }

    res.json({
      success: true,
      data: patient,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// ADD WALK-IN PATIENT
router.post("/", async (req, res) => {
  try {
    const payload = buildWalkInPayload(req.body);
    const validationError = validatePatientPayload(payload);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const patient = await Patient.create(payload);

    res.status(201).json({
      success: true,
      message: "Patient Added Successfully",
      data: patient,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// UPDATE PATIENT
router.put("/:id", async (req, res) => {
  try {
    const existing = await Patient.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Patient Not Found",
      });
    }

    const update = {
      name: req.body.name?.trim() ?? existing.name,
      phone: req.body.phone?.trim() ?? existing.phone,
      age: req.body.age !== undefined ? Number(req.body.age) : existing.age,
      gender: req.body.gender ?? existing.gender,
      address: req.body.address?.trim() ?? existing.address,
      disease: req.body.disease?.trim() ?? existing.disease,
      prescription: req.body.prescription?.trim() ?? existing.prescription,
      doctor: req.body.doctor?.trim() ?? existing.doctor,
      lastVisit: req.body.lastVisit ?? existing.lastVisit,
      notes: req.body.notes?.trim() ?? existing.notes,
    };

    if (existing.patientType === "Walk-in" && req.body.patientType !== "Online") {
      update.patientType = "Walk-in";
    } else if (req.body.patientType) {
      update.patientType = req.body.patientType;
    }

    if (req.body.history?.$push && typeof req.body.history.$push === "object") {
      update.$push = {
        history: {
          $each: [buildHistoryEntry(req.body.history.$push)],
          $position: 0,
        },
      };
    } else if (Array.isArray(req.body.history)) {
      update.history = buildHistoryArray(req.body.history);
    }

    const patient = await Patient.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });

    res.json({
      success: true,
      message: "Patient Updated Successfully",
      data: patient,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// UPLOAD PATIENT REPORT
router.post("/:id/reports", (req, res) => {
  upload.single("reportFile")(req, res, async (error) => {
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Report file is required",
      });
    }

    try {
      const patient = await Patient.findById(req.params.id);

      if (!patient) {
        removeFileIfExists(req.file.path);
        return res.status(404).json({
          success: false,
          message: "Patient Not Found",
        });
      }

      const report = {
        fileName: req.file.originalname,
        storedFileName: req.file.filename,
        filePath: `/uploads/reports/${req.file.filename}`,
        reportType: req.body.reportType?.trim() || "Other",
        mimeType: req.file.mimetype,
        uploadDate: new Date().toISOString().split("T")[0],
      };

      patient.reports.unshift(report);
      await patient.save();

      res.status(201).json({
        success: true,
        message: "Report uploaded successfully",
        data: patient.reports[0],
      });
    } catch (uploadError) {
      removeFileIfExists(req.file.path);
      handleError(res, uploadError);
    }
  });
});

// DELETE PATIENT REPORT
router.delete("/:id/reports/:reportId", async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient Not Found",
      });
    }

    const report = patient.reports.id(req.params.reportId);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report Not Found",
      });
    }

    removeFileIfExists(path.join(REPORTS_DIR, report.storedFileName));
    report.deleteOne();
    await patient.save();

    res.json({
      success: true,
      message: "Report deleted successfully",
    });
  } catch (error) {
    handleError(res, error);
  }
});

// DELETE PATIENT
router.delete("/:id", async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient Not Found",
      });
    }

    patient.reports.forEach((report) => {
      removeFileIfExists(path.join(REPORTS_DIR, report.storedFileName));
    });

    await patient.deleteOne();

    res.json({
      success: true,
      message: "Patient Deleted Successfully",
    });
  } catch (error) {
    handleError(res, error);
  }
});

module.exports = router;
