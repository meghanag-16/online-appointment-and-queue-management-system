package com.mediqueue.service;

import com.mediqueue.dto.AppointmentResponse;
import com.mediqueue.dto.AppointmentStatsResponse;
import com.mediqueue.dto.BookAppointmentRequest;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Page;

public interface AppointmentService {
    AppointmentResponse bookAppointment(BookAppointmentRequest request);

    AppointmentResponse getAppointment(Long appointmentId);

    List<AppointmentResponse> getAppointmentsForPatient(String patientId);

    List<AppointmentResponse> getAppointmentsForDoctor(String doctorId);

    /**
     * Cancels and frees the slot. Patients must do it before the cutoff; staff any time before the
     * visit.
     */
    AppointmentResponse cancelAppointment(Long appointmentId);

    /**
     * Moves the appointment to another open slot of the same doctor (same cutoff rule as cancel).
     */
    AppointmentResponse rescheduleAppointment(Long appointmentId, Long newSlotId);

    /**
     * Front desk list: one day in full, or the latest appointments. Optional status and patient or
     * doctor name; {@code limit} null = default. The page carries the total number of matches.
     */
    Page<AppointmentResponse> getAll(LocalDate date, String status, String name, Integer limit);

    /** Status change following the allowed transitions; CANCELLED also frees the slot. */
    AppointmentResponse updateStatus(Long appointmentId, String status);

    AppointmentStatsResponse getStats();

    /**
     * Receptionist/administrator marks an appointment HIGH_PRIORITY (or back to NORMAL); the queue
     * reorders.
     */
    AppointmentResponse updatePriority(Long appointmentId, String priority);

    /**
     * A doctor was suspended or deactivated: cancels their upcoming booked/confirmed appointments
     * (freeing the slots, voiding the bills and notifying each patient). Returns how many were
     * cancelled.
     */
    int cancelUpcomingForDoctor(String doctorId);
}
