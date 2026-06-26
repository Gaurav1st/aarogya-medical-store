const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');

// Get all
router.get('/', async (req, res) => {
    try {
        const appointments = await Appointment.find().sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: appointments });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// POST new
router.post('/', async (req, res) => {
    try {
        const newAppointment = await Appointment.create(req.body);
        res.status(201).json({ success: true, data: newAppointment });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// Update Status (Confirm)
router.put('/:id', async (req, res) => {
    try {
        await Appointment.findByIdAndUpdate(req.params.id, { status: req.body.status });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ success: false }); }
});

// Delete
router.delete('/:id', async (req, res) => {
    try {
        await Appointment.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (error) { res.status(500).json({ success: false }); }
});

module.exports = router;