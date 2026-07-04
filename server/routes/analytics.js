const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const Patient = require('../models/Patient');
const Medicine = require('../models/Medicine');
const Prescription = require('../models/Prescription');

// Get overall dashboard statistics
router.get('/dashboard', async (req, res) => {
    try {
        const today = new Date();
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const startOfYear = new Date(today.getFullYear(), 0, 1);

        // Today's stats
        const todayAppointments = await Appointment.countDocuments({
            date: today.toISOString().split('T')[0]
        });

        const todayRevenue = await Payment.aggregate([
            {
                $match: {
                    status: 'Completed',
                    paymentDate: {
                        $gte: new Date(today.setHours(0, 0, 0, 0))
                    }
                }
            },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);

        // Monthly stats
        const monthlyAppointments = await Appointment.countDocuments({
            createdAt: { $gte: startOfMonth }
        });

        const monthlyRevenue = await Payment.aggregate([
            {
                $match: {
                    status: 'Completed',
                    paymentDate: { $gte: startOfMonth }
                }
            },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);

        // Yearly stats
        const yearlyAppointments = await Appointment.countDocuments({
            createdAt: { $gte: startOfYear }
        });

        const yearlyRevenue = await Payment.aggregate([
            {
                $match: {
                    status: 'Completed',
                    paymentDate: { $gte: startOfYear }
                }
            },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);

        // Total patients
        const totalPatients = await Patient.countDocuments();

        // Total medicines
        const totalMedicines = await Medicine.countDocuments();
        const lowStockMedicines = await Medicine.countDocuments({ status: 'Low Stock' });
        const outOfStockMedicines = await Medicine.countDocuments({ status: 'Out of Stock' });

        // Appointment status breakdown
        const appointmentStatuses = await Appointment.aggregate([
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]);

        res.status(200).json({
            success: true,
            data: {
                today: {
                    appointments: todayAppointments,
                    revenue: todayRevenue[0]?.total || 0
                },
                monthly: {
                    appointments: monthlyAppointments,
                    revenue: monthlyRevenue[0]?.total || 0
                },
                yearly: {
                    appointments: yearlyAppointments,
                    revenue: yearlyRevenue[0]?.total || 0
                },
                patients: {
                    total: totalPatients
                },
                medicines: {
                    total: totalMedicines,
                    lowStock: lowStockMedicines,
                    outOfStock: outOfStockMedicines
                },
                appointmentStatuses: appointmentStatuses
            }
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch dashboard statistics',
            error: error.message
        });
    }
});

// Revenue analytics with date range
router.get('/revenue', async (req, res) => {
    try {
        const { startDate, endDate, groupBy } = req.query;
        
        let matchStage = { status: 'Completed' };
        if (startDate || endDate) {
            matchStage.paymentDate = {};
            if (startDate) matchStage.paymentDate.$gte = new Date(startDate);
            if (endDate) matchStage.paymentDate.$lte = new Date(endDate);
        }

        let groupStage;
        if (groupBy === 'day') {
            groupStage = {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$paymentDate' } },
                    total: { $sum: '$amount' },
                    count: { $sum: 1 }
                }
            };
        } else if (groupBy === 'month') {
            groupStage = {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
                    total: { $sum: '$amount' },
                    count: { $sum: 1 }
                }
            };
        } else {
            groupStage = {
                $group: {
                    _id: '$paymentMethod',
                    total: { $sum: '$amount' },
                    count: { $sum: 1 }
                }
            };
        }

        const revenue = await Payment.aggregate([
            { $match: matchStage },
            groupStage,
            { $sort: { _id: 1 } }
        ]);

        res.status(200).json({
            success: true,
            data: revenue
        });
    } catch (error) {
        console.error('Error fetching revenue analytics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch revenue analytics',
            error: error.message
        });
    }
});

// Patient statistics
router.get('/patients', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        let matchStage = {};
        if (startDate || endDate) {
            matchStage.createdAt = {};
            if (startDate) matchStage.createdAt.$gte = new Date(startDate);
            if (endDate) matchStage.createdAt.$lte = new Date(endDate);
        }

        // New patients over time
        const newPatients = await Patient.aggregate([
            { $match: matchStage },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // Patient type distribution
        const patientTypes = await Patient.aggregate([
            { $group: { _id: '$patientType', count: { $sum: 1 } } }
        ]);

        // Gender distribution
        const genderDistribution = await Patient.aggregate([
            { $group: { _id: '$gender', count: { $sum: 1 } } }
        ]);

        // Age groups
        const ageGroups = await Patient.aggregate([
            {
                $bucket: {
                    groupBy: '$age',
                    boundaries: [0, 18, 30, 45, 60, 100],
                    default: 'Unknown',
                    output: { count: { $sum: 1 } }
                }
            }
        ]);

        // Repeat patients (patients with multiple appointments)
        const repeatPatients = await Appointment.aggregate([
            {
                $group: {
                    _id: '$phone',
                    count: { $sum: 1 }
                }
            },
            { $match: { count: { $gt: 1 } } },
            { $count: 'total' }
        ]);

        res.status(200).json({
            success: true,
            data: {
                newPatientsOverTime: newPatients,
                patientTypes: patientTypes,
                genderDistribution: genderDistribution,
                ageGroups: ageGroups,
                repeatPatients: repeatPatients[0]?.total || 0
            }
        });
    } catch (error) {
        console.error('Error fetching patient statistics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch patient statistics',
            error: error.message
        });
    }
});

