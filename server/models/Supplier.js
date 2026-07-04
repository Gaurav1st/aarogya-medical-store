const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Supplier name is required'],
        trim: true
    },
    contactPerson: {
        type: String,
        required: [true, 'Contact person is required'],
        trim: true
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true
    },
    email: {
        type: String,
        trim: true,
        lowercase: true
    },
    address: {
        type: String,
        default: ''
    },
    city: {
        type: String,
        default: ''
    },
    state: {
        type: String,
        default: ''
    },
    pincode: {
        type: String,
        default: ''
    },
    gstNumber: {
        type: String,
        default: '',
        trim: true
    },
    panNumber: {
        type: String,
        default: '',
        trim: true
    },
    licenseNumber: {
        type: String,
        default: '',
        trim: true
    },
    paymentTerms: {
        type: String,
        default: 'Net 30'
    },
    rating: {
        type: Number,
        min: 0,
        max: 5,
        default: 0
    },
    totalOrders: {
        type: Number,
        default: 0
    },
    totalAmount: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Blacklisted'],
        default: 'Active'
    },
    notes: {
        type: String,
        default: ''
    },
    categories: {
        type: [String],
        default: []
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Supplier', supplierSchema);
