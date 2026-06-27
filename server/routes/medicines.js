const express = require("express");
const router = express.Router();

const Medicine = require("../models/Medicine");

const EXPIRY_WARNING_DAYS = Medicine.EXPIRY_WARNING_DAYS;

function handleError(res, error) {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  return res.status(500).json({
    success: false,
    message: error.message,
  });
}

function buildMedicinePayload(body) {
  const quantity = Number(body.quantity);
  const price = Number(body.price);

  return {
    name: body.name?.trim(),
    company: body.company?.trim() || "",
    category: body.category?.trim() || "",
    batchNumber: body.batchNumber?.trim() || "",
    price,
    quantity,
    expiry: body.expiry,
    description: body.description?.trim() || "",
    status: Medicine.computeStatus(Number.isNaN(quantity) ? 0 : quantity),
  };
}

function validateMedicinePayload(payload) {
  if (!payload.name) {
    return "Medicine name is required";
  }
  if (Number.isNaN(payload.price) || payload.price < 0) {
    return "Valid price is required";
  }
  if (Number.isNaN(payload.quantity) || payload.quantity < 0) {
    return "Valid quantity is required";
  }
  if (!payload.expiry) {
    return "Expiry date is required";
  }
  return null;
}

function enrichMedicine(medicine) {
  const doc = medicine.toObject();
  const expiryDate = new Date(doc.expiry);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const warningDate = new Date(today);
  warningDate.setDate(warningDate.getDate() + EXPIRY_WARNING_DAYS);

  doc.isExpired = expiryDate < today;
  doc.isExpiringSoon = !doc.isExpired && expiryDate <= warningDate;
  doc.isLowStock = doc.quantity <= Medicine.LOW_STOCK_THRESHOLD && doc.quantity > 0;
  doc.isOutOfStock = doc.quantity <= 0;

  return doc;
}

// GET ALL MEDICINES (optional ?search= query)
router.get("/", async (req, res) => {
  try {
    const filter = {};

    if (req.query.search) {
      const term = req.query.search.trim();
      filter.$or = [
        { name: { $regex: term, $options: "i" } },
        { company: { $regex: term, $options: "i" } },
        { category: { $regex: term, $options: "i" } },
        { batchNumber: { $regex: term, $options: "i" } },
      ];
    }

    if (req.query.category) {
      filter.category = { $regex: req.query.category.trim(), $options: "i" };
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const medicines = await Medicine.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: medicines.length,
      data: medicines.map(enrichMedicine),
    });
  } catch (error) {
    handleError(res, error);
  }
});

// ADD MEDICINE
router.post("/", async (req, res) => {
  try {
    const payload = buildMedicinePayload(req.body);
    const validationError = validateMedicinePayload(payload);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const medicine = await Medicine.create(payload);

    res.status(201).json({
      success: true,
      message: "Medicine Added Successfully",
      data: enrichMedicine(medicine),
    });
  } catch (error) {
    handleError(res, error);
  }
});

// GET SINGLE MEDICINE
router.get("/:id", async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    res.json({
      success: true,
      data: enrichMedicine(medicine),
    });
  } catch (error) {
    handleError(res, error);
  }
});

// UPDATE MEDICINE
router.put("/:id", async (req, res) => {
  try {
    const payload = buildMedicinePayload(req.body);
    const validationError = validateMedicinePayload(payload);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const medicine = await Medicine.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    res.json({
      success: true,
      message: "Medicine Updated Successfully",
      data: enrichMedicine(medicine),
    });
  } catch (error) {
    handleError(res, error);
  }
});

// DELETE MEDICINE
router.delete("/:id", async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndDelete(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    res.json({
      success: true,
      message: "Medicine Deleted Successfully",
    });
  } catch (error) {
    handleError(res, error);
  }
});

module.exports = router;
