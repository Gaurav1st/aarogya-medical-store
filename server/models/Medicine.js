const mongoose = require("mongoose");

const LOW_STOCK_THRESHOLD = 10;

const MedicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Medicine name is required"],
      trim: true,
    },

    company: {
      type: String,
      default: "",
      trim: true,
    },

    category: {
      type: String,
      default: "",
      trim: true,
    },

    batchNumber: {
      type: String,
      default: "",
      trim: true,
    },

    price: {
      type: Number,
      required: [true, "Price is required"],
      min: 0,
    },

    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: 0,
      default: 0,
    },

    expiry: {
      type: Date,
      required: [true, "Expiry date is required"],
    },

    description: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["Available", "Low Stock", "Out of Stock"],
      default: "Available",
    },
  },
  {
    timestamps: true,
  }
);

MedicineSchema.statics.computeStatus = function (quantity) {
  if (quantity <= 0) return "Out of Stock";
  if (quantity <= LOW_STOCK_THRESHOLD) return "Low Stock";
  return "Available";
};

MedicineSchema.statics.LOW_STOCK_THRESHOLD = LOW_STOCK_THRESHOLD;
MedicineSchema.statics.EXPIRY_WARNING_DAYS = 30;

module.exports = mongoose.model("Medicine", MedicineSchema);
