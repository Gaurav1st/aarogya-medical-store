require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const connectDB = require("./config/db");

const appointmentRoutes = require("./routes/appointments");
const medicineRoutes = require("./routes/medicines");
const patientRoutes = require("./routes/patients");
const doctorAvailabilityRoutes = require("./routes/doctorAvailability");
const queueRoutes = require("./routes/queue");
const otpRoutes   = require("./routes/otp");
const paymentRoutes = require("./routes/payments");
const notificationRoutes = require("./routes/notifications");
const prescriptionRoutes = require("./routes/prescriptions");
const analyticsRoutes = require("./routes/analytics");
const supplierRoutes = require("./routes/suppliers");
const staffRoutes = require("./routes/staff");

const app = express();

connectDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from client directory
app.use(express.static("../client"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/appointments", appointmentRoutes);
app.use("/api/medicines", medicineRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/doctor-availability", doctorAvailabilityRoutes);
app.use("/api/queue", queueRoutes);
app.use("/api/otp",   otpRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/staff", staffRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "🏥 Aarogya Medical Store Backend Running",
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    status: "Server is Healthy",
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route Not Found",
  });
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server Running on Port ${PORT}`);
});
