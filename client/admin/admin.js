const API_URL = 'http://localhost:5000/api/appointments';

async function fetchAppointments() {
    try {
        const response = await fetch(API_URL);
        const result = await response.json();
        
        if (result.success) {
            renderTable(result.data);
            updateStats(result.data);
        }
    } catch (error) {
        console.error("Fetch Error:", error);
        alert("Cannot connect to server. Check if backend is running.");
    }
}

function renderTable(appointments) {
    const tableBody = document.getElementById('tableBody');
    tableBody.innerHTML = ''; // Clear old data

    appointments.forEach(app => {
        const row = `
            <tr>
                <td><strong>${app.patientName}</strong></td>
                <td>${app.phone}</td>
                <td>${app.date}<br><small>${app.timeSlot}</small></td>
                <td>${app.doctor}</td>
                <td><span class="status-badge status-${app.status.toLowerCase()}">${app.status}</span></td>
                <td>
                    ${app.status === 'Pending' ? `<button class="btn-action btn-confirm" onclick="updateStatus('${app._id}', 'Confirmed')">Confirm</button>` : ''}
                    <button class="btn-action btn-delete" onclick="deleteBooking('${app._id}')">Delete</button>
                </td>
            </tr>
        `;
        tableBody.innerHTML += row;
    });
}

function updateStats(appointments) {
    document.getElementById('totalCount').innerText = appointments.length;
    document.getElementById('pendingCount').innerText = appointments.filter(a => a.status === 'Pending').length;
    document.getElementById('confirmedCount').innerText = appointments.filter(a => a.status === 'Confirmed').length;
}

// Ye functions Backend Routes banane ke baad perfectly kaam karenge
async function updateStatus(id, newStatus) {
    // API logic to update status...
    alert("Updating status to " + newStatus);
}

async function deleteBooking(id) {
    if(confirm("Are you sure?")) {
        // API logic to delete...
        alert("Deleting booking...");
    }
}

// Load data on page open
fetchAppointments();