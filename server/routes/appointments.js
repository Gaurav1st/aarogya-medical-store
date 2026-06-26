const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');

// @route   POST /api/appointments
// @desc    Create a new appointment (Used by Patient on Frontend)
router.post('/', async (req, res) => {
    try {
        const { patientName, phone, date, timeSlot, doctor, symptoms } = req.body;

        // Create and save the new appointment to the database
        const newAppointment = await Appointment.create({
            patientName,
            phone,
            date,
            timeSlot,
            doctor,
            symptoms
        });

        res.status(201).json({
            success: true,
            message: 'Appointment booked successfully',
            data: newAppointment
        });
    } catch (error) {
        console.error("Booking Error:", error);
        res.status(500).json({ success: false, message: 'Server Error. Could not book appointment.' });
    }
});

// @route   GET /api/appointments
// @desc    Get all appointments (We will use this for the Admin Dashboard later)
router.get('/', async (req, res) => {
    try {
        // Fetch all appointments, sorted by newest first
        const appointments = await Appointment.find().sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: appointments });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error. Could not fetch appointments.' });
    }
});

module.exports = router;