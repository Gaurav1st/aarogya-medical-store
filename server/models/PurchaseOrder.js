const mongoose = require('mongoose');

const purchaseItemSchema = new mongoose.Schema({
    medicineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Medicine',
        required: true
    },
    medicineName: {
        type: String,
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        min: 1
    },
    unitPrice: {
        type: Number,
        required: true,
        min: 0
    },
    total: {
        type: Number,
        required: true
    },
    batchNumber: {
        type: String,
        default: ''
    },
    expiryDate: {
        type: Date,
        required: true
    }
}, { _id: false });

const purchaseOrderSchema = new mongoose.Schema({
    orderNumber: {
        type: String,
        unique: true,
        sparse: true
    },
    supplierId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Supplier',
        required: true
    },
    supplierName: {
        type: String,
        required: true
    },
    items: {
        type: [purchaseItemSchema],
        required: true
    },
    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },
    orderDate: {
        type: Date,
        default: Date.now
    },
    expectedDeliveryDate: {
        type: Date,
        required: true
    },
    actualDeliveryDate: {
        type: Date,
        default: null
    },
    status: {
        type: String,
        enum: ['Pending', 'Ordered', 'Partial', 'Received', 'Cancelled'],
        default: 'Pending'
    },
    paymentStatus: {
        type: String,
        enum: ['Pending', 'Partial', 'Paid'],
        default: 'Pending'
    },
    paymentMethod: {
        type: String,
        enum: ['Cash', 'Bank Transfer', 'Cheque', 'UPI'],
        default: 'Bank Transfer'
    },
    notes: {
        type: String,
        default: ''
    },
    receivedItems: {
        type: [purchaseItemSchema],
        default: []
    },
    createdBy: {
        type: String,
        default: 'Admin'
    }
}, {
    timestamps: true
});

// Generate order number before saving
purchaseOrderSchema.pre('save', async function(next) {
    if (!this.orderNumber) {
        const year = new Date().getFullYear();
        const count = await mongoose.model('PurchaseOrder').countDocuments({
            orderNumber: { $exists: true, $regex: `^PO-${year}` }
        });
        this.orderNumber = `PO-${year}-${String(count + 1).padStart(4, '0')}`;
    }
    next();
});

module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema);
