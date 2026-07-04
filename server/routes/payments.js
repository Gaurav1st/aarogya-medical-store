const express = require('express');
const router = express.Router();
const Payment = require('../models/Payment');
const Appointment = require('../models/Appointment');
const crypto = require('crypto');

// RAZORPAY INTEGRATION COMMENTED OUT - PAID API
// To enable Razorpay, uncomment below and add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env
/*
const Razorpay = require('razorpay');
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
    key_secret: process.env.RAZORPAY_KEY_SECRET || 'secret_placeholder'
});

// Create payment order (Razorpay - Card, UPI, Netbanking)
router.post('/create-order', async (req, res) => {
    try {
        const { appointmentId, amount, patientName, phone, paymentMethod } = req.body;

        // Verify appointment exists
        const appointment = await Appointment.findById(appointmentId);
        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: 'Appointment not found'
            });
        }

        // Validate payment method for Razorpay
        const validRazorpayMethods = ['Card', 'UPI', 'Netbanking'];
        if (!validRazorpayMethods.includes(paymentMethod)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment method for Razorpay. Use: Card, UPI, or Netbanking'
            });
        }

        // Create Razorpay order
        const options = {
            amount: amount * 100, // Razorpay expects amount in paise
            currency: 'INR',
            receipt: `appointment_${appointmentId}`,
            method: paymentMethod.toLowerCase(),
            notes: {
                appointmentId: appointmentId,
                patientName: patientName,
                phone: phone
            }
        };

        const order = await razorpay.orders.create(options);

        // Create payment record
        const payment = await Payment.create({
            appointmentId: appointmentId,
            patientName: patientName,
            phone: phone,
            amount: amount,
            paymentMethod: paymentMethod,
            paymentGateway: 'Razorpay',
            orderId: order.id,
            status: 'Pending'
        });

        res.status(200).json({
            success: true,
            data: {
                orderId: order.id,
                amount: order.amount,
                currency: order.currency,
                keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
                paymentId: payment._id,
                paymentMethod: paymentMethod
            }
        });
    } catch (error) {
        console.error('Error creating payment order:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create payment order',
            error: error.message
        });
    }
});

// Verify payment
router.post('/verify', async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentId } = req.body;

        // Verify signature
        const generated_signature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || 'secret_placeholder')
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (generated_signature !== razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment signature'
            });
        }

        // Update payment record
        const payment = await Payment.findByIdAndUpdate(
            paymentId,
            {
                transactionId: razorpay_payment_id,
                status: 'Completed',
                paymentDate: new Date()
            },
            { new: true }
        );

        // Update appointment payment status
        await Appointment.findByIdAndUpdate(payment.appointmentId, {
            paymentStatus: 'Paid',
            paymentMethod: payment.paymentMethod
        });

        res.status(200).json({
            success: true,
            message: 'Payment verified successfully',
            data: payment
        });
    } catch (error) {
        console.error('Error verifying payment:', error);
        res.status(500).json({
            success: false,
            message: 'Payment verification failed',
            error: error.message
        });
    }
});
*/

// DISABLED ENDPOINTS (Use commented code above to enable Razorpay)
router.post('/create-order', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'Online payment gateway disabled. Uncomment Razorpay code to enable'
    });
});

router.post('/verify', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'Online payment verification disabled. Uncomment Razorpay code to enable'
    });
});

// Manual payment (Cash/UPI/Card at clinic)
router.post('/manual', async (req, res) => {
    try {
        const { appointmentId, amount, paymentMethod, patientName, phone, notes } = req.body;

        // Verify appointment
        const appointment = await Appointment.findById(appointmentId);
        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: 'Appointment not found'
            });
        }

        // Create manual payment record
        const payment = await Payment.create({
            appointmentId: appointmentId,
            patientName: patientName,
            phone: phone,
            amount: amount,
            paymentMethod: paymentMethod,
            paymentGateway: 'Manual',
            transactionId: `MANUAL-${Date.now()}`,
            status: 'Completed',
            paymentDate: new Date(),
            notes: notes || ''
        });

        // Update appointment payment status
        await Appointment.findByIdAndUpdate(appointmentId, {
            paymentStatus: 'Paid',
            paymentMethod: paymentMethod
        });

        res.status(200).json({
            success: true,
            message: 'Manual payment recorded successfully',
            data: payment
        });
    } catch (error) {
        console.error('Error recording manual payment:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to record manual payment',
            error: error.message
        });
    }
});

// Get payment by appointment
router.get('/appointment/:appointmentId', async (req, res) => {
    try {
        const payment = await Payment.findOne({ appointmentId: req.params.appointmentId });
        
        if (!payment) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found'
            });
        }

        res.status(200).json({
            success: true,
            data: payment
        });
    } catch (error) {
        console.error('Error fetching payment:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch payment',
            error: error.message
        });
    }
});

// Get all payments (admin)
router.get('/all', async (req, res) => {
    try {
        const { startDate, endDate, status } = req.query;
        
        let filter = {};
        if (startDate || endDate) {
            filter.paymentDate = {};
            if (startDate) filter.paymentDate.$gte = new Date(startDate);
            if (endDate) filter.paymentDate.$lte = new Date(endDate);
        }
        if (status) filter.status = status;

        const payments = await Payment.find(filter).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            data: payments
        });
    } catch (error) {
        console.error('Error fetching payments:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch payments',
            error: error.message
        });
    }
});

// Refund payment - DISABLED (PAID API)
/*
router.post('/refund/:paymentId', async (req, res) => {
    try {
        const { amount } = req.body;
        const payment = await Payment.findById(req.params.paymentId);

        if (!payment || payment.status !== 'Completed') {
            return res.status(400).json({
                success: false,
                message: 'Payment not found or cannot be refunded'
            });
        }

        // Process refund via Razorpay (for online payments)
        if (payment.paymentGateway === 'Razorpay') {
            await razorpay.payments.refund(payment.transactionId, {
                amount: (amount || payment.amount) * 100
            });
        }

        // Update payment record
        payment.status = 'Refunded';
        payment.refundAmount = amount || payment.amount;
        payment.refundDate = new Date();
        await payment.save();

        // Update appointment payment status
        await Appointment.findByIdAndUpdate(payment.appointmentId, {
            paymentStatus: 'Refunded'
        });

        res.status(200).json({
            success: true,
            message: 'Refund processed successfully',
            data: payment
        });
    } catch (error) {
        console.error('Error processing refund:', error);
        res.status(500).json({
            success: false,
            message: 'Refund failed',
            error: error.message
        });
    }
});
*/

router.post('/refund/:paymentId', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'Online refund disabled. Uncomment Razorpay code to enable'
    });
});

// Get payment statistics
router.get('/stats', async (req, res) => {
    try {
        const totalRevenue = await Payment.aggregate([
            { $match: { status: 'Completed' } },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);

        const todayRevenue = await Payment.aggregate([
            { 
                $match: { 
                    status: 'Completed',
                    paymentDate: {
                        $gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                } 
            },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);

        const paymentMethods = await Payment.aggregate([
            { $match: { status: 'Completed' } },
            { $group: { _id: '$paymentMethod', count: { $sum: 1 }, total: { $sum: '$amount' } } }
        ]);

        res.status(200).json({
            success: true,
            data: {
                totalRevenue: totalRevenue[0]?.total || 0,
                todayRevenue: todayRevenue[0]?.total || 0,
                paymentMethods: paymentMethods
            }
        });
    } catch (error) {
        console.error('Error fetching payment stats:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch payment statistics',
            error: error.message
        });
    }
});

module.exports = router;
