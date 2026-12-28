-- Indexes for the queries that run most, found with the load tests in /performance.
-- The two that start with a foreign key column also serve that foreign key.
CREATE INDEX idx_appt_date_status ON appointments (appointment_date, appointment_status);
CREATE INDEX idx_appt_patient_date ON appointments (patient_id, appointment_date);
CREATE INDEX idx_appt_doctor_date ON appointments (doctor_id, appointment_date);
CREATE INDEX idx_bill_status_time ON bills (payment_status, generated_at);
CREATE INDEX idx_bill_time ON bills (generated_at);
CREATE INDEX idx_slot_status_doctor_start ON time_slots (status, doctor_id, start_time);
CREATE INDEX idx_user_role_status ON users (role, account_status);
CREATE INDEX idx_complaint_status ON complaints (resolution_status);
