document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('appointmentForm');
    const submitBtn = document.getElementById('submitBtn');
    const feedback = document.getElementById('formFeedback');
    const dateInput = document.getElementById('date');

    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);

    let doctorAvailability = null;

    function getApiBase() {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            return 'http://localhost:5000/api';
        }
        return 'https://aarogya-backend-j3kp.onrender.com/api';
    }

    async function fetchDoctorAvailability() {
        try {
            const response = await fetch(`${getApiBase()}/doctor-availability`);
            const data = await response.json();
            if (data.success) {
                doctorAvailability = data.data;
            }
        } catch (error) {
            console.error('Error fetching availability:', error);
        }
    }

    function isDateUnavailable(dateStr) {
        if (!doctorAvailability) return false;

        const date = new Date(dateStr);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });

        // Check if it's a weekly off
        if (doctorAvailability.weeklyOff === dayName) {
            return `Doctor is off on ${dayName}`;
        }

        // Check if it's not a working day
        if (!doctorAvailability.workingDays.includes(dayName)) {
            return `Doctor is not available on ${dayName}`;
        }

        // Check if it's a leave date
        if (doctorAvailability.leaveDates && doctorAvailability.leaveDates.includes(dateStr)) {
            return 'Doctor is on leave on this date';
        }

        return false;
    }

    dateInput.addEventListener('change', () => {
        const selectedDate = dateInput.value;
        const unavailableReason = isDateUnavailable(selectedDate);
        
        if (unavailableReason) {
            feedback.style.color = 'var(--error)';
            feedback.innerText = `⚠️ ${unavailableReason}. Please select another date.`;
            dateInput.value = '';
        } else {
            feedback.innerText = '';
        }
    });

    // Fetch availability on page load
    fetchDoctorAvailability();

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const phone = form.phone.value.trim();
        if (!/^\d{10}$/.test(phone)) {
            feedback.style.color = 'var(--error)';
            feedback.innerText = 'Please enter a valid 10-digit phone number.';
            return;
        }

        const selectedDate = dateInput.value;
        const unavailableReason = isDateUnavailable(selectedDate);
        if (unavailableReason) {
            feedback.style.color = 'var(--error)';
            feedback.innerText = `⚠️ ${unavailableReason}. Please select another date.`;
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
