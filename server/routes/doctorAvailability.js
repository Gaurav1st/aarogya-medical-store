const express = require("express");
const router = express.Router();

const DoctorAvailability = require("../models/DoctorAvailability");
const handleError = require("../config/errors");

// GET Availability (single document)
router.get("/", async (req, res) => {
  try {
    let availability = await DoctorAvailability.findOne();
    
    // Create default if not exists
    if (!availability) {
      availability = await DoctorAvailability.create({});
    }
    
    res.status(200).json({
      success: true,
      data: availability,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// UPDATE Availability
router.put("/", async (req, res) => {
  try {
    let availability = await DoctorAvailability.findOne();
    
    if (!availability) {
      availability = await DoctorAvailability.create(req.body);
    } else {
      availability = await DoctorAvailability.findOneAndUpdate({}, req.body, {
        new: true,
        runValidators: true,
      });
    }
    
    res.status(200).json({
      success: true,
      message: "Availability Updated Successfully",
      data: availability,
    });
  } catch (error) {
    handleError(res, error);
  }
});

module.exports = router;
