function getApiBase() {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "http://localhost:5000/api";
  }
  return "https://aarogya-backend-j3kp.onrender.com/api";
}

const API_BASE = getApiBase();
const CLINIC_NAME = "Aarogya Medical Store";
const DEFAULT_DOCTOR = "General Physician (Dr. A. Verma)";

let appointmentsCache = [];
let medicinesCache = [];
let patientsCache = [];
let activePatientType = "";
let isLoading = false;
let currentHistoryPatient = null;
let currentPatientModalData = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function statusClass(status) {
  return `status-${String(status).toLowerCase().replace(/\s+/g, "-")}`;
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return date.toLocaleDateString("en-IN");
}

function getDisplayHistoryEntries(patient) {
  if (Array.isArray(patient?.history) && patient.history.length) {
    return patient.history;
  }

  if (
    patient?.lastVisit ||
    patient?.doctor ||
    patient?.disease ||
    patient?.prescription ||
    patient?.notes
  ) {
    return [
      {
        date: patient.lastVisit || "",
        doctor: patient.doctor || "",
        symptoms: patient.disease || "",
        prescription: patient.prescription || "",
        notes: patient.notes || "",
      },
    ];
  }

  return [];
}

function buildPrescriptionData(patient) {
  const historyEntries = getDisplayHistoryEntries(patient);
  const latestEntry = historyEntries[0] || {};

  return {
    clinicName: CLINIC_NAME,
    doctorName: latestEntry.doctor || patient.doctor || DEFAULT_DOCTOR,
    patientName: patient.name || "-",
    age: patient.age ? String(patient.age) : "-",
    gender: patient.gender || "-",
    date: latestEntry.date || patient.lastVisit || new Date().toISOString().split("T")[0],
    diagnosis: latestEntry.symptoms || patient.disease || "-",
    prescription: latestEntry.prescription || patient.prescription || "-",
    advice: latestEntry.notes || patient.notes || "-",
    nextVisit: patient.nextVisit || "Not scheduled",
  };
}

function getPrescriptionHtml(data) {
  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Prescription - ${escapeHtml(data.patientName)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 32px;
            line-height: 1.5;
          }
          .sheet {
            max-width: 800px;
            margin: 0 auto;
            border: 1px solid #cbd5e1;
            border-radius: 14px;
            padding: 28px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #0284c7;
            padding-bottom: 16px;
            margin-bottom: 20px;
          }
          .clinic-mark {
            width: 52px;
            height: 52px;
            border-radius: 50%;
            background: #0284c7;
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 30px;
            font-weight: bold;
          }
          .clinic-name {
            font-size: 24px;
            font-weight: 700;
            margin: 0 0 4px;
          }
          .clinic-subtitle {
            font-size: 14px;
            color: #64748b;
            margin: 0;
          }
          .meta-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 12px 20px;
            margin-bottom: 22px;
          }
          .meta-item {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 10px 12px;
          }
          .label {
            display: block;
            font-size: 12px;
            font-weight: 700;
            color: #64748b;
            text-transform: uppercase;
            margin-bottom: 4px;
          }
          .value {
            white-space: pre-wrap;
            word-break: break-word;
          }
          .section {
            margin-top: 18px;
          }
          .section-title {
            font-size: 15px;
            font-weight: 700;
            margin-bottom: 8px;
            color: #0f172a;
          }
          .section-box {
            min-height: 72px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 12px;
            white-space: pre-wrap;
            word-break: break-word;
          }
          .signature-row {
            margin-top: 40px;
            display: flex;
            justify-content: flex-end;
          }
          .signature-box {
            width: 220px;
            text-align: center;
          }
          .signature-line {
            border-top: 1px solid #0f172a;
            margin-bottom: 8px;
            height: 24px;
          }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="header">
            <div style="display:flex; gap:14px; align-items:center;">
              <div class="clinic-mark">✚</div>
              <div>
                <p class="clinic-name">${escapeHtml(data.clinicName)}</p>
                <p class="clinic-subtitle">Professional Patient Prescription</p>
              </div>
            </div>
            <div style="text-align:right;">
              <strong>Doctor</strong><br>
              ${escapeHtml(data.doctorName)}
            </div>
          </div>

          <div class="meta-grid">
            <div class="meta-item"><span class="label">Patient Name</span><span class="value">${escapeHtml(data.patientName)}</span></div>
            <div class="meta-item"><span class="label">Date</span><span class="value">${escapeHtml(data.date)}</span></div>
            <div class="meta-item"><span class="label">Age</span><span class="value">${escapeHtml(data.age)}</span></div>
            <div class="meta-item"><span class="label">Gender</span><span class="value">${escapeHtml(data.gender)}</span></div>
            <div class="meta-item" style="grid-column: 1 / -1;"><span class="label">Diagnosis</span><span class="value">${escapeHtml(data.diagnosis)}</span></div>
          </div>

          <div class="section">
            <div class="section-title">Prescription</div>
            <div class="section-box">${escapeHtml(data.prescription)}</div>
          </div>

          <div class="section">
            <div class="section-title">Advice</div>
            <div class="section-box">${escapeHtml(data.advice)}</div>
          </div>

          <div class="section">
            <div class="section-title">Next Visit</div>
            <div class="section-box">${escapeHtml(data.nextVisit)}</div>
          </div>

          <div class="signature-row">
            <div class="signature-box">
              <div class="signature-line"></div>
              <div>Doctor Signature</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

function renderPrescriptionSummary(patient) {
  const container = document.getElementById("historyPrescriptionSummary");
  const data = buildPrescriptionData(patient);

  container.innerHTML = `
    <div class="prescription-grid">
      <div class="prescription-field"><strong>Clinic:</strong> ${escapeHtml(data.clinicName)}</div>
      <div class="prescription-field"><strong>Doctor:</strong> ${escapeHtml(data.doctorName)}</div>
      <div class="prescription-field"><strong>Patient:</strong> ${escapeHtml(data.patientName)}</div>
      <div class="prescription-field"><strong>Date:</strong> ${escapeHtml(data.date)}</div>
      <div class="prescription-field"><strong>Age:</strong> ${escapeHtml(data.age)}</div>
      <div class="prescription-field"><strong>Gender:</strong> ${escapeHtml(data.gender)}</div>
      <div class="prescription-field"><strong>Diagnosis:</strong> ${escapeHtml(data.diagnosis)}</div>
      <div class="prescription-field"><strong>Next Visit:</strong> ${escapeHtml(data.nextVisit)}</div>
      <div class="prescription-field"><strong>Prescription:</strong> ${escapeHtml(data.prescription)}</div>
      <div class="prescription-field"><strong>Advice:</strong> ${escapeHtml(data.advice)}</div>
    </div>
  `;
}

