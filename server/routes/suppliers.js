const express = require('express');
const router = express.Router();
const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const Medicine = require('../models/Medicine');

// Create new supplier
router.post('/create', async (req, res) => {
    try {
        const supplier = await Supplier.create(req.body);
        res.status(201).json({
            success: true,
            message: 'Supplier created successfully',
            data: supplier
        });
    } catch (error) {
        console.error('Error creating supplier:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create supplier',
            error: error.message
        });
    }
});

// Get all suppliers
router.get('/all', async (req, res) => {
    try {
        const { status, city } = req.query;
        
        let filter = {};
        if (status) filter.status = status;
        if (city) filter.city = city;

        const suppliers = await Supplier.find(filter).sort({ name: 1 });
        res.status(200).json({
            success: true,
            data: suppliers
        });
    } catch (error) {
        console.error('Error fetching suppliers:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch suppliers',
            error: error.message
        });
    }
});

// Get supplier by ID
router.get('/:supplierId', async (req, res) => {
    try {
        const supplier = await Supplier.findById(req.params.supplierId);
        
        if (!supplier) {
            return res.status(404).json({
                success: false,
                message: 'Supplier not found'
            });
        }

        res.status(200).json({
            success: true,
            data: supplier
        });
    } catch (error) {
        console.error('Error fetching supplier:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch supplier',
            error: error.message
        });
    }
});

// Update supplier
router.put('/:supplierId', async (req, res) => {
    try {
        const supplier = await Supplier.findByIdAndUpdate(
            req.params.supplierId,
            req.body,
            { new: true }
        );

        if (!supplier) {
            return res.status(404).json({
                success: false,
                message: 'Supplier not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Supplier updated successfully',
            data: supplier
        });
    } catch (error) {
        console.error('Error updating supplier:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update supplier',
            error: error.message
        });
    }
});

// Delete supplier
router.delete('/:supplierId', async (req, res) => {
    try {
        const supplier = await Supplier.findByIdAndDelete(req.params.supplierId);

        if (!supplier) {
            return res.status(404).json({
                success: false,
                message: 'Supplier not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Supplier deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting supplier:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete supplier',
            error: error.message
        });
    }
});

// Create purchase order
router.post('/purchase-order', async (req, res) => {
    try {
        const { supplierId, items, expectedDeliveryDate, notes, createdBy } = req.body;

        // Verify supplier exists
        const supplier = await Supplier.findById(supplierId);
        if (!supplier) {
            return res.status(404).json({
                success: false,
                message: 'Supplier not found'
            });
        }

        // Calculate total amount
        const totalAmount = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

        // Create purchase order
        const purchaseOrder = await PurchaseOrder.create({
            supplierId,
            supplierName: supplier.name,
            items: items.map(item => ({
                ...item,
                total: item.quantity * item.unitPrice
            })),
            totalAmount,
            expectedDeliveryDate,
            notes,
            createdBy
        });

        // Update supplier stats
        await Supplier.findByIdAndUpdate(supplierId, {
            $inc: {
                totalOrders: 1,
                totalAmount: totalAmount
            }
        });

        res.status(201).json({
            success: true,
            message: 'Purchase order created successfully',
            data: purchaseOrder
        });
    } catch (error) {
        console.error('Error creating purchase order:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create purchase order',
            error: error.message
        });
    }
});

// Get all purchase orders
router.get('/purchase-orders/all', async (req, res) => {
    try {
        const { status, supplierId, startDate, endDate } = req.query;
        
        let filter = {};
        if (status) filter.status = status;
        if (supplierId) filter.supplierId = supplierId;
        if (startDate || endDate) {
            filter.orderDate = {};
            if (startDate) filter.orderDate.$gte = new Date(startDate);
            if (endDate) filter.orderDate.$lte = new Date(endDate);
        }

        const purchaseOrders = await PurchaseOrder.find(filter)
            .populate('supplierId')
            .sort({ orderDate: -1 });

        res.status(200).json({
            success: true,
            data: purchaseOrders
        });
    } catch (error) {
        console.error('Error fetching purchase orders:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch purchase orders',
            error: error.message
        });
    }
});

// Get purchase order by ID
router.get('/purchase-orders/:orderId', async (req, res) => {
    try {
        const purchaseOrder = await PurchaseOrder.findById(req.params.orderId)
            .populate('supplierId');

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        res.status(200).json({
            success: true,
            data: purchaseOrder
        });
    } catch (error) {
        console.error('Error fetching purchase order:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch purchase order',
            error: error.message
        });
    }
});

// Update purchase order status
router.put('/purchase-orders/:orderId/status', async (req, res) => {
    try {
        const { status } = req.body;
        const purchaseOrder = await PurchaseOrder.findByIdAndUpdate(
            req.params.orderId,
            { status },
            { new: true }
        );

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Purchase order status updated successfully',
            data: purchaseOrder
        });
    } catch (error) {
        console.error('Error updating purchase order status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update purchase order status',
            error: error.message
        });
    }
});

// Receive purchase order (add stock to medicines)
router.post('/purchase-orders/:orderId/receive', async (req, res) => {
    try {
        const { receivedItems, actualDeliveryDate } = req.body;
        const purchaseOrder = await PurchaseOrder.findById(req.params.orderId);

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        // Update medicine stock for each received item
        for (const item of receivedItems) {
            await Medicine.findByIdAndUpdate(item.medicineId, {
                $inc: { quantity: item.quantity },
                batchNumber: item.batchNumber,
                expiry: item.expiryDate
            });
        }

        // Update purchase order
        purchaseOrder.receivedItems = receivedItems;
        purchaseOrder.actualDeliveryDate = actualDeliveryDate || new Date();
        purchaseOrder.status = 'Received';
        await purchaseOrder.save();

        res.status(200).json({
            success: true,
            message: 'Purchase order received successfully',
            data: purchaseOrder
        });
    } catch (error) {
        console.error('Error receiving purchase order:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to receive purchase order',
            error: error.message
        });
    }
});

// Get low stock medicines for reordering
router.get('/reorder/low-stock', async (req, res) => {
    try {
        const lowStockMedicines = await Medicine.find({
            $or: [
                { status: 'Low Stock' },
                { status: 'Out of Stock' }
            ]
        }).sort({ quantity: 1 });

        res.status(200).json({
            success: true,
            data: lowStockMedicines
        });
    } catch (error) {
        console.error('Error fetching low stock medicines:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch low stock medicines',
            error: error.message
        });
    }
});

// Get supplier statistics
router.get('/stats', async (req, res) => {
    try {
        const totalSuppliers = await Supplier.countDocuments({ status: 'Active' });
        const totalOrders = await PurchaseOrder.countDocuments();
        const pendingOrders = await PurchaseOrder.countDocuments({ status: 'Pending' });
        const receivedOrders = await PurchaseOrder.countDocuments({ status: 'Received' });

        const totalPurchaseAmount = await PurchaseOrder.aggregate([
            { $match: { status: 'Received' } },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
        ]);

        const topSuppliers = await Supplier.find({ status: 'Active' })
            .sort({ totalAmount: -1 })
            .limit(5);

        res.status(200).json({
            success: true,
            data: {
                totalSuppliers,
                totalOrders,
                pendingOrders,
                receivedOrders,
                totalPurchaseAmount: totalPurchaseAmount[0]?.total || 0,
                topSuppliers
            }
        });
    } catch (error) {
        console.error('Error fetching supplier statistics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch supplier statistics',
            error: error.message
        });
    }
});

module.exports = router;
