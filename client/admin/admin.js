function getApiBase() {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "http://localhost:5000/api";
  }
  return "https://aarogya-backend-j3kp.onrender.com/api";
}

const API_BASE = getApiBase();

let appointmentsCache = [];
let medicinesCache = [];
let patientsCache = [];
let activePatientType = "";
let isLoading = false;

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

  closeSidebar();
}

function closeSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("open");
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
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
    row.innerHTML = `
      <td><strong>${escapeHtml(app.patientName)}</strong></td>
      <td>${escapeHtml(app.phone)}</td>
      <td>${escapeHtml(app.date)}<br><small>${escapeHtml(app.timeSlot)}</small></td>
      <td>${escapeHtml(app.doctor)}</td>
      <td>${escapeHtml(app.symptoms || "-")}</td>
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
}

function openPatientModal(patient = null) {
  resetPatientForm();
  if (patient) {
    document.getElementById("patientModalTitle").textContent = "Edit Walk-in Patient";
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
    const historyContent = document.getElementById("historyContent");
    document.getElementById("historyModalTitle").textContent = `${patient.name} — Visit History`;

    // Store patient info for follow-up creation
    window.currentPatient = {
      id: patient._id,
      name: patient.name,
      phone: patient.phone,
      doctor: patient.doctor
    };

    if (!patient.history || !patient.history.length) {
      historyContent.innerHTML = `<div class="empty-state-box"><span class="empty-icon">📋</span><p>No visit history recorded yet.</p></div>`;
    } else {
      historyContent.innerHTML = patient.history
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

  document.getElementById("openMedicineModal").addEventListener("click", () => openMedicineModal());
  document.getElementById("openPatientModal").addEventListener("click", () => openPatientModal());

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
      if (action === "delete-medicine") await deleteMedicine(id);
      if (action === "delete-patient") await deletePatient(id);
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
