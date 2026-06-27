document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('appointmentForm');
    const submitBtn = document.getElementById('submitBtn');
    const feedback = document.getElementById('formFeedback');

    const dateInput = document.getElementById('date');
    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);

    function getApiBase() {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            return 'http://localhost:5000/api';
        }
        return 'https://aarogya-backend-j3kp.onrender.com/api';
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const phone = form.phone.value.trim();
        if (!/^\d{10}$/.test(phone)) {
            feedback.style.color = 'var(--error)';
            feedback.innerText = 'Please enter a valid 10-digit phone number.';
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerText = 'Securing your slot...';
        feedback.innerText = '';

        const formData = new FormData(form);
        const payload = {
            patientName: formData.get('patientName'),
            phone,
            date: formData.get('date'),
            timeSlot: formData.get('timeSlot'),
            doctor: formData.get('doctor'),
            symptoms: formData.get('symptoms')
        };

        try {
            const response = await fetch(`${getApiBase()}/appointments`, {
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
            console.error('Booking Error:', error);
            feedback.style.color = 'var(--error)';
            feedback.innerText = `⚠️ ${error.message || 'Could not connect to clinic server.'}`;
            submitBtn.disabled = false;
            submitBtn.innerText = 'Confirm Appointment';
        }
    });
});
