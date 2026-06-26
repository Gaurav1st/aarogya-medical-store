const API_URL = 'https://aarogya-backend-j3kp.onrender.com/api/appointments';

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
    }
}

function renderTable(appointments) {
    const tableBody = document.getElementById('tableBody');
    tableBody.innerHTML = ''; 
    appointments.forEach(app => {
        const row = `<tr>
            <td><strong>${app.patientName}</strong></td>
            <td>${app.phone}</td>
            <td>${app.date}<br><small>${app.timeSlot}</small></td>
            <td>${app.doctor}</td>
            <td><span class="status-badge">${app.status}</span></td>
            <td>
                ${app.status === 'Pending' ? `<button class="btn-confirm" onclick="updateStatus('${app._id}', 'Confirmed')">Confirm</button>` : ''}
                <button class="btn-delete" onclick="deleteBooking('${app._id}')">Delete</button>
            </td>
        </tr>`;
        tableBody.innerHTML += row;
    });
}

async function updateStatus(id, newStatus) {
    try {
        const res = await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        if(res.ok) { location.reload(); }
    } catch(err) { console.error(err); }
}

async function deleteBooking(id) {
    if(confirm("Are you sure?")) {
        try {
            const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
            if(res.ok) { location.reload(); }
        } catch(err) { console.error(err); }
    }
}

fetchAppointments();