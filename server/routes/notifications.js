const express = require('express');
const router = express.Router();

// TWILIO INTEGRATION COMMENTED OUT - PAID API
// To enable SMS/WhatsApp, uncomment below and add TWILIO credentials to .env
/*
const twilio = require('twilio');
const client = twilio(
    process.env.TWILIO_ACCOUNT_SID || 'AC_placeholder',
    process.env.TWILIO_AUTH_TOKEN || 'auth_token_placeholder'
);

// Send SMS notification
router.post('/send-sms', async (req, res) => {
    try {
        const { to, message } = req.body;

        if (!to || !message) {
            return res.status(400).json({
                success: false,
                message: 'Phone number and message are required'
            });
        }

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
            to: to
        });

        res.status(200).json({
            success: true,
            message: 'SMS sent successfully',
            data: { sid: sms.sid }
        });
    } catch (error) {
        console.error('Error sending SMS:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send SMS',
            error: error.message
        });
    }
});

// Send WhatsApp notification
router.post('/send-whatsapp', async (req, res) => {
    try {
        const { to, message } = req.body;

        if (!to || !message) {
            return res.status(400).json({
                success: false,
                message: 'Phone number and message are required'
            });
        }

        const whatsapp = await client.messages.create({
            from: 'whatsapp:' + (process.env.TWILIO_WHATSAPP_NUMBER || '+14155238886'),
            body: message,
            to: 'whatsapp:' + to
        });

        res.status(200).json({
            success: true,
            message: 'WhatsApp message sent successfully',
            data: { sid: whatsapp.sid }
        });
    } catch (error) {
        console.error('Error sending WhatsApp message:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send WhatsApp message',
            error: error.message
        });
    }
});

// Send appointment confirmation
router.post('/appointment-confirmation', async (req, res) => {
    try {
        const { patientName, phone, date, timeSlot, doctor, tokenNumber } = req.body;

        const message = `Dear ${patientName}, your appointment at Aarogya Medical Store is confirmed! 📅 Date: ${date} ⏰ Time: ${timeSlot} 👨‍⚕️ Doctor: ${doctor} ${tokenNumber ? `🎫 Token: T-${String(tokenNumber).padStart(3, '0')}` : ''} Please arrive 10 minutes early. Thank you!`;

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
            to: phone
        });

        res.status(200).json({
            success: true,
            message: 'Appointment confirmation sent successfully',
            data: { sid: sms.sid }
        });
    } catch (error) {
        console.error('Error sending appointment confirmation:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send appointment confirmation',
            error: error.message
        });
    }
});

// Send queue update notification
router.post('/queue-update', async (req, res) => {
    try {
        const { phone, patientName, currentToken, patientToken, peopleAhead, eta } = req.body;

        const message = `Queue Update for ${patientName}: Your token is T-${String(patientToken).padStart(3, '0')}. Currently serving: T-${String(currentToken).padStart(3, '0')}. People ahead: ${peopleAhead}. Est. wait: ${eta}. Aarogya Medical Store`;

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
            to: phone
        });

        res.status(200).json({
            success: true,
            message: 'Queue update sent successfully',
            data: { sid: sms.sid }
        });
    } catch (error) {
        console.error('Error sending queue update:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send queue update',
            error: error.message
        });
    }
});

// Send appointment reminder
router.post('/appointment-reminder', async (req, res) => {
    try {
        const { patientName, phone, date, timeSlot, doctor } = req.body;

        const message = `Reminder: Your appointment at Aarogya Medical Store is tomorrow! 📅 Date: ${date} ⏰ Time: ${timeSlot} 👨‍⚕️ Doctor: ${doctor}. Please bring your ID and any previous medical reports. Thank you!`;

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
            to: phone
        });

        res.status(200).json({
            success: true,
            message: 'Appointment reminder sent successfully',
            data: { sid: sms.sid }
        });
    } catch (error) {
        console.error('Error sending appointment reminder:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send appointment reminder',
            error: error.message
        });
    }
});

// Send payment confirmation
router.post('/payment-confirmation', async (req, res) => {
    try {
        const { patientName, phone, amount, invoiceNumber } = req.body;

        const message = `Payment Received! Thank you ${patientName}. Amount: ₹${amount}. Invoice: ${invoiceNumber}. Aarogya Medical Store`;

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
            to: phone
        });

        res.status(200).json({
            success: true,
            message: 'Payment confirmation sent successfully',
            data: { sid: sms.sid }
        });
    } catch (error) {
        console.error('Error sending payment confirmation:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send payment confirmation',
            error: error.message
        });
    }
});

// Send low stock alert to admin
router.post('/low-stock-alert', async (req, res) => {
    try {
        const { medicineName, currentStock, threshold } = req.body;
        const adminPhone = process.env.ADMIN_PHONE || '+919876543210';

        const message = `⚠️ Low Stock Alert: ${medicineName} is running low! Current stock: ${currentStock}. Threshold: ${threshold}. Please restock soon. - Aarogya Medical Store`;

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
            to: adminPhone
        });

        res.status(200).json({
            success: true,
            message: 'Low stock alert sent successfully',
            data: { sid: sms.sid }
        });
    } catch (error) {
        console.error('Error sending low stock alert:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send low stock alert',
            error: error.message
        });
    }
});

// Bulk SMS send (for announcements)
router.post('/bulk-sms', async (req, res) => {
    try {
        const { phoneNumbers, message } = req.body;

        if (!phoneNumbers || !Array.isArray(phoneNumbers) || phoneNumbers.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Valid phone numbers array is required'
            });
        }

        if (!message) {
            return res.status(400).json({
                success: false,
                message: 'Message is required'
            });
        }

        const results = [];
        for (const phone of phoneNumbers) {
            try {
                const sms = await client.messages.create({
                    body: message,
                    from: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
                    to: phone
                });
                results.push({ phone, success: true, sid: sms.sid });
            } catch (error) {
                results.push({ phone, success: false, error: error.message });
            }
        }

        res.status(200).json({
            success: true,
            message: 'Bulk SMS sent',
            data: results
        });
    } catch (error) {
        console.error('Error sending bulk SMS:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send bulk SMS',
            error: error.message
        });
    }
});
*/

// DISABLED ENDPOINTS (Use commented code above to enable Twilio)
router.post('/send-sms', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'SMS service disabled. Uncomment Twilio code to enable'
    });
});

router.post('/send-whatsapp', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'WhatsApp service disabled. Uncomment Twilio code to enable'
    });
});

router.post('/appointment-confirmation', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'SMS notifications disabled. Uncomment Twilio code to enable'
    });
});

router.post('/queue-update', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'SMS notifications disabled. Uncomment Twilio code to enable'
    });
});

router.post('/appointment-reminder', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'SMS notifications disabled. Uncomment Twilio code to enable'
    });
});

router.post('/payment-confirmation', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'SMS notifications disabled. Uncomment Twilio code to enable'
    });
});

router.post('/low-stock-alert', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'SMS notifications disabled. Uncomment Twilio code to enable'
    });
});

router.post('/bulk-sms', async (req, res) => {
    return res.status(503).json({
        success: false,
        message: 'Bulk SMS service disabled. Uncomment Twilio code to enable'
    });
});

module.exports = router;
