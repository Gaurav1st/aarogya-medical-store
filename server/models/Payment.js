const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    appointmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Appointment',
        required: true
    },
    patientName: {
        type: String,
        required: true
    },
    phone: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    paymentMethod: {
        type: String,
        enum: ['Cash', 'UPI', 'Card', 'Netbanking'],
        required: true
    },
    paymentGateway: {
        type: String,
        enum: ['Razorpay', 'Manual'],
        default: 'Manual'
    },
    transactionId: {
        type: String,
        default: ''
    },
    orderId: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['Pending', 'Completed', 'Failed', 'Refunded'],
        default: 'Pending'
    },
    paymentDate: {
        type: Date,
        default: null
    },
    invoiceNumber: {
        type: String,
        unique: true,
        sparse: true
    },
    invoiceUrl: {
        type: String,
        default: ''
    },
    refundAmount: {
        type: Number,
        default: 0
    },
    refundDate: {
        type: Date,
        default: null
    },
    notes: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// Generate invoice number before saving
paymentSchema.pre('save', async function(next) {
    if (!this.invoiceNumber && this.status === 'Completed') {
        const year = new Date().getFullYear();
        const count = await mongoose.model('Payment').countDocuments({
            invoiceNumber: { $exists: true, $regex: `^INV-${year}` }
        });
        this.invoiceNumber = `INV-${year}-${String(count + 1).padStart(4, '0')}`;
    }
    next();
});

module.exports = mongoose.model('Payment', paymentSchema);