function buildReportUrl(filePath) {
  return new URL(filePath, window.location.origin).toString();
}

function renderReportsList(containerId, reports = [], allowDelete = false, patientId = "") {
  const container = document.getElementById(containerId);

  if (!reports.length) {
    container.innerHTML = `
      <div class="empty-state-box">
        <span class="empty-icon">📄</span>
        <p>No reports uploaded yet.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = reports
    .map((report) => {
      const fileUrl = buildReportUrl(report.filePath);
      return `
        <div class="report-item">
          <div class="report-item-meta">
            <div class="report-item-title">${escapeHtml(report.fileName)}</div>
            <div class="report-item-details">
              Type: ${escapeHtml(report.reportType || "Other")} | Uploaded: ${escapeHtml(report.uploadDate || "-")}
            </div>
          </div>
          <div class="report-item-actions">
            <a class="btn-action btn-edit" href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener">View</a>
            <a class="btn-action btn-refresh" href="${escapeHtml(fileUrl)}" download="${escapeHtml(report.fileName)}">Download</a>
            ${
              allowDelete
                ? `<button class="btn-action btn-delete" data-action="delete-report" data-patient-id="${patientId}" data-report-id="${report._id}">Delete</button>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");
}

function toggleReportUploadState(patientId) {
  const uploadBtn = document.getElementById("uploadReportBtn");
  const reportType = document.getElementById("patReportType");
  const reportFile = document.getElementById("patReportFile");
  const help = document.getElementById("patientReportHelp");
  const canUpload = Boolean(patientId);

  uploadBtn.disabled = !canUpload;
  reportType.disabled = !canUpload;
  reportFile.disabled = !canUpload;
  help.textContent = canUpload
    ? "Uploaded reports appear here and in Patient History."
    : "Save patient first before uploading reports.";
}

function syncPatientCache(updatedPatient) {
  const index = patientsCache.findIndex((patient) => patient._id === updatedPatient._id);
  if (index !== -1) {
    patientsCache[index] = updatedPatient;
  }
}

async function refreshPatientData(patientId) {
  const result = await apiRequest(`${API_BASE}/patients/${patientId}`);
  currentPatientModalData = result.data;
  syncPatientCache(result.data);
  renderReportsList("patientReportsList", result.data.reports || [], true, patientId);
  return result.data;
}

async function uploadPatientReport() {
  const patientId = document.getElementById("patId").value;
  const fileInput = document.getElementById("patReportFile");
  const file = fileInput.files[0];
  const reportType = document.getElementById("patReportType").value;
  const uploadBtn = document.getElementById("uploadReportBtn");

  if (!patientId) return showToast("Save patient first before uploading reports", "error");
  if (!file) return showToast("Select a PDF, JPG, or PNG report file", "error");

  const formData = new FormData();
  formData.append("reportFile", file);
  formData.append("reportType", reportType);

  try {
    uploadBtn.disabled = true;
    const response = await fetch(`${API_BASE}/patients/${patientId}/reports`, {
      method: "POST",
      body: formData,
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "Report upload failed");
    }

    fileInput.value = "";
    await refreshPatientData(patientId);
    showToast("Report uploaded");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    uploadBtn.disabled = false;
  }
}

async function deletePatientReport(patientId, reportId) {
  if (!confirm("Delete this uploaded report?")) return;

  await apiRequest(`${API_BASE}/patients/${patientId}/reports/${reportId}`, {
    method: "DELETE",
  });

  const patient = await refreshPatientData(patientId);
  if (currentHistoryPatient && currentHistoryPatient._id === patientId) {
    currentHistoryPatient = {
      ...currentHistoryPatient,
      reports: patient.reports || [],
    };
    renderReportsList("historyReportsList", currentHistoryPatient.reports || [], true, patientId);
  }
  showToast("Report deleted");
}

function printPrescription() {
  if (!currentHistoryPatient) return showToast("Open patient history first", "error");

  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) {
    return showToast("Allow popups to print the prescription", "error");
  }

  printWindow.document.open();
  printWindow.document.write(getPrescriptionHtml(buildPrescriptionData(currentHistoryPatient)));
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 250);
}

function addPdfTextBlock(doc, label, value, y) {
  doc.setFont("helvetica", "bold");
  doc.text(label, 20, y);
  doc.setFont("helvetica", "normal");
  const lines = doc.splitTextToSize(String(value || "-"), 125);
  doc.text(lines, 62, y);
  return y + Math.max(lines.length * 7, 10);
}

function downloadPrescriptionPdf() {
  if (!currentHistoryPatient) return showToast("Open patient history first", "error");
  if (!window.jspdf?.jsPDF) return showToast("PDF library is not available", "error");

  const data = buildPrescriptionData(currentHistoryPatient);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setDrawColor(2, 132, 199);
  doc.setLineWidth(0.8);
  doc.line(20, 24, 190, 24);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(data.clinicName, 20, 18);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Professional Patient Prescription", 20, 30);

  let y = 42;
  doc.setFont("helvetica", "bold");
  doc.text(`Doctor: ${data.doctorName}`, 20, y);
  y += 10;

  y = addPdfTextBlock(doc, "Patient Name", data.patientName, y);
  y = addPdfTextBlock(doc, "Age", data.age, y);
  y = addPdfTextBlock(doc, "Gender", data.gender, y);
  y = addPdfTextBlock(doc, "Date", data.date, y);
  y = addPdfTextBlock(doc, "Diagnosis", data.diagnosis, y);
  y = addPdfTextBlock(doc, "Prescription", data.prescription, y);
  y = addPdfTextBlock(doc, "Advice", data.advice, y);
  y = addPdfTextBlock(doc, "Next Visit", data.nextVisit, y);

  y += 18;
  doc.line(125, y, 185, y);
  doc.setFont("helvetica", "normal");
  doc.text("Doctor Signature", 138, y + 7);

  const safeName = String(data.patientName || "patient").replace(/[^a-z0-9_-]/gi, "_");
  doc.save(`${safeName}_prescription.pdf`);
}

function toInputDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split("T")[0];
}

function setLoading(loading) {
  isLoading = loading;
  const overlay = document.getElementById("loadingOverlay");
  if (overlay) overlay.style.display = loading ? "flex" : "none";

  document.querySelectorAll(".btn-refresh, .btn-primary-sm, .tab-btn").forEach((btn) => {
    btn.disabled = loading;
  });
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.style.display = "block";
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.style.display = "none";
  }, 2800);
}

function openModal(id) {
  document.getElementById(id).style.display = "flex";
  document.body.style.overflow = "hidden";
}

function closeModal(id) {
  document.getElementById(id).style.display = "none";
  const anyOpen = [...document.querySelectorAll(".modal")].some(
    (modal) => modal.style.display === "flex"
  );
  if (!anyOpen) document.body.style.overflow = "";
}

function closeAllModals() {
  document.querySelectorAll(".modal").forEach((modal) => {
    modal.style.display = "none";
  });
  document.body.style.overflow = "";
}

function showSection(section, clickedLink) {
  document.querySelectorAll(".dashboard-section").forEach((el) => {
    el.style.display = "none";
  });
  document.getElementById(`${section}Section`).style.display = "block";

  document.querySelectorAll(".nav-link[data-section]").forEach((link) => {
    link.classList.remove("active");
  });

  if (clickedLink) clickedLink.classList.add("active");

  if (section === "appointments") fetchAppointments();
  if (section === "medicine") fetchMedicine();
  if (section === "patients") fetchPatients();
  if (section === "analytics") fetchAnalytics();
  if (section === "availability") fetchAvailability();
  if (section === "queue") fetchQueueState();

  closeSidebar();
}

function closeSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("open");
}

async function apiRequest(url, options = {}) {
  const requestOptions = { ...options };
  if (
    requestOptions.body &&
    !(requestOptions.body instanceof FormData) &&
    !(requestOptions.headers && requestOptions.headers["Content-Type"])
  ) {
    requestOptions.headers = {
      ...(requestOptions.headers || {}),
      "Content-Type": "application/json",
    };
  }

  const response = await fetch(url, requestOptions);
  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function buildQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.append(key, value);
  });
  const queryString = query.toString();
  return queryString ? `?${queryString}` : "";
}

function toggleTableEmpty(tableBodyId, emptyId, hasRows) {
  const tableScroll = document.getElementById(tableBodyId)?.closest(".table-scroll");
  const emptyState = document.getElementById(emptyId);
  if (emptyState) emptyState.style.display = hasRows ? "none" : "block";
  if (tableScroll) tableScroll.style.display = hasRows ? "block" : "none";
}

async function fetchRevenueStats() {
  try {
    const result = await apiRequest(`${API_BASE}/appointments/stats/revenue`);
    const { todayRevenue, pendingAmount, pendingCount } = result.data;
    const todayEl = document.getElementById("todayRevenue");
    const pendingEl = document.getElementById("pendingPayments");
    if (todayEl) todayEl.textContent = `₹${todayRevenue}`;
    if (pendingEl) pendingEl.textContent = `${pendingCount} (₹${pendingAmount})`;
  } catch (_e) {
    // non-critical — silently ignore
  }
}

async function fetchAppointments() {
  if (isLoading) return;
  setLoading(true);
  try {
    const search = document.getElementById("appointmentSearch").value.trim();
    const status = document.getElementById("appointmentFilter").value;
    const result = await apiRequest(
      `${API_BASE}/appointments${buildQuery({ search, status })}`
    );

    appointmentsCache = result.data || [];
    renderAppointmentsTable(appointmentsCache);

    if (status) {
      const statsResult = await apiRequest(
        `${API_BASE}/appointments${buildQuery({ search })}`
      );
      updateAppointmentStats(statsResult.data || []);
    } else {
      updateAppointmentStats(appointmentsCache);
    }
    fetchRevenueStats();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

function updateAppointmentStats(appointments) {
  const today = new Date().toISOString().split('T')[0];
  const todayAppointments = appointments.filter(app => app.date === today);
  
  document.getElementById("totalCount").textContent = appointments.length;
  document.getElementById("pendingCount").textContent = appointments.filter(
    (item) => item.status === "Pending"
  ).length;
  document.getElementById("confirmedCount").textContent = appointments.filter(
    (item) => item.status === "Confirmed"
  ).length;
  document.getElementById("completedCount").textContent = appointments.filter(
    (item) => item.status === "Completed"
  ).length;
  document.getElementById("cancelledCount").textContent = appointments.filter(
    (item) => item.status === "Cancelled"
  ).length;
  document.getElementById("todayFollowUps").textContent = todayAppointments.filter(
    (item) => item.isFollowUp
  ).length;
}

function renderAppointmentsTable(appointments) {
  const tableBody = document.getElementById("tableBody");
  tableBody.innerHTML = "";
  toggleTableEmpty("tableBody", "appointmentsEmpty", appointments.length > 0);

  if (!appointments.length) return;

  appointments.forEach((app) => {
    const row = document.createElement("tr");
    const payBadgeClass = app.paymentStatus === "Paid" ? "status-confirmed"
      : app.paymentStatus === "Free" ? "status-completed"
      : "status-pending";
    const feeDisplay = app.consultationFee > 0 ? `₹${app.consultationFee}` : "₹0";
    const methodDisplay = app.paymentMethod ? ` · ${escapeHtml(app.paymentMethod)}` : "";
    row.innerHTML = `
      <td><strong>${escapeHtml(app.patientName)}</strong></td>
      <td>${escapeHtml(app.phone)}</td>
      <td>${escapeHtml(app.date)}<br><small>${escapeHtml(app.timeSlot)}</small></td>
      <td>${escapeHtml(app.doctor)}</td>
      <td>${escapeHtml(app.symptoms || "-")}</td>
      <td>
        <strong>${feeDisplay}</strong><br>
        <span class="status-badge ${payBadgeClass}">${escapeHtml(app.paymentStatus || "Pending")}</span><small>${methodDisplay}</small>
      </td>
      <td><span class="status-badge ${statusClass(app.status)}">${escapeHtml(app.status)}</span></td>
      <td class="actions-cell">
        ${
          app.status === "Pending"
            ? `<button class="btn-action btn-confirm" data-action="confirm-appointment" data-id="${app._id}">Confirm</button>`
            : ""
        }
        ${
          app.status === "Confirmed"
            ? `<button class="btn-action btn-complete" data-action="complete-appointment" data-id="${app._id}">Complete</button>`
            : ""
        }
        ${
          app.status !== "Cancelled" && app.status !== "Completed"
            ? `<button class="btn-action btn-cancel" data-action="cancel-appointment" data-id="${app._id}">Cancel</button>`
            : ""
        }
        ${
          app.paymentStatus !== "Paid" && app.paymentStatus !== "Free" && app.status !== "Cancelled"
            ? `<button class="btn-action btn-pay" data-action="pay-appointment" data-id="${app._id}">Mark Paid</button>`
            : ""
        }
        <button class="btn-action btn-delete" data-action="delete-appointment" data-id="${app._id}">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

async function updateAppointmentStatus(id, newStatus) {

  await apiRequest(`${API_BASE}/appointments/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: newStatus }),
  });

  // Find appointment details
  const appointment = appointmentsCache.find(app => app._id === id);

  if (appointment) {

    let message = "";

    if (newStatus === "Confirmed") {

      message =
`🏥 AarogyaCare

Hello ${appointment.patientName},

✅ Your appointment has been CONFIRMED.

📅 Date: ${appointment.date}
🕒 Time: ${appointment.timeSlot}
👨‍⚕️ Doctor: ${appointment.doctor}

Please arrive 10 minutes early.

Thank you.
AarogyaCare`;

    }

    if (newStatus === "Completed") {

      message =
`🏥 AarogyaCare

Hello ${appointment.patientName},

✅ Your appointment has been COMPLETED successfully.

Thank you for visiting AarogyaCare.

Stay Healthy ❤️`;

    }

    if (message) {
      window.open(
        `https://wa.me/91${appointment.phone}?text=${encodeURIComponent(message)}`,
        "_blank"
      );
    }
  }

  showToast(`Appointment marked as ${newStatus.toLowerCase()}`);
  fetchAppointments();
}

async function deleteAppointment(id) {
  if (!confirm("Delete this appointment permanently?")) return;
  await apiRequest(`${API_BASE}/appointments/${id}`, { method: "DELETE" });
  showToast("Appointment deleted");
  fetchAppointments();
}

async function markAppointmentPaid(id) {
  const app = appointmentsCache.find((a) => a._id === id);
  const fee = prompt(
    `Enter consultation fee (₹) for ${app ? app.patientName : "patient"}:`,
    app && app.consultationFee > 0 ? app.consultationFee : "300"
  );
  if (fee === null) return; // cancelled

  const parsedFee = Number(fee);
  if (isNaN(parsedFee) || parsedFee < 0) return showToast("Enter a valid fee amount", "error");

  const method = prompt("Payment method? Enter: Cash, UPI, or Card", "Cash");
  if (method === null) return;
  const validMethods = ["Cash", "UPI", "Card"];
  const chosenMethod = validMethods.find((m) => m.toLowerCase() === method.trim().toLowerCase()) || "Cash";

  await apiRequest(`${API_BASE}/appointments/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      paymentStatus: "Paid",
      paymentMethod: chosenMethod,
      consultationFee: parsedFee,
    }),
  });
  showToast(`Payment of ₹${parsedFee} marked as Paid (${chosenMethod})`);
  fetchAppointments();
  fetchRevenueStats();
}

async function fetchMedicine() {
  if (isLoading) return;
  setLoading(true);
  try {
    const search = document.getElementById("medicineSearch").value.trim();
    const status = document.getElementById("medicineFilter").value;
    const result = await apiRequest(
      `${API_BASE}/medicines${buildQuery({ search, status })}`
    );

    medicinesCache = result.data || [];
    renderMedicineTable(medicinesCache);

    if (status) {
      const statsResult = await apiRequest(
        `${API_BASE}/medicines${buildQuery({ search })}`
      );
      updateMedicineStats(statsResult.data || []);
    } else {
      updateMedicineStats(medicinesCache);
    }
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

function updateMedicineStats(medicines) {
  document.getElementById("medTotalCount").textContent = medicines.length;
  document.getElementById("medLowCount").textContent = medicines.filter(
    (item) => item.isLowStock
  ).length;
  document.getElementById("medExpiryCount").textContent = medicines.filter(
    (item) => item.isExpiringSoon
  ).length;
  document.getElementById("medOutCount").textContent = medicines.filter(
    (item) => item.isOutOfStock
  ).length;
}

function renderMedicineTable(medicines) {
  const body = document.getElementById("medicineBody");
  body.innerHTML = "";
  toggleTableEmpty("medicineBody", "medicineEmpty", medicines.length > 0);

  if (!medicines.length) return;

  medicines.forEach((med) => {
    const warnings = [];
    if (med.isOutOfStock) warnings.push('<span class="warning-tag status-out-of-stock">Out of Stock</span>');
    else if (med.isLowStock) warnings.push('<span class="warning-tag status-low-stock">Low Stock</span>');
    if (med.isExpired) warnings.push('<span class="warning-tag status-expired">Expired</span>');
    else if (med.isExpiringSoon) warnings.push('<span class="warning-tag status-expiring">Expiring Soon</span>');

    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(med.name)}</strong></td>
      <td>${escapeHtml(med.company || "-")}</td>
      <td>${escapeHtml(med.category || "-")}</td>
      <td>${escapeHtml(med.batchNumber || "-")}</td>
      <td>${escapeHtml(med.quantity)}</td>
      <td>₹${escapeHtml(Number(med.price).toFixed(2))}</td>
      <td>${formatDate(med.expiry)}${warnings.length ? `<br>${warnings.join(" ")}` : ""}</td>
      <td><span class="status-badge ${statusClass(med.status)}">${escapeHtml(med.status)}</span></td>
      <td class="actions-cell">
        <button class="btn-action btn-edit" data-action="edit-medicine" data-id="${med._id}">Edit</button>
        <button class="btn-action btn-delete" data-action="delete-medicine" data-id="${med._id}">Delete</button>
      </td>
    `;
    body.appendChild(row);
  });
}

