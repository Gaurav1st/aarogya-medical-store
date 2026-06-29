document.addEventListener('DOMContentLoaded', () => {
    const form        = document.getElementById('appointmentForm');
    const submitBtn   = document.getElementById('submitBtn');
    const feedback    = document.getElementById('formFeedback');
    const dateInput   = document.getElementById('date');

    // OTP elements
    const otpPanel      = document.getElementById('otpPanel');
    const otpEmailHint  = document.getElementById('otpEmailHint');
    const otpInput      = document.getElementById('otpInput');
    const verifyOtpBtn  = document.getElementById('verifyOtpBtn');
    const otpError      = document.getElementById('otpError');
    const otpSuccess    = document.getElementById('otpSuccess');
    const resendOtpBtn  = document.getElementById('resendOtpBtn');
    const otpCountdown  = document.getElementById('otpCountdown');
    const otpTimerText  = document.getElementById('otpTimerText');

    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);

    let doctorAvailability = null;
    let pendingPayload     = null;   // form data waiting for OTP
    let verifiedToken      = null;   // set after successful OTP verify
    let resendTimer        = null;

    function getApiBase() {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            return 'http://localhost:5000/api';
        }
        return 'https://aarogya-backend-j3kp.onrender.com/api';
    }

    const API_BASE = getApiBase();

    // ── Doctor availability ──────────────────────────────────────────────────
    async function fetchDoctorAvailability() {
        try {
            const response = await fetch(`${API_BASE}/doctor-availability`);
            const data = await response.json();
            if (data.success) doctorAvailability = data.data;
        } catch (error) {
            console.error('Error fetching availability:', error);
        }
    }

    function isDateUnavailable(dateStr) {
        if (!doctorAvailability) return false;
        const date    = new Date(dateStr);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        if (doctorAvailability.weeklyOff === dayName) return `Doctor is off on ${dayName}`;
        if (!doctorAvailability.workingDays.includes(dayName)) return `Doctor is not available on ${dayName}`;
        if (doctorAvailability.leaveDates && doctorAvailability.leaveDates.includes(dateStr)) return 'Doctor is on leave on this date';
        return false;
    }

    dateInput.addEventListener('change', () => {
        const unavailableReason = isDateUnavailable(dateInput.value);
        if (unavailableReason) {
            feedback.style.color = 'var(--error)';
            feedback.innerText   = `⚠️ ${unavailableReason}. Please select another date.`;
            dateInput.value = '';
        } else {
            feedback.innerText = '';
        }
    });

    fetchDoctorAvailability();

    // ── OTP helpers ──────────────────────────────────────────────────────────
    function showOtpError(msg) {
        otpError.textContent    = msg;
        otpError.style.display  = 'block';
        otpSuccess.style.display = 'none';
    }

    function showOtpSuccess(msg) {
        otpSuccess.textContent   = msg;
        otpSuccess.style.display = 'block';
        otpError.style.display   = 'none';
    }

    function clearOtpMessages() {
        otpError.style.display   = 'none';
        otpSuccess.style.display = 'none';
    }

    function startResendCountdown() {
        let seconds = 60;
        resendOtpBtn.disabled = true;
        otpTimerText.style.display = 'inline';
        otpCountdown.textContent = seconds;

        clearInterval(resendTimer);
        resendTimer = setInterval(() => {
            seconds -= 1;
            otpCountdown.textContent = seconds;
            if (seconds <= 0) {
                clearInterval(resendTimer);
                resendOtpBtn.disabled      = false;
                otpTimerText.style.display = 'none';
            }
        }, 1000);
    }

    async function sendOtp(email) {
        clearOtpMessages();
        try {
            const res  = await fetch(`${API_BASE}/otp/send`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ email }),
            });
            const data = await res.json();

            if (!res.ok || data.success === false) {
                throw new Error(data.message || 'Failed to send OTP');
            }

            // devMode = email not configured yet, OTP is in server console
            if (data.devMode) {
                showOtpSuccess('⚠️ Email not configured — check server console for OTP (dev mode)');
            } else {
                showOtpSuccess(`OTP sent to ${email}. Check your inbox.`);
            }

            startResendCountdown();
            return true;
        } catch (err) {
            showOtpError(err.message);
            return false;
        }
    }

    // ── Form submit → send OTP ───────────────────────────────────────────────
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        feedback.innerText = '';
        const phone = form.phone.value.trim();
        const email = form.email.value.trim();

        if (!/^\d{10}$/.test(phone)) {
            feedback.style.color = 'var(--error)';
            feedback.innerText   = 'Please enter a valid 10-digit phone number.';
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            feedback.style.color = 'var(--error)';
            feedback.innerText   = 'Please enter a valid email address.';
            return;
        }

        const unavailableReason = isDateUnavailable(dateInput.value);
        if (unavailableReason) {
            feedback.style.color = 'var(--error)';
            feedback.innerText   = `⚠️ ${unavailableReason}. Please select another date.`;
            return;
        }

        // Store form data — do NOT submit yet
        const formData   = new FormData(form);
        pendingPayload   = {
            patientName: formData.get('patientName'),
            phone,
            email,
            date:        formData.get('date'),
            timeSlot:    formData.get('timeSlot'),
            doctor:      formData.get('doctor'),
            symptoms:    formData.get('symptoms'),
        };

        submitBtn.disabled   = true;
        submitBtn.innerText  = 'Sending OTP...';

        const sent = await sendOtp(email);

        submitBtn.disabled  = false;
        submitBtn.innerText = 'Confirm Appointment';

        if (sent) {
            // Hide form fields, show OTP panel
            form.querySelectorAll('.input-group, .row-2, button[type=submit], #formFeedback').forEach(el => {
                el.style.display = 'none';
            });
            otpEmailHint.textContent = email;
            otpPanel.classList.add('show');
            otpPanel.style.display = 'block';
            otpInput.focus();
        }
    });

    // ── Verify OTP → save appointment ────────────────────────────────────────
    verifyOtpBtn.addEventListener('click', async () => {
        const otp = otpInput.value.trim();
        if (!otp || otp.length !== 6) {
            showOtpError('Please enter the 6-digit OTP.');
            return;
        }

        clearOtpMessages();
        verifyOtpBtn.disabled   = true;
        verifyOtpBtn.textContent = 'Verifying...';

        try {
            const res  = await fetch(`${API_BASE}/otp/verify`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ email: pendingPayload.email, otp }),
            });
            const data = await res.json();

            if (!res.ok || data.success === false) {
                throw new Error(data.message || 'Verification failed');
            }

            verifiedToken = data.verifiedToken;
            showOtpSuccess('✅ OTP verified! Booking your appointment...');

            // Now save the appointment
            const bookRes  = await fetch(`${API_BASE}/appointments`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ ...pendingPayload, otpVerified: true, verifiedToken }),
            });
            const bookData = await bookRes.json();

            if (!bookRes.ok || bookData.success === false) {
                throw new Error(bookData.message || 'Appointment booking failed');
            }

            localStorage.setItem('lastBookingName', pendingPayload.patientName);
            window.location.href = 'thankyou.html';

        } catch (err) {
            showOtpError(err.message);
            verifyOtpBtn.disabled   = false;
            verifyOtpBtn.textContent = 'Verify OTP & Book Appointment';
        }
    });

    // ── Resend OTP ───────────────────────────────────────────────────────────
    resendOtpBtn.addEventListener('click', async () => {
        if (!pendingPayload) return;
        resendOtpBtn.disabled = true;
        await sendOtp(pendingPayload.email);
        otpInput.value = '';
        otpInput.focus();
    });

    // ── Allow pressing Enter in OTP input ────────────────────────────────────
    otpInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') verifyOtpBtn.click();
    });
});
