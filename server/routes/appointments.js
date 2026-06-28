const express = require("express");
const router = express.Router();

const Appointment = require("../models/Appointment");
const Patient = require("../models/Patient");
const handleError = require("../config/errors");

function validateAppointment(body) {
  if (!body.patientName?.trim()) return "Patient name is required";
  if (!body.phone?.trim()) return "Phone number is required";
  if (!/^\d{10}$/.test(body.phone.trim())) return "Phone must be exactly 10 digits";
  if (!body.date) return "Date is required";
  if (!body.timeSlot) return "Time slot is required";
  if (!body.doctor) return "Doctor selection is required";
  return null;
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
    const validationError = validateAppointment(req.body);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    await upsertOnlinePatient(req.body);
    const appointment = await Appointment.create(req.body);

    res.status(201).json({
      success: true,
      message: "Appointment Booked Successfully",
      data: appointment,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// UPDATE Appointment (status + payment fields)
router.put("/:id", async (req, res) => {
  try {
    const update = {};

    if (req.body.status) {
      const allowed = ["Pending", "Confirmed", "Completed", "Cancelled"];
      if (!allowed.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment status",
        });
      }
      update.status = req.body.status;

      // Auto-assign token when confirming
      if (req.body.status === "Confirmed") {
        const appt = await Appointment.findById(req.params.id);
        if (appt && !appt.tokenNumber) {
          const lastToken = await Appointment.findOne({
            date: appt.date,
            tokenNumber: { $ne: null },
          }).sort({ tokenNumber: -1 });
          update.tokenNumber = lastToken ? lastToken.tokenNumber + 1 : 1;
        }
      }
    }

    if (req.body.paymentStatus !== undefined) {
      const allowed = ["Pending", "Paid", "Free"];
      if (!allowed.includes(req.body.paymentStatus)) {
        return res.status(400).json({ success: false, message: "Invalid payment status" });
      }
      update.paymentStatus = req.body.paymentStatus;
    }

    if (req.body.paymentMethod !== undefined) {
      const allowed = ["Cash", "UPI", "Card", ""];
      if (!allowed.includes(req.body.paymentMethod)) {
        return res.status(400).json({ success: false, message: "Invalid payment method" });
      }
      update.paymentMethod = req.body.paymentMethod;
    }

    if (req.body.consultationFee !== undefined) {
      const fee = Number(req.body.consultationFee);
      if (isNaN(fee) || fee < 0) {
        return res.status(400).json({ success: false, message: "Invalid consultation fee" });
      }
      update.consultationFee = fee;
    }

    if (!Object.keys(update).length) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update",
      });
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
      message: "Updated Successfully",
      data: appointment,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// GET Revenue Stats
router.get("/stats/revenue", async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const allAppointments = await Appointment.find({});

    const todayRevenue = allAppointments
      .filter((a) => a.date === today && a.paymentStatus === "Paid")
      .reduce((sum, a) => sum + (a.consultationFee || 0), 0);

    const pendingAmount = allAppointments
      .filter((a) => a.paymentStatus === "Pending" && a.status !== "Cancelled")
      .reduce((sum, a) => sum + (a.consultationFee || 0), 0);

    const pendingCount = allAppointments.filter(
      (a) => a.paymentStatus === "Pending" && a.status !== "Cancelled"
    ).length;

    res.json({
      success: true,
      data: { todayRevenue, pendingAmount, pendingCount },
    });
  } catch (error) {
    handleError(res, error);
  }
});

// SEARCH Appointments by Phone
router.get("/search", async (req, res) => {
  try {
    const { phone } = req.query;
    
    if (!phone || !/^\d{10}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Valid 10-digit phone number is required",
      });
    }

    const appointments = await Appointment.find({ phone })
      .sort({ createdAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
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
