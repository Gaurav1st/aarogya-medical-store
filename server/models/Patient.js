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

const reportSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    storedFileName: {
      type: String,
      required: true,
      trim: true,
    },
    filePath: {
      type: String,
      required: true,
      trim: true,
    },
    reportType: {
      type: String,
      default: "Other",
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    uploadDate: {
      type: String,
      default: () => new Date().toISOString().split("T")[0],
    },
  },
  {
    timestamps: true,
  }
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

    reports: {
      type: [reportSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Patient", PatientSchema);
