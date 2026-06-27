const mongoose = require("mongoose");

const historyEntrySchema = new mongoose.Schema(
  {
    date: { type: String, default: "" },
    doctor: { type: String, default: "" },
    symptoms: { type: String, default: "" },
    prescription: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { _id: false }
);

const PatientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Patient name is required"],
      trim: true,
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },

    age: {
      type: Number,
      default: 0,
      min: 0,
    },

    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      default: "Male",
    },

    address: {
      type: String,
      default: "",
    },

    disease: {
      type: String,
      default: "",
    },

    prescription: {
      type: String,
      default: "",
    },

    doctor: {
      type: String,
      default: "",
    },

    lastVisit: {
      type: String,
      default: "",
    },

    patientType: {
      type: String,
      enum: ["Online", "Walk-in"],
      default: "Walk-in",
    },

    notes: {
      type: String,
      default: "",
    },

    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Patient", PatientSchema);
