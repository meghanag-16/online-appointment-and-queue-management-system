-- Test data for the performance tests: a hospital with a few years of use.
-- Run once on a THROWAWAY database that the backend has already started on (it creates the tables and
-- the demo accounts). Every generated login uses the demo password (APP_SEED_DEFAULT_PASSWORD).
--   100 doctors (load.d1 … load.d100), 5000 patients (load.p1 … load.p5000),
--   about 84,000 past slots with 59,000 past appointments and bills, a full queue for today,
--   and open slots for the next 14 days.

SET SESSION cte_max_recursion_depth = 200000;
SET @pw   = (SELECT password FROM users WHERE username = 'patient');
SET @today = CURRENT_DATE;

DROP TEMPORARY TABLE IF EXISTS perf_n;
CREATE TEMPORARY TABLE perf_n (n INT PRIMARY KEY)
  WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 5000) SELECT n FROM s;

INSERT INTO users (user_id, name, date_of_birth, gender, phone_number, email, username, password, role, account_status)
SELECT CONCAT('LOAD-D-', n), CONCAT('Dr. Load Doctor ', n), '1980-01-01', 'OTHER', CONCAT('97', LPAD(n, 8, '0')),
       CONCAT('load.d', n, '@example.test'), CONCAT('load.d', n), @pw, 'DOCTOR', 'ACTIVE'
FROM perf_n WHERE n <= 100;
INSERT INTO doctors (user_id, department_id, qualification, specialization, consultation_fee)
SELECT CONCAT('LOAD-D-', n), ELT(1 + n % 5, 'DEPT-CARD', 'DEPT-ORTH', 'DEPT-PEDS', 'DEPT-GENM', 'DEPT-DERM'),
       'MBBS, MD', ELT(1 + n % 5, 'Cardiologist', 'Orthopedic Surgeon', 'Pediatrician', 'General Physician', 'Dermatologist'),
       400 + (n % 6) * 100
FROM perf_n WHERE n <= 100;

INSERT INTO users (user_id, name, date_of_birth, gender, phone_number, email, username, password, role, account_status)
SELECT CONCAT('LOAD-P-', n), CONCAT('Load Patient ', n), '1990-01-01', 'OTHER', CONCAT('96', LPAD(n, 8, '0')),
       CONCAT('load.p', n, '@example.test'), CONCAT('load.p', n), @pw, 'PATIENT', 'ACTIVE'
FROM perf_n;
INSERT INTO patients (user_id, blood_group) SELECT CONCAT('LOAD-P-', n), 'O+' FROM perf_n;
INSERT INTO medical_records (patient_id) SELECT CONCAT('LOAD-P-', n) FROM perf_n;

-- 14 half-hour slots a day (09:00-13:00, 14:00-17:00) for 60 past days, today and 14 days ahead
INSERT INTO time_slots (doctor_id, start_time, end_time, status)
SELECT CONCAT('LOAD-D-', d.n), t.start_time, t.start_time + INTERVAL 30 MINUTE,
       IF(t.day <= 0 AND (d.n + t.day + 60 + t.k) % 10 < 7 OR t.day = 0, 'BOOKED', 'AVAILABLE')
FROM (WITH RECURSIVE days(day) AS (SELECT -60 UNION ALL SELECT day + 1 FROM days WHERE day < 14),
           ks(k) AS (SELECT 0 UNION ALL SELECT k + 1 FROM ks WHERE k < 13)
      SELECT day, k, TIMESTAMP(@today + INTERVAL day DAY, '09:00:00')
                     + INTERVAL (k * 30 + IF(k >= 8, 60, 0)) MINUTE AS start_time
      FROM days CROSS JOIN ks) t
CROSS JOIN (WITH RECURSIVE d(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM d WHERE n < 100) SELECT n FROM d) d;

INSERT INTO appointments (patient_id, doctor_id, slot_id, appointment_date, booking_time, reason_for_visit, appointment_status)
SELECT CONCAT('LOAD-P-', 1 + s.slot_id * 7919 % 5000), s.doctor_id, s.slot_id, DATE(s.start_time),
       s.start_time - INTERVAL 2 DAY, 'Performance test visit',
       IF(DATE(s.start_time) = @today, 'BOOKED', 'COMPLETED')
FROM time_slots s WHERE s.doctor_id LIKE 'LOAD-D-%' AND s.status = 'BOOKED';

INSERT INTO bills (appointment_id, total_amount, payment_status, payment_method, generated_at, paid_at)
SELECT a.appointment_id, 500, IF(a.appointment_date = @today OR a.appointment_id % 20 = 0, 'PENDING', 'PAID'),
       IF(a.appointment_date = @today OR a.appointment_id % 20 = 0, NULL, 'UPI'), a.booking_time,
       IF(a.appointment_date = @today OR a.appointment_id % 20 = 0, NULL, a.booking_time)
FROM appointments a WHERE a.doctor_id LIKE 'LOAD-D-%';

INSERT INTO prescriptions (appointment_id, diagnosis_notes, medication_list, issued_at)
SELECT appointment_id, 'Test diagnosis', 'Test medicine', TIMESTAMP(appointment_date, '18:00:00')
FROM appointments WHERE doctor_id LIKE 'LOAD-D-%' AND appointment_date < @today AND appointment_id % 2 = 0;

INSERT INTO virtual_queue (doctor_id, appointment_id, queue_date, queue_position, visit_status)
SELECT a.doctor_id, a.appointment_id, a.appointment_date,
       ROW_NUMBER() OVER (PARTITION BY a.doctor_id ORDER BY s.start_time), 'WAITING'
FROM appointments a JOIN time_slots s ON s.slot_id = a.slot_id
WHERE a.doctor_id LIKE 'LOAD-D-%' AND a.appointment_date = @today;

INSERT INTO notifications (recipient_id, type, message, timestamp, delivery_status, is_read, appointment_id, channel)
SELECT patient_id, 'GENERAL_ALERT', 'Your appointment is booked.', booking_time, 'SENT', appointment_id % 3 <> 0,
       appointment_id, 'IN_APP'
FROM appointments WHERE doctor_id LIKE 'LOAD-D-%';

ANALYZE TABLE users, patients, doctors, time_slots, appointments, bills, prescriptions, virtual_queue, notifications;
SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM time_slots) AS slots,
       (SELECT COUNT(*) FROM appointments) AS appointments, (SELECT COUNT(*) FROM bills) AS bills,
       (SELECT COUNT(*) FROM virtual_queue) AS queue_today;
