const express = require('express');
const router = express.Router();
const Prescription = require('../models/Prescription');
const Patient = require('../models/Patient');
const Medicine = require('../models/Medicine');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Create new prescription
router.post('/create', async (req, res) => {
    try {
        const {
            patientId,
            patientName,
            patientPhone,
            appointmentId,
            doctor,
            diagnosis,
            symptoms,
            medicines,
            notes,
            followUpDate,
            vitalSigns,
            labTests
        } = req.body;

        // Verify patient exists
        const patient = await Patient.findById(patientId);
        if (!patient) {
            return res.status(404).json({
                success: false,
                message: 'Patient not found'
            });
        }

        // Verify medicines exist and update stock
        const medicineUpdates = [];
        for (const med of medicines) {
            const medicine = await Medicine.findById(med.medicineId);
            if (!medicine) {
                return res.status(404).json({
                    success: false,
                    message: `Medicine not found: ${med.medicineName}`
                });
            }
            if (medicine.quantity < med.quantity) {
                return res.status(400).json({
                    success: false,
                    message: `Insufficient stock for ${medicine.name}`
                });
            }
            medicineUpdates.push({
                medicineId: med.medicineId,
                quantity: med.quantity
            });
        }

        // Create prescription
        const prescription = await Prescription.create({
            patientId,
            patientName,
            patientPhone,
            appointmentId,
            doctor,
            diagnosis,
            symptoms,
            medicines,
            notes,
            followUpDate,
            vitalSigns,
            labTests
        });

        // Update medicine stock
        for (const update of medicineUpdates) {
            await Medicine.findByIdAndUpdate(update.medicineId, {
                $inc: { quantity: -update.quantity }
            });
        }

        // Add prescription to patient history
        await Patient.findByIdAndUpdate(patientId, {
            $push: {
                history: {
                    date: new Date().toISOString().split('T')[0],
                    doctor: doctor,
                    symptoms: symptoms,
                    prescription: prescription._id,
                    notes: notes
                }
            }
        });

        res.status(201).json({
            success: true,
            message: 'Prescription created successfully',
            data: prescription
        });
    } catch (error) {
        console.error('Error creating prescription:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create prescription',
            error: error.message
        });
    }
});

// Generate PDF for prescription
router.get('/generate-pdf/:prescriptionId', async (req, res) => {
    try {
        const prescription = await Prescription.findById(req.params.prescriptionId)
            .populate('medicines.medicineId');

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: 'Prescription not found'
            });
        }

        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const filename = `prescription_${prescription.prescriptionNumber}.pdf`;
        const filepath = path.join(__dirname, '../uploads/prescriptions', filename);

        // Ensure directory exists
        const dir = path.dirname(filepath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        doc.pipe(fs.createWriteStream(filepath));

        // Header
        doc.fontSize(20).font('Helvetica-Bold').text('Aarogya Medical Store', { align: 'center' });
        doc.fontSize(12).font('Helvetica').text('Your Trusted Healthcare Partner', { align: 'center' });
        doc.moveDown();

        // Prescription details
        doc.fontSize(14).font('Helvetica-Bold').text(`Prescription #${prescription.prescriptionNumber}`);
        doc.fontSize(10).font('Helvetica').text(`Date: ${new Date().toLocaleDateString()}`);
        doc.moveDown();

        // Patient details
        doc.fontSize(12).font('Helvetica-Bold').text('Patient Details:');
        doc.fontSize(10).font('Helvetica').text(`Name: ${prescription.patientName}`);
        doc.text(`Phone: ${prescription.patientPhone}`);
        doc.moveDown();

        // Doctor details
        doc.fontSize(12).font('Helvetica-Bold').text('Doctor:');
        doc.fontSize(10).font('Helvetica').text(prescription.doctor);
        doc.moveDown();

        // Diagnosis
        doc.fontSize(12).font('Helvetica-Bold').text('Diagnosis:');
        doc.fontSize(10).font('Helvetica').text(prescription.diagnosis);
        if (prescription.symptoms) {
            doc.text(`Symptoms: ${prescription.symptoms}`);
        }
        doc.moveDown();

        // Vital Signs
        if (prescription.vitalSigns) {
            doc.fontSize(12).font('Helvetica-Bold').text('Vital Signs:');
            doc.fontSize(10).font('Helvetica');
            if (prescription.vitalSigns.bloodPressure) {
                doc.text(`Blood Pressure: ${prescription.vitalSigns.bloodPressure}`);
            }
            if (prescription.vitalSigns.temperature) {
                doc.text(`Temperature: ${prescription.vitalSigns.temperature}`);
            }
            if (prescription.vitalSigns.weight) {
                doc.text(`Weight: ${prescription.vitalSigns.weight}`);
            }
            if (prescription.vitalSigns.pulse) {
                doc.text(`Pulse: ${prescription.vitalSigns.pulse}`);
            }
            doc.moveDown();
        }

        // Medicines table
        doc.fontSize(12).font('Helvetica-Bold').text('Prescribed Medicines:');
        doc.moveDown();

        let yPosition = doc.y;
        doc.fontSize(10).font('Helvetica-Bold');
        doc.text('Medicine', 50, yPosition);
        doc.text('Dosage', 200, yPosition);
        doc.text('Frequency', 280, yPosition);
        doc.text('Duration', 360, yPosition);
        doc.text('Qty', 440, yPosition);

        yPosition += 20;
        doc.fontSize(10).font('Helvetica');

        for (const med of prescription.medicines) {
            doc.text(med.medicineName, 50, yPosition);
            doc.text(med.dosage, 200, yPosition);
            doc.text(med.frequency, 280, yPosition);
            doc.text(med.duration, 360, yPosition);
            doc.text(String(med.quantity), 440, yPosition);
            yPosition += 20;

            if (med.instructions) {
                doc.text(`  Instructions: ${med.instructions}`, 50, yPosition);
                yPosition += 15;
            }
        }

        doc.moveDown();

        // Lab Tests
        if (prescription.labTests && prescription.labTests.length > 0) {
            doc.fontSize(12).font('Helvetica-Bold').text('Lab Tests Recommended:');
            doc.fontSize(10).font('Helvetica');
            prescription.labTests.forEach(test => {
                doc.text(`• ${test}`);
            });
            doc.moveDown();
        }

        // Follow-up
        if (prescription.followUpDate) {
            doc.fontSize(12).font('Helvetica-Bold').text('Follow-up Date:');
            doc.fontSize(10).font('Helvetica').text(new Date(prescription.followUpDate).toLocaleDateString());
            doc.moveDown();
        }

        // Notes
        if (prescription.notes) {
            doc.fontSize(12).font('Helvetica-Bold').text('Additional Notes:');
            doc.fontSize(10).font('Helvetica').text(prescription.notes);
            doc.moveDown();
        }

        // Footer
        doc.fontSize(8).font('Helvetica').text('This prescription is generated digitally. For any queries, contact Aarogya Medical Store.', { align: 'center' });

        doc.end();

        // Update prescription with PDF URL
        const pdfUrl = `/uploads/prescriptions/${filename}`;
        await Prescription.findByIdAndUpdate(req.params.prescriptionId, { pdfUrl });

        res.status(200).json({
            success: true,
            message: 'PDF generated successfully',
            data: { pdfUrl }
        });
    } catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate PDF',
            error: error.message
        });
    }
});

