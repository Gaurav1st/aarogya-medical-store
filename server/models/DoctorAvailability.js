const mongoose = require('mongoose');

const doctorAvailabilitySchema = new mongoose.Schema({
  workingDays: {
    type: [String],
    default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  },
  startTime: {
    type: String,
    default: '09:00'
  },
  endTime: {
    type: String,
    default: '21:00'
  },
  lunchBreakStart: {
    type: String,
    default: '13:00'
  },
  lunchBreakEnd: {
    type: String,
    default: '14:00'
  },
  weeklyOff: {
    type: String,
    default: 'Sunday'
  },
  leaveDates: {
    type: [String],
    default: []
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('DoctorAvailability', doctorAvailabilitySchema);
