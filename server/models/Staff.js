const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const staffSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Staff name is required'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        trim: true,
        lowercase: true
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: 6
    },
    role: {
        type: String,
        enum: ['Admin', 'Doctor', 'Pharmacist', 'Receptionist', 'Nurse', 'Assistant'],
        required: true
    },
    department: {
        type: String,
        default: ''
    },
    specialization: {
        type: String,
        default: ''
    },
    qualification: {
        type: String,
        default: ''
    },
    experience: {
        type: Number,
        default: 0
    },
    joiningDate: {
        type: Date,
        default: Date.now
    },
    salary: {
        type: Number,
        default: 0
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
    emergencyContact: {
        name: {
            type: String,
            default: ''
        },
        phone: {
            type: String,
            default: ''
        },
        relation: {
            type: String,
            default: ''
        }
    },
    avatar: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'On Leave', 'Suspended'],
        default: 'Active'
    },
    permissions: {
        type: [String],
        default: []
    },
    performance: {
        totalAppointments: {
            type: Number,
            default: 0
        },
        totalPrescriptions: {
            type: Number,
            default: 0
        },
        averageRating: {
            type: Number,
            default: 0
        },
        totalRatings: {
            type: Number,
            default: 0
        }
    },
    lastLogin: {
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

// Hash password before saving
staffSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    this.password = await bcrypt.hash(this.password, 10);
    next();
});

// Method to compare password
staffSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Set default permissions based on role
staffSchema.pre('save', function(next) {
    if (this.isNew && this.permissions.length === 0) {
        const rolePermissions = {
            'Admin': ['all'],
            'Doctor': ['appointments', 'patients', 'prescriptions', 'queue'],
            'Pharmacist': ['medicines', 'prescriptions', 'suppliers'],
            'Receptionist': ['appointments', 'patients', 'queue'],
            'Nurse': ['patients', 'appointments'],
            'Assistant': ['medicines', 'suppliers']
        };
        this.permissions = rolePermissions[this.role] || [];
    }
    next();
});

module.exports = mongoose.model('Staff', staffSchema);
