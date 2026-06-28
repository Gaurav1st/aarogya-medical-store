const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
    patientName: {
        type: String,
        required: [true, 'Patient name is required'],
        trim: true
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required']
    },
    date: {
        type: String,
        required: [true, 'Date is required']
    },
    timeSlot: {
        type: String,
        required: [true, 'Time slot is required']
    },
    doctor: {
        type: String,
        required: [true, 'Doctor selection is required']
    },
    symptoms: {
        type: String,
        default: 'Not specified'
    },
    status: {
        type: String,
        enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'],
        default: 'Pending'
    },
    isFollowUp: {
        type: Boolean,
        default: false
    },
    followUpNotes: {
        type: String,
        default: ''
    }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt dates
});

module.exports = mongoose.model('Appointment', appointmentSchema);