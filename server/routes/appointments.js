const express = require("express");
const router = express.Router();

const Appointment = require("../models/Appointment");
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

async function upsertOnlinePatient(appointmentData) {
  const historyEntry = {
    date: appointmentData.date,
    doctor: appointmentData.doctor,
    symptoms: appointmentData.symptoms || "Not specified",
    notes: `Appointment booked for ${appointmentData.timeSlot}`,
  };

  const existingPatient = await Patient.findOne({ phone: appointmentData.phone });

  if (existingPatient) {
    existingPatient.name = appointmentData.patientName;
    existingPatient.doctor = appointmentData.doctor;
    existingPatient.lastVisit = appointmentData.date;
    existingPatient.disease = appointmentData.symptoms || existingPatient.disease;
    if (existingPatient.patientType !== "Walk-in") {
      existingPatient.patientType = "Online";
    }
    existingPatient.history.unshift(historyEntry);
    await existingPatient.save();
    return existingPatient;
  }

  return Patient.create({
    name: appointmentData.patientName,
    phone: appointmentData.phone,
    doctor: appointmentData.doctor,
    lastVisit: appointmentData.date,
    disease: appointmentData.symptoms || "",
    patientType: "Online",
    notes: "Created automatically from online appointment booking",
    history: [historyEntry],
  });
}

// GET All Appointments
router.get("/", async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.doctor) {
      filter.doctor = { $regex: req.query.doctor.trim(), $options: "i" };
    }

    if (req.query.search) {
      const term = req.query.search.trim();
      filter.$or = [
        { patientName: { $regex: term, $options: "i" } },
        { phone: { $regex: term, $options: "i" } },
        { doctor: { $regex: term, $options: "i" } },
      ];
    }

    const appointments = await Appointment.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// ADD Appointment
router.post("/", async (req, res) => {
  try {
    const appointment = await Appointment.create(req.body);
    await upsertOnlinePatient(req.body);

    res.status(201).json({
      success: true,
      message: "Appointment Booked Successfully",
      data: appointment,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// UPDATE Appointment Status
router.put("/:id", async (req, res) => {
  try {
    const update = {};

    if (req.body.status) {
      update.status = req.body.status;
    }

    const appointment = await Appointment.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment Not Found",
      });
    }

    res.json({
      success: true,
      message: "Status Updated Successfully",
      data: appointment,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// DELETE Appointment
router.delete("/:id", async (req, res) => {
  try {
    const appointment = await Appointment.findByIdAndDelete(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment Not Found",
      });
    }

    res.json({
      success: true,
      message: "Appointment Deleted Successfully",
    });
  } catch (error) {
    handleError(res, error);
  }
});

module.exports = router;
