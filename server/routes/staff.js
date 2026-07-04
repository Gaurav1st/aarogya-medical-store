const express = require('express');
const router = express.Router();
const Staff = require('../models/Staff');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Generate JWT token
const generateToken = (staffId) => {
    return jwt.sign({ staffId }, process.env.JWT_SECRET || 'your-secret-key', {
        expiresIn: '7d'
    });
};

// Staff login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const staff = await Staff.findOne({ email });
        if (!staff) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        if (staff.status !== 'Active') {
            return res.status(403).json({
                success: false,
                message: 'Account is not active'
            });
        }

        const isMatch = await staff.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Update last login
        staff.lastLogin = new Date();
        await staff.save();

        const token = generateToken(staff._id);

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                token,
                staff: {
                    id: staff._id,
                    name: staff.name,
                    email: staff.email,
                    role: staff.role,
                    permissions: staff.permissions,
                    avatar: staff.avatar
                }
            }
        });
    } catch (error) {
        console.error('Error during login:', error);
        res.status(500).json({
            success: false,
            message: 'Login failed',
            error: error.message
        });
    }
});

// Create new staff member
router.post('/create', async (req, res) => {
    try {
        const staff = await Staff.create(req.body);
        res.status(201).json({
            success: true,
            message: 'Staff member created successfully',
            data: staff
        });
    } catch (error) {
        console.error('Error creating staff:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create staff member',
            error: error.message
        });
    }
});

// Get all staff members
router.get('/all', async (req, res) => {
    try {
        const { role, status, department } = req.query;
        
        let filter = {};
        if (role) filter.role = role;
        if (status) filter.status = status;
        if (department) filter.department = department;

        const staff = await Staff.find(filter)
            .select('-password')
            .sort({ name: 1 });

        res.status(200).json({
            success: true,
            data: staff
        });
    } catch (error) {
        console.error('Error fetching staff:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch staff',
            error: error.message
        });
    }
});

// Get staff member by ID
router.get('/:staffId', async (req, res) => {
    try {
        const staff = await Staff.findById(req.params.staffId)
            .select('-password');

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        res.status(200).json({
            success: true,
            data: staff
        });
    } catch (error) {
        console.error('Error fetching staff:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch staff',
            error: error.message
        });
    }
});

// Update staff member
router.put('/:staffId', async (req, res) => {
    try {
        const { password, ...updateData } = req.body;
        
        const staff = await Staff.findByIdAndUpdate(
            req.params.staffId,
            updateData,
            { new: true }
        ).select('-password');

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Staff member updated successfully',
            data: staff
        });
    } catch (error) {
        console.error('Error updating staff:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update staff',
            error: error.message
        });
    }
});

// Delete staff member
router.delete('/:staffId', async (req, res) => {
    try {
        const staff = await Staff.findByIdAndDelete(req.params.staffId);

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Staff member deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting staff:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete staff',
            error: error.message
        });
    }
});

// Update staff status
router.put('/:staffId/status', async (req, res) => {
    try {
        const { status } = req.body;
        const staff = await Staff.findByIdAndUpdate(
            req.params.staffId,
            { status },
            { new: true }
        ).select('-password');

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Staff status updated successfully',
            data: staff
        });
    } catch (error) {
        console.error('Error updating staff status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update staff status',
            error: error.message
        });
    }
});

// Get staff performance
router.get('/:staffId/performance', async (req, res) => {
    try {
        const staff = await Staff.findById(req.params.staffId);
        
        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        // Get appointment count for doctors
        if (staff.role === 'Doctor') {
            const appointmentCount = await Appointment.countDocuments({
                doctor: staff.name,
                status: 'Completed'
            });

            const prescriptionCount = await Prescription.countDocuments({
                doctor: staff.name
            });

            staff.performance.totalAppointments = appointmentCount;
            staff.performance.totalPrescriptions = prescriptionCount;
            await staff.save();
        }

        res.status(200).json({
            success: true,
            data: staff.performance
        });
    } catch (error) {
        console.error('Error fetching staff performance:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch staff performance',
            error: error.message
        });
    }
});

// Get staff schedule (appointments for today)
router.get('/:staffId/schedule', async (req, res) => {
    try {
        const { date } = req.query;
        const staff = await Staff.findById(req.params.staffId);
        
        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        const today = date || new Date().toISOString().split('T')[0];
        
        let appointments = [];
        if (staff.role === 'Doctor') {
            appointments = await Appointment.find({
                doctor: staff.name,
                date: today
            }).sort({ timeSlot: 1 });
        }

        res.status(200).json({
            success: true,
            data: {
                date: today,
                appointments
            }
        });
    } catch (error) {
        console.error('Error fetching staff schedule:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch staff schedule',
            error: error.message
        });
    }
});

// Rate staff member
router.post('/:staffId/rate', async (req, res) => {
    try {
        const { rating } = req.body;
        const staff = await Staff.findById(req.params.staffId);

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        if (rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: 'Rating must be between 1 and 5'
            });
        }

        // Update average rating
        const totalRatings = staff.performance.totalRatings + 1;
        const currentTotal = staff.performance.averageRating * staff.performance.totalRatings;
        const newAverage = (currentTotal + rating) / totalRatings;

        staff.performance.averageRating = newAverage;
        staff.performance.totalRatings = totalRatings;
        await staff.save();

        res.status(200).json({
            success: true,
            message: 'Rating submitted successfully',
            data: staff.performance
        });
    } catch (error) {
        console.error('Error rating staff:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to rate staff',
            error: error.message
        });
    }
});

// Get staff statistics
router.get('/stats', async (req, res) => {
    try {
        const totalStaff = await Staff.countDocuments();
        const activeStaff = await Staff.countDocuments({ status: 'Active' });
        const onLeaveStaff = await Staff.countDocuments({ status: 'On Leave' });

        const staffByRole = await Staff.aggregate([
            { $group: { _id: '$role', count: { $sum: 1 } } }
        ]);

        const staffByDepartment = await Staff.aggregate([
            { $group: { _id: '$department', count: { $sum: 1 } } }
        ]);

        const topPerformers = await Staff.find({ status: 'Active' })
            .sort({ 'performance.averageRating': -1 })
            .limit(5)
            .select('name role performance.averageRating');

        res.status(200).json({
            success: true,
            data: {
                totalStaff,
                activeStaff,
                onLeaveStaff,
                staffByRole,
                staffByDepartment,
                topPerformers
            }
        });
    } catch (error) {
        console.error('Error fetching staff statistics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch staff statistics',
            error: error.message
        });
    }
});

// Reset staff password
router.post('/:staffId/reset-password', async (req, res) => {
    try {
        const { newPassword } = req.body;
        const staff = await Staff.findById(req.params.staffId);

        if (!staff) {
            return res.status(404).json({
                success: false,
                message: 'Staff member not found'
            });
        }

        staff.password = newPassword;
        await staff.save();

        res.status(200).json({
            success: true,
            message: 'Password reset successfully'
        });
    } catch (error) {
        console.error('Error resetting password:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to reset password',
            error: error.message
        });
    }
});

module.exports = router;