// Popular medicines
router.get('/medicines', async (req, res) => {
    try {
        const { startDate, endDate, limit = 10 } = req.query;
        
        let matchStage = {};
        if (startDate || endDate) {
            matchStage.createdAt = {};
            if (startDate) matchStage.createdAt.$gte = new Date(startDate);
            if (endDate) matchStage.createdAt.$lte = new Date(endDate);
        }

        // Most prescribed medicines
        const popularMedicines = await Prescription.aggregate([
            { $match: matchStage },
            { $unwind: '$medicines' },
            {
                $group: {
                    _id: '$medicines.medicineName',
                    count: { $sum: 1 },
                    totalQuantity: { $sum: '$medicines.quantity' }
                }
            },
            { $sort: { count: -1 } },
            { $limit: parseInt(limit) }
        ]);

        // Medicine category distribution
        const categoryDistribution = await Medicine.aggregate([
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        // Low stock medicines
        const lowStockMedicines = await Medicine.find({ status: 'Low Stock' })
            .select('name category quantity')
            .sort({ quantity: 1 })
            .limit(10);

        // Out of stock medicines
        const outOfStockMedicines = await Medicine.find({ status: 'Out of Stock' })
            .select('name category')
            .limit(10);

        res.status(200).json({
            success: true,
            data: {
                popularMedicines,
                categoryDistribution,
                lowStockMedicines,
                outOfStockMedicines
            }
        });
    } catch (error) {
        console.error('Error fetching medicine analytics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch medicine analytics',
            error: error.message
        });
    }
});

// Appointment trends
router.get('/appointments', async (req, res) => {
    try {
        const { startDate, endDate, groupBy = 'day' } = req.query;
        
        let matchStage = {};
        if (startDate || endDate) {
            matchStage.createdAt = {};
            if (startDate) matchStage.createdAt.$gte = new Date(startDate);
            if (endDate) matchStage.createdAt.$lte = new Date(endDate);
        }

        let groupStage;
        if (groupBy === 'day') {
            groupStage = {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    count: { $sum: 1 }
                }
            };
        } else if (groupBy === 'month') {
            groupStage = {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
                    count: { $sum: 1 }
                }
            };
        } else {
            groupStage = {
                $group: {
                    _id: '$timeSlot',
                    count: { $sum: 1 }
                }
            };
        }

        const appointmentTrends = await Appointment.aggregate([
            { $match: matchStage },
            groupStage,
            { $sort: { _id: 1 } }
        ]);

        // Doctor performance
        const doctorPerformance = await Appointment.aggregate([
            { $match: matchStage },
            {
                $group: {
                    _id: '$doctor',
                    totalAppointments: { $sum: 1 },
                    completedAppointments: {
                        $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] }
                    }
                }
            },
            { $sort: { totalAppointments: -1 } }
        ]);

        // Time slot popularity
        const timeSlotPopularity = await Appointment.aggregate([
            { $match: matchStage },
            {
                $group: {
                    _id: '$timeSlot',
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } }
        ]);

        res.status(200).json({
            success: true,
            data: {
                appointmentTrends,
                doctorPerformance,
                timeSlotPopularity
            }
        });
    } catch (error) {
        console.error('Error fetching appointment analytics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch appointment analytics',
            error: error.message
        });
    }
});

// Comprehensive report
router.get('/report', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const dateFilter = {};
        if (startDate || endDate) {
            dateFilter.createdAt = {};
            if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
            if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
        }

        const [
            totalAppointments,
            totalRevenue,
            totalPatients,
            totalPrescriptions,
            appointmentStatuses,
            paymentMethods
        ] = await Promise.all([
            Appointment.countDocuments(dateFilter),
            Payment.aggregate([
                { $match: { status: 'Completed', ...dateFilter } },
                { $group: { _id: null, total: { $sum: '$amount' } } }
            ]),
            Patient.countDocuments(dateFilter),
            Prescription.countDocuments(dateFilter),
            Appointment.aggregate([
                { $match: dateFilter },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]),
            Payment.aggregate([
                { $match: { status: 'Completed', ...dateFilter } },
                { $group: { _id: '$paymentMethod', total: { $sum: '$amount' }, count: { $sum: 1 } } }
            ])
        ]);

        res.status(200).json({
            success: true,
            data: {
                summary: {
                    appointments: totalAppointments,
                    revenue: totalRevenue[0]?.total || 0,
                    patients: totalPatients,
                    prescriptions: totalPrescriptions
                },
                appointmentStatuses,
                paymentMethods
            }
        });
    } catch (error) {
        console.error('Error generating report:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate report',
            error: error.message
        });
    }
});

module.exports = router;
