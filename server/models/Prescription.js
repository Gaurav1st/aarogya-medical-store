const mongoose = require('mongoose');

const medicineItemSchema = new mongoose.Schema({
    medicineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Medicine',
        required: true
    },
    medicineName: {
        type: String,
        required: true
    },
    dosage: {
        type: String,
        required: true
    },
    frequency: {
        type: String,
        required: true
    },
    duration: {
        type: String,
        required: true
    },
    instructions: {
        type: String,
        default: ''
    },
    quantity: {
        type: Number,
        default: 1
    }
}, { _id: false });

const prescriptionSchema = new mongoose.Schema({
    patientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
        required: true
    },
    patientName: {
        type: String,
        required: true
    },
    patientPhone: {
        type: String,
        required: true
    },
    appointmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Appointment',
        required: true
    },
    doctor: {
        type: String,
        required: true
    },
    diagnosis: {
        type: String,
        required: true
    },
    symptoms: {
        type: String,
        default: ''
    },
    medicines: {
        type: [medicineItemSchema],
        default: []
    },
    notes: {
        type: String,
        default: ''
    },
    followUpDate: {
        type: Date,
        default: null
    },
    vitalSigns: {
        bloodPressure: {
            type: String,
            default: ''
        },
        temperature: {
            type: String,
            default: ''
        },
        weight: {
            type: String,
            default: ''
        },
        pulse: {
            type: String,
            default: ''
        }
    },
    labTests: {
        type: [String],
        default: []
    },
    prescriptionNumber: {
        type: String,
        unique: true,
        sparse: true
    },
    pdfUrl: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['Draft', 'Active', 'Completed', 'Cancelled'],
        default: 'Active'
    }
}, {
    timestamps: true
});

// Generate prescription number before saving
prescriptionSchema.pre('save', async function(next) {
    if (!this.prescriptionNumber) {
        const year = new Date().getFullYear();
        const month = String(new Date().getMonth() + 1).padStart(2, '0');
        const count = await mongoose.model('Prescription').countDocuments({
            prescriptionNumber: { $exists: true, $regex: `^RX-${year}${month}` }
        });
        this.prescriptionNumber = `RX-${year}${month}-${String(count + 1).padStart(4, '0')}`;
    }
    next();
});

module.exports = mongoose.model('Prescription', prescriptionSchema);
