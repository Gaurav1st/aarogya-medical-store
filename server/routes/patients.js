const express = require("express");
const router = express.Router();

const Patient = require("../models/Patient");

function handleError(res, error) {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  return res.status(500).json({
    success: false,
    message: error.message,
  });
}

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
    doctor: body.doctor?.trim() || "",
    lastVisit: body.lastVisit || new Date().toISOString().split("T")[0],
    patientType: "Walk-in",
    notes: body.notes?.trim() || "",
    history: body.history || [],
  };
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
      doctor: req.body.doctor?.trim() ?? existing.doctor,
      lastVisit: req.body.lastVisit ?? existing.lastVisit,
      notes: req.body.notes?.trim() ?? existing.notes,
    };

    if (existing.patientType === "Walk-in" && req.body.patientType !== "Online") {
      update.patientType = "Walk-in";
    } else if (req.body.patientType) {
      update.patientType = req.body.patientType;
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

// DELETE PATIENT
router.delete("/:id", async (req, res) => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient Not Found",
      });
    }

    res.json({
      success: true,
      message: "Patient Deleted Successfully",
    });
  } catch (error) {
    handleError(res, error);
  }
});

module.exports = router;
