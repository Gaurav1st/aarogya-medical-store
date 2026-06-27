document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('appointmentForm');
    const submitBtn = document.getElementById('submitBtn');
    const feedback = document.getElementById('formFeedback');

    const dateInput = document.getElementById('date');
    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        submitBtn.disabled = true;
        submitBtn.innerText = "Securing your slot...";
        feedback.innerText = "";

        const formData = new FormData(form);
        const payload = {
            patientName: formData.get('patientName'),
            phone: formData.get('phone'),
            date: formData.get('date'),
            timeSlot: formData.get('timeSlot'),
            doctor: formData.get('doctor'),
            symptoms: formData.get('symptoms')
        };

        try {
            const API_BASE =
                window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
                    ? 'http://localhost:5000/api'
                    : 'https://aarogya-backend-j3kp.onrender.com/api';

            const response = await fetch(`${API_BASE}/appointments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (response.ok) {
                localStorage.setItem('lastBookingName', payload.patientName);
                window.location.href = 'thankyou.html';
            } else {
                throw new Error(data.message || 'Server rejected booking');
            }

        } catch (error) {
            console.error("Booking Error:", error);
            feedback.style.color = "var(--error)";
            feedback.innerText = "⚠️ Could not connect to clinic server.";
            submitBtn.disabled = false;
            submitBtn.innerText = "Confirm Appointment";
        }
    });
});