function resetMedicineForm() {
  document.getElementById("medicineForm").reset();
  document.getElementById("medId").value = "";
  document.getElementById("medicineModalTitle").textContent = "Add Medicine";
}

function openMedicineModal(medicine = null) {
  resetMedicineForm();
  if (medicine) {
    document.getElementById("medicineModalTitle").textContent = "Edit Medicine";
    document.getElementById("medId").value = medicine._id;
    document.getElementById("medName").value = medicine.name;
    document.getElementById("medCompany").value = medicine.company || "";
    document.getElementById("medCategory").value = medicine.category || "";
    document.getElementById("medBatch").value = medicine.batchNumber || "";
    document.getElementById("medQty").value = medicine.quantity;
    document.getElementById("medPrice").value = medicine.price;
    document.getElementById("medExpiry").value = toInputDate(medicine.expiry);
    document.getElementById("medDescription").value = medicine.description || "";
  }
  openModal("medicineModal");
}

async function saveMedicine(event) {
  event.preventDefault();

  const payload = {
    name: document.getElementById("medName").value.trim(),
    company: document.getElementById("medCompany").value.trim(),
    category: document.getElementById("medCategory").value.trim(),
    batchNumber: document.getElementById("medBatch").value.trim(),
    quantity: Number(document.getElementById("medQty").value),
    price: Number(document.getElementById("medPrice").value),
    expiry: document.getElementById("medExpiry").value,
    description: document.getElementById("medDescription").value.trim(),
  };

  if (!payload.name) return showToast("Medicine name is required", "error");
  if (Number.isNaN(payload.price) || payload.price < 0) return showToast("Enter a valid price", "error");
  if (Number.isNaN(payload.quantity) || payload.quantity < 0) return showToast("Enter a valid quantity", "error");
  if (!payload.expiry) return showToast("Expiry date is required", "error");

  const medicineId = document.getElementById("medId").value;
  const url = medicineId ? `${API_BASE}/medicines/${medicineId}` : `${API_BASE}/medicines`;
  const method = medicineId ? "PUT" : "POST";
  const saveBtn = document.querySelector("#medicineForm button[type='submit']");

  try {
    saveBtn.disabled = true;
    await apiRequest(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    closeModal("medicineModal");
    showToast(medicineId ? "Medicine updated" : "Medicine added");
    fetchMedicine();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    saveBtn.disabled = false;
  }
}

async function deleteMedicine(id) {
  if (!confirm("Delete this medicine from inventory?")) return;
  try {
    await apiRequest(`${API_BASE}/medicines/${id}`, { method: "DELETE" });
    showToast("Medicine deleted");
    fetchMedicine();
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function fetchPatients() {
  if (isLoading) return;
  setLoading(true);
  try {
    const search = document.getElementById("patientSearch").value.trim();
    const result = await apiRequest(
      `${API_BASE}/patients${buildQuery({ search, type: activePatientType })}`
    );

    patientsCache = result.data || [];
    renderPatientsTable(patientsCache);

    if (activePatientType) {
      const allResult = await apiRequest(
        `${API_BASE}/patients${buildQuery({ search })}`
      );
      updatePatientStats(allResult.data || []);
    } else {
      updatePatientStats(patientsCache);
    }
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

function updatePatientStats(patients) {
  document.getElementById("patTotalCount").textContent = patients.length;
  document.getElementById("patOnlineCount").textContent = patients.filter(
    (item) => item.patientType === "Online"
  ).length;
  document.getElementById("patWalkinCount").textContent = patients.filter(
    (item) => item.patientType === "Walk-in"
  ).length;
}

function renderPatientsTable(patients) {
  const body = document.getElementById("patientsBody");
  body.innerHTML = "";
  toggleTableEmpty("patientsBody", "patientsEmpty", patients.length > 0);

  if (!patients.length) return;

  patients.forEach((patient) => {
    const typeClass = patient.patientType === "Online" ? "status-online" : "status-walkin";
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(patient.name)}</strong></td>
      <td>${escapeHtml(patient.phone)}</td>
      <td><span class="status-badge ${typeClass}">${escapeHtml(patient.patientType)}</span></td>
      <td>${escapeHtml(patient.doctor || "-")}</td>
      <td>${escapeHtml(patient.lastVisit || "-")}</td>
      <td>${escapeHtml(patient.notes || "-")}</td>
      <td class="actions-cell">
        <button class="btn-action btn-history" data-action="view-history" data-id="${patient._id}">History</button>
        <button class="btn-action btn-edit" data-action="edit-patient" data-id="${patient._id}">Edit</button>
        ${
          patient.patientType === "Walk-in"
            ? `<button class="btn-action btn-delete" data-action="delete-patient" data-id="${patient._id}">Delete</button>`
            : ""
        }
      </td>
    `;
    body.appendChild(row);
  });
}

function resetPatientForm() {
  document.getElementById("patientForm").reset();
  document.getElementById("patId").value = "";
  document.getElementById("patLastVisit").value = new Date().toISOString().split("T")[0];
  document.getElementById("patientModalTitle").textContent = "Add Walk-in Patient";
  document.getElementById("patReportFile").value = "";
  document.getElementById("patReportType").value = "Lab Report";
  document.getElementById("patientReportsList").innerHTML = "";
  currentPatientModalData = null;
  toggleReportUploadState("");
}

function openPatientModal(patient = null) {
  resetPatientForm();
  if (patient) {
    document.getElementById("patientModalTitle").textContent =
      patient.patientType === "Online" ? "Edit Online Patient" : "Edit Walk-in Patient";
    document.getElementById("patId").value = patient._id;
    document.getElementById("patName").value = patient.name;
    document.getElementById("patPhone").value = patient.phone;
    document.getElementById("patAge").value = patient.age || "";
    document.getElementById("patGender").value = patient.gender || "Male";
    document.getElementById("patDoctor").value = patient.doctor || "";
    document.getElementById("patLastVisit").value = patient.lastVisit || "";
    document.getElementById("patDisease").value = patient.disease || "";
    document.getElementById("patPrescription").value = patient.prescription || "";
    document.getElementById("patAddress").value = patient.address || "";
    document.getElementById("patNotes").value = patient.notes || "";
    currentPatientModalData = patient;
    renderReportsList("patientReportsList", patient.reports || [], true, patient._id);
    toggleReportUploadState(patient._id);
  }
  openModal("patientModal");
}

async function savePatient(event) {
  event.preventDefault();

  const payload = {
    name: document.getElementById("patName").value.trim(),
    phone: document.getElementById("patPhone").value.trim(),
    age: Number(document.getElementById("patAge").value) || 0,
    gender: document.getElementById("patGender").value,
    doctor: document.getElementById("patDoctor").value.trim(),
    lastVisit: document.getElementById("patLastVisit").value,
    disease: document.getElementById("patDisease").value.trim(),
    prescription: document.getElementById("patPrescription").value.trim(),
    address: document.getElementById("patAddress").value.trim(),
    notes: document.getElementById("patNotes").value.trim(),
  };

  if (!payload.name) return showToast("Patient name is required", "error");
  if (!/^\d{10}$/.test(payload.phone)) return showToast("Phone must be 10 digits", "error");

  const patientId = document.getElementById("patId").value;
  const url = patientId ? `${API_BASE}/patients/${patientId}` : `${API_BASE}/patients`;
  const method = patientId ? "PUT" : "POST";
  const saveBtn = document.querySelector("#patientForm button[type='submit']");

  try {
    saveBtn.disabled = true;
    await apiRequest(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    closeModal("patientModal");
    showToast(patientId ? "Patient updated" : "Walk-in patient added");
    fetchPatients();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    saveBtn.disabled = false;
  }
}

async function deletePatient(id) {
  if (!confirm("Delete this walk-in patient record?")) return;
  try {
    await apiRequest(`${API_BASE}/patients/${id}`, { method: "DELETE" });
    showToast("Patient deleted");
    fetchPatients();
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function viewHistory(id) {
  try {
    const result = await apiRequest(`${API_BASE}/patients/${id}`);
    const patient = result.data;
    let nextVisit = "Not scheduled";
    try {
      const appointmentsResult = await apiRequest(
        `${API_BASE}/appointments/search?phone=${encodeURIComponent(patient.phone)}`
      );
      const today = new Date().toISOString().split("T")[0];
      const upcomingAppointment = (appointmentsResult.data || []).find(
        (appointment) => appointment.date >= today && appointment.status !== "Cancelled"
      );

      if (upcomingAppointment) {
        nextVisit = `${upcomingAppointment.date} | ${upcomingAppointment.timeSlot}`;
      }
    } catch (_error) {
      nextVisit = "Not scheduled";
    }

    patient.nextVisit = nextVisit;
    currentHistoryPatient = patient;
    const historyContent = document.getElementById("historyContent");
    document.getElementById("historyModalTitle").textContent = `${patient.name} — Visit History`;
    renderPrescriptionSummary(patient);
    renderReportsList("historyReportsList", patient.reports || [], true, patient._id);

    // Store patient info for follow-up creation
    window.currentPatient = {
      id: patient._id,
      name: patient.name,
      phone: patient.phone,
      doctor: patient.doctor
    };

    const historyEntries = getDisplayHistoryEntries(patient);

    if (!historyEntries.length) {
      historyContent.innerHTML = `<div class="empty-state-box"><span class="empty-icon">📋</span><p>No visit history recorded yet.</p></div>`;
    } else {
      historyContent.innerHTML = historyEntries
        .map(
          (entry) => `
          <div class="history-item">
            <strong>${escapeHtml(entry.date || "Unknown date")}</strong>
            <div class="history-meta">Doctor: ${escapeHtml(entry.doctor || "-")}</div>
            <div class="history-meta">Symptoms: ${escapeHtml(entry.symptoms || "-")}</div>
            <div class="history-meta">Prescription: ${escapeHtml(entry.prescription || "-")}</div>
            <div class="history-meta">Notes: ${escapeHtml(entry.notes || "-")}</div>
          </div>
        `
        )
        .join("");
    }

    openModal("historyModal");
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function openFollowUpModal() {
  if (!window.currentPatient) {
    showToast("Patient information not available", "error");
    return;
  }

  const patient = window.currentPatient;
  document.getElementById("followUpPatientId").value = patient.id;
  document.getElementById("followUpPatientName").value = patient.name;
  document.getElementById("followUpPhone").value = patient.phone;
  document.getElementById("followUpDoctor").value = patient.doctor || "General Physician (Dr. A. Verma)";
  
  document.getElementById("followUpPatientDisplay").value = patient.name;
  document.getElementById("followUpDoctorDisplay").value = patient.doctor || "General Physician (Dr. A. Verma)";
  
  // Set minimum date to today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById("followUpDate").setAttribute('min', today);
  
  closeModal("historyModal");
  openModal("followUpModal");
}

async function saveFollowUp(event) {
  event.preventDefault();
  if (isLoading) return;
  setLoading(true);

  try {
    const payload = {
      patientName: document.getElementById("followUpPatientName").value,
      phone: document.getElementById("followUpPhone").value,
      date: document.getElementById("followUpDate").value,
      timeSlot: document.getElementById("followUpTimeSlot").value,
      doctor: document.getElementById("followUpDoctor").value,
      symptoms: document.getElementById("followUpNotes").value || "Follow-up appointment",
      isFollowUp: true,
      followUpNotes: document.getElementById("followUpNotes").value
    };

    await apiRequest(`${API_BASE}/appointments`, {
      method: "POST",
      body: JSON.stringify(payload)
    });

    // Update patient history
    const historyEntry = {
      date: payload.date,
      doctor: payload.doctor,
      symptoms: payload.followUpNotes || "Follow-up appointment",
      prescription: "",
      notes: `Follow-up scheduled for ${payload.timeSlot}`
    };

    const patientId = document.getElementById("followUpPatientId").value;
    await apiRequest(`${API_BASE}/patients/${patientId}`, {
      method: "PUT",
      body: JSON.stringify({ history: { $push: historyEntry } })
    });

    showToast("Follow-up appointment created successfully", "success");
    closeModal("followUpModal");
    fetchAppointments();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

async function fetchAnalytics() {
  if (isLoading) return;
  setLoading(true);
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // Fetch all data
    const [appointmentsResult, patientsResult, medicinesResult] = await Promise.all([
      apiRequest(`${API_BASE}/appointments`),
      apiRequest(`${API_BASE}/patients`),
      apiRequest(`${API_BASE}/medicines`)
    ]);

    const appointments = appointmentsResult.data || [];
    const patients = patientsResult.data || [];
    const medicines = medicinesResult.data || [];

    // Calculate today's stats
    const todayAppointments = appointments.filter(app => app.date === today);
    const pendingAppointments = appointments.filter(app => app.status === 'Pending');
    const confirmedToday = todayAppointments.filter(app => app.status === 'Confirmed');
    const completedToday = todayAppointments.filter(app => app.status === 'Completed');
    const lowStockItems = medicines.filter(med => med.isLowStock || med.isOutOfStock);
    const todayFollowUps = todayAppointments.filter(app => app.isFollowUp);

    // Update UI
    document.getElementById("todayAppointments").textContent = todayAppointments.length;
    document.getElementById("totalPatients").textContent = patients.length;
    document.getElementById("totalMedicines").textContent = medicines.length;
    document.getElementById("lowStockCount").textContent = lowStockItems.length;
    document.getElementById("pendingAppointments").textContent = pendingAppointments.length;
    document.getElementById("confirmedToday").textContent = confirmedToday.length;
    document.getElementById("completedToday").textContent = completedToday.length;
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

async function fetchAvailability() {
  if (isLoading) return;
  setLoading(true);
  try {
    const result = await apiRequest(`${API_BASE}/doctor-availability`);
    const availability = result.data;

    document.getElementById("startTime").value = availability.startTime || "09:00";
    document.getElementById("endTime").value = availability.endTime || "21:00";
    document.getElementById("lunchBreakStart").value = availability.lunchBreakStart || "13:00";
    document.getElementById("lunchBreakEnd").value = availability.lunchBreakEnd || "14:00";
    document.getElementById("weeklyOff").value = availability.weeklyOff || "Sunday";
    document.getElementById("leaveDates").value = (availability.leaveDates || []).join(", ");

    // Set working days checkboxes
    const workingDays = availability.workingDays || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    document.querySelectorAll(".workingDay").forEach(checkbox => {
      checkbox.checked = workingDays.includes(checkbox.value);
    });
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

async function saveAvailability(event) {
  event.preventDefault();
  if (isLoading) return;
  setLoading(true);

  try {
    const workingDays = [];
    document.querySelectorAll(".workingDay:checked").forEach(checkbox => {
      workingDays.push(checkbox.value);
    });

    const leaveDatesStr = document.getElementById("leaveDates").value;
    const leaveDates = leaveDatesStr ? leaveDatesStr.split(",").map(d => d.trim()).filter(d => d) : [];

    const payload = {
      startTime: document.getElementById("startTime").value,
      endTime: document.getElementById("endTime").value,
      lunchBreakStart: document.getElementById("lunchBreakStart").value,
      lunchBreakEnd: document.getElementById("lunchBreakEnd").value,
      weeklyOff: document.getElementById("weeklyOff").value,
      workingDays,
      leaveDates
    };

    await apiRequest(`${API_BASE}/doctor-availability`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });

    showToast("Availability saved successfully", "success");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setLoading(false);
  }
}

// ─── QUEUE MANAGEMENT ─────────────────────────────────────────────────────────

let queueAutoRefreshTimer = null;

async function fetchQueueState() {
  try {
    const result = await apiRequest(`${API_BASE}/queue/state`);
    const d = result.data;

    document.getElementById("qStatStatus").textContent = d.status;
    document.getElementById("qStatCurrent").textContent = d.currentToken > 0 ? `T-${String(d.currentToken).padStart(3,"0")}` : "-";
    document.getElementById("qStatWaiting").textContent = d.waitingCount;
    document.getElementById("qStatCompleted").textContent = d.completedCount;

    // Populate schedule fields
    document.getElementById("qClinicStart").value = d.schedule.clinicStart || "09:00";
    document.getElementById("qClinicEnd").value   = d.schedule.clinicEnd   || "21:00";
    document.getElementById("qLunchStart").value  = d.schedule.lunchStart  || "13:00";
    document.getElementById("qLunchEnd").value    = d.schedule.lunchEnd    || "14:00";
    document.getElementById("qAvgConsult").value  = d.avgConsultMins       || 10;

    // Fetch today's token list
    const today = new Date().toISOString().split("T")[0];
    const apptResult = await apiRequest(`${API_BASE}/appointments?search=&status=`);
    const todayTokens = (apptResult.data || [])
      .filter(a => a.date === today && a.tokenNumber != null && a.status !== "Cancelled")
      .sort((a, b) => a.tokenNumber - b.tokenNumber);

    renderQueueTable(todayTokens, d.currentToken);
  } catch (error) {
    showToast(error.message, "error");
  }
}

function renderQueueTable(tokens, currentToken) {
  const body = document.getElementById("queueTableBody");
  const empty = document.getElementById("queueEmpty");
  const tableScroll = body.closest(".table-scroll");

  body.innerHTML = "";
  if (!tokens.length) {
    empty.style.display = "block";
    tableScroll.style.display = "none";
    return;
  }
  empty.style.display = "none";
  tableScroll.style.display = "block";

  tokens.forEach(a => {
    const isCurrent = a.tokenNumber === currentToken;
    const isCompleted = a.status === "Completed";
    const row = document.createElement("tr");
    if (isCurrent) row.classList.add("queue-token-current");
    if (isCompleted) row.classList.add("queue-token-completed");
    row.innerHTML = `
      <td><strong>T-${String(a.tokenNumber).padStart(3,"0")}</strong>${isCurrent ? ' <span class="status-badge status-confirmed">Now</span>' : ""}</td>
      <td>${escapeHtml(a.patientName)}</td>
      <td>${escapeHtml(a.phone)}</td>
      <td>${escapeHtml(a.timeSlot)}</td>
      <td>${escapeHtml(a.doctor)}</td>
      <td><span class="status-badge ${statusClass(a.status)}">${escapeHtml(a.status)}</span></td>
    `;
    body.appendChild(row);
  });
}

async function queueAction(action, extraPayload = {}) {
  try {
    await apiRequest(`${API_BASE}/queue/action`, {
      method: "POST",
      body: JSON.stringify({ action, ...extraPayload }),
    });
    showToast(`Queue: ${action.replace(/_/g, " ")}`);
    fetchQueueState();
  } catch (error) {
    showToast(error.message, "error");
  }
}

function startQueueAutoRefresh() {
  stopQueueAutoRefresh();
  queueAutoRefreshTimer = setInterval(fetchQueueState, 15000);
}

function stopQueueAutoRefresh() {
  if (queueAutoRefreshTimer) {
    clearInterval(queueAutoRefreshTimer);
    queueAutoRefreshTimer = null;
  }
}

function debounce(fn, delay = 350) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".nav-link[data-section]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      showSection(link.dataset.section, link);
    });
  });

  document.getElementById("sidebarToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
    document.getElementById("sidebarOverlay").classList.toggle("open");
  });

  document.getElementById("sidebarOverlay").addEventListener("click", closeSidebar);

  document.getElementById("logoutBtn").addEventListener("click", (event) => {
    event.preventDefault();
    if (confirm("Logout from admin panel?")) {
      sessionStorage.removeItem('adminAuthenticated');
      localStorage.removeItem('adminAuthenticated');
      window.location.href = "login.html";
    }
  });

  document.getElementById("refreshAppointments").addEventListener("click", fetchAppointments);
  document.getElementById("refreshMedicine").addEventListener("click", fetchMedicine);
  document.getElementById("refreshPatients").addEventListener("click", fetchPatients);
  document.getElementById("refreshAnalytics").addEventListener("click", fetchAnalytics);
  document.getElementById("refreshAvailability").addEventListener("click", fetchAvailability);
  document.getElementById("refreshQueue").addEventListener("click", fetchQueueState);

  // Queue control buttons
  document.getElementById("qBtnStart").addEventListener("click", () => queueAction("start"));
  document.getElementById("qBtnNext").addEventListener("click", () => queueAction("next"));
  document.getElementById("qBtnPrev").addEventListener("click", () => queueAction("previous"));
  document.getElementById("qBtnSkip").addEventListener("click", () => queueAction("skip"));
  document.getElementById("qBtnComplete").addEventListener("click", () => queueAction("complete"));
  document.getElementById("qBtnPause").addEventListener("click", () => queueAction("pause"));
  document.getElementById("qBtnResume").addEventListener("click", () => queueAction("resume"));
  document.getElementById("qBtnLunchStart").addEventListener("click", () => queueAction("lunch_start"));
  document.getElementById("qBtnLunchEnd").addEventListener("click", () => queueAction("lunch_end"));
  document.getElementById("qBtnClose").addEventListener("click", () => queueAction("close"));
  document.getElementById("qBtnSaveSchedule").addEventListener("click", () => {
    queueAction("update_schedule", {
      avgConsultMins: document.getElementById("qAvgConsult").value,
      clinicStart: document.getElementById("qClinicStart").value,
      clinicEnd:   document.getElementById("qClinicEnd").value,
      lunchStart:  document.getElementById("qLunchStart").value,
      lunchEnd:    document.getElementById("qLunchEnd").value,
    });
  });

  // Auto-refresh queue every 15s when section is visible
  document.querySelectorAll(".nav-link[data-section]").forEach(link => {
    link.addEventListener("click", () => {
      if (link.dataset.section === "queue") {
        startQueueAutoRefresh();
      } else {
        stopQueueAutoRefresh();
      }
    });
  });
  document.getElementById("downloadPrescriptionBtn").addEventListener("click", downloadPrescriptionPdf);
  document.getElementById("printPrescriptionBtn").addEventListener("click", printPrescription);

  document.getElementById("openMedicineModal").addEventListener("click", () => openMedicineModal());
  document.getElementById("openPatientModal").addEventListener("click", () => openPatientModal());
  document.getElementById("uploadReportBtn").addEventListener("click", uploadPatientReport);

  document.getElementById("medicineForm").addEventListener("submit", saveMedicine);
  document.getElementById("patientForm").addEventListener("submit", savePatient);
  document.getElementById("availabilityForm").addEventListener("submit", saveAvailability);
  document.getElementById("followUpForm").addEventListener("submit", saveFollowUp);
  document.getElementById("createFollowUpBtn").addEventListener("click", openFollowUpModal);

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.dataset.close));
  });

  document.querySelectorAll(".modal").forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeModal(modal.id);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAllModals();
  });

  document.getElementById("appointmentSearch").addEventListener("input", debounce(fetchAppointments));
  document.getElementById("appointmentFilter").addEventListener("change", fetchAppointments);
  document.getElementById("medicineSearch").addEventListener("input", debounce(fetchMedicine));
  document.getElementById("medicineFilter").addEventListener("change", fetchMedicine);
  document.getElementById("patientSearch").addEventListener("input", debounce(fetchPatients));

  document.getElementById("patientTypeTabs").addEventListener("click", (event) => {
    const button = event.target.closest(".tab-btn");
    if (!button) return;
    document.querySelectorAll("#patientTypeTabs .tab-btn").forEach((tab) => {
      tab.classList.remove("active");
    });
    button.classList.add("active");
    activePatientType = button.dataset.type;
    fetchPatients();
  });

  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;

    const { action, id } = button.dataset;
    button.disabled = true;

    try {
      if (action === "confirm-appointment") await updateAppointmentStatus(id, "Confirmed");
      if (action === "complete-appointment") await updateAppointmentStatus(id, "Completed");
      if (action === "cancel-appointment") await updateAppointmentStatus(id, "Cancelled");
      if (action === "delete-appointment") await deleteAppointment(id);
      if (action === "pay-appointment") await markAppointmentPaid(id);
      if (action === "delete-medicine") await deleteMedicine(id);
      if (action === "delete-patient") await deletePatient(id);
      if (action === "delete-report") {
        await deletePatientReport(button.dataset.patientId, button.dataset.reportId);
      }
      if (action === "view-history") await viewHistory(id);

      if (action === "edit-medicine") {
        const medicine = medicinesCache.find((item) => item._id === id);
        if (medicine) openMedicineModal(medicine);
      }

      if (action === "edit-patient") {
        const patient = patientsCache.find((item) => item._id === id);
        if (patient) openPatientModal(patient);
      }
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  fetchAppointments();
});
