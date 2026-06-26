document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('appointmentForm');
    const submitBtn = document.getElementById('submitBtn');
    const feedback = document.getElementById('formFeedback');

    // 1. Set the 'Preferred Date' picker so users cannot select yesterday
    const dateInput = document.getElementById('date');
    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);

    // 2. Listen to Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault(); // Stop page from refreshing!

        // Put UI into "Loading" state
        submitBtn.disabled = true;
        submitBtn.innerText = "Securing your slot...";
        feedback.innerText = "";

        // Gather data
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
            /* ARCHITECT NOTE: 
               Right now we point to localhost:5000. 
               When we deploy to Render in Step 5, we will change this string to:
               "https://your-live-backend.onrender.com/api/appointments"
            */
            const response = await fetch('http://localhost:5000/api/appointments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (response.ok) {
                // Success! Save booking ID to local storage just in case, then redirect
                localStorage.setItem('lastBookingName', payload.patientName);
                window.location.href = 'thankyou.html';
            } else {
                throw new Error(data.message || 'Server rejected booking');
            }

        } catch (error) {
            console.error("Booking Error:", error);
            feedback.style.color = "var(--error)";
            feedback.innerText = "⚠️ Could not connect to clinic server. Is the backend running?";
            submitBtn.disabled = false;
            submitBtn.innerText = "Confirm Appointment";
        }
    });
});