// Get prescription by ID
router.get('/:prescriptionId', async (req, res) => {
    try {
        const prescription = await Prescription.findById(req.params.prescriptionId)
            .populate('medicines.medicineId')
            .populate('patientId');

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: 'Prescription not found'
            });
        }

        res.status(200).json({
            success: true,
            data: prescription
        });
    } catch (error) {
        console.error('Error fetching prescription:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch prescription',
            error: error.message
        });
    }
});

// Get prescriptions by patient
router.get('/patient/:patientId', async (req, res) => {
    try {
        const prescriptions = await Prescription.find({ patientId: req.params.patientId })
            .populate('medicines.medicineId')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            data: prescriptions
        });
    } catch (error) {
        console.error('Error fetching patient prescriptions:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch prescriptions',
            error: error.message
        });
    }
});

// Get all prescriptions (admin)
router.get('/all', async (req, res) => {
    try {
        const { startDate, endDate, doctor } = req.query;
        
        let filter = {};
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) filter.createdAt.$gte = new Date(startDate);
            if (endDate) filter.createdAt.$lte = new Date(endDate);
        }
        if (doctor) filter.doctor = doctor;

        const prescriptions = await Prescription.find(filter)
            .populate('medicines.medicineId')
            .populate('patientId')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            data: prescriptions
        });
    } catch (error) {
        console.error('Error fetching prescriptions:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch prescriptions',
            error: error.message
        });
    }
});

// Update prescription
router.put('/:prescriptionId', async (req, res) => {
    try {
        const prescription = await Prescription.findByIdAndUpdate(
            req.params.prescriptionId,
            req.body,
            { new: true }
        );

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: 'Prescription not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Prescription updated successfully',
            data: prescription
        });
    } catch (error) {
        console.error('Error updating prescription:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update prescription',
            error: error.message
        });
    }
});

// Delete prescription
router.delete('/:prescriptionId', async (req, res) => {
    try {
        const prescription = await Prescription.findByIdAndDelete(req.params.prescriptionId);

        if (!prescription) {
            return res.status(404).json({
                success: false,
                message: 'Prescription not found'
            });
        }

        // Restore medicine stock
        for (const med of prescription.medicines) {
            await Medicine.findByIdAndUpdate(med.medicineId, {
                $inc: { quantity: med.quantity }
            });
        }

        res.status(200).json({
            success: true,
            message: 'Prescription deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting prescription:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete prescription',
            error: error.message
        });
    }
});

// Search medicines for prescription
router.get('/search-medicines', async (req, res) => {
    try {
        const { query } = req.query;
        
        const medicines = await Medicine.find({
            $or: [
                { name: { $regex: query, $options: 'i' } },
                { category: { $regex: query, $options: 'i' } }
            ],
            status: { $in: ['Available', 'Low Stock'] }
        }).limit(20);

        res.status(200).json({
            success: true,
            data: medicines
        });
    } catch (error) {
        console.error('Error searching medicines:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search medicines',
            error: error.message
        });
    }
});

module.exports = router;
