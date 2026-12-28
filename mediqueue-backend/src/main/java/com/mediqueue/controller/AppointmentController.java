package com.mediqueue.controller;

import com.mediqueue.dto.AppointmentResponse;
import com.mediqueue.dto.AppointmentStatsResponse;
import com.mediqueue.dto.BookAppointmentRequest;
import com.mediqueue.dto.PriorityUpdateRequest;
import com.mediqueue.dto.RescheduleRequest;
import com.mediqueue.dto.StatusUpdateRequest;
import com.mediqueue.service.AppointmentService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Role checks are here (@PreAuthorize); ownership checks ("is this MY appointment?"), the
 * cancel/reschedule cutoff and the status transition rules are in AppointmentService.
 */
@RestController
@RequestMapping("/api/v1/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    /** 409 with {alternateSlots: [...]} if the slot is taken. */
    @PostMapping
    @PreAuthorize("hasAnyRole('PATIENT','RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<AppointmentResponse> book(
            @Valid @RequestBody BookAppointmentRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appointmentService.bookAppointment(req));
    }

    /**
     * Receptionist/Admin: ?date=YYYY-MM-DD for one whole day, otherwise the latest 200. Optional
     * ?status=, ?q= (patient or doctor name) and ?limit=; X-Total-Count says how many match.
     */
    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<List<AppointmentResponse>> getAllAppointments(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate date,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer limit) {
        Page<AppointmentResponse> page = appointmentService.getAll(date, status, q, limit);
        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(page.getTotalElements()))
                .body(page.getContent());
    }

    /** Receptionist/Admin: dashboard stats. */
    @GetMapping("/stats")
    @PreAuthorize("hasAnyRole('RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<AppointmentStatsResponse> getStats() {
        return ResponseEntity.ok(appointmentService.getStats());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('PATIENT','DOCTOR','LAB_TECHNICIAN','RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<AppointmentResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(appointmentService.getAppointment(id));
    }

    @GetMapping("/patient/{patientId}")
    @PreAuthorize("hasAnyRole('PATIENT','DOCTOR','RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<List<AppointmentResponse>> byPatient(@PathVariable String patientId) {
        return ResponseEntity.ok(appointmentService.getAppointmentsForPatient(patientId));
    }

    @GetMapping("/doctor/{doctorId}")
    @PreAuthorize("hasAnyRole('DOCTOR','RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<List<AppointmentResponse>> byDoctor(@PathVariable String doctorId) {
        return ResponseEntity.ok(appointmentService.getAppointmentsForDoctor(doctorId));
    }

    /**
     * Receptionist/Admin (any allowed transition), or the doctor on the appointment (In Progress /
     * Completed / No Show).
     */
    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('RECEPTIONIST','ADMINISTRATOR','DOCTOR')")
    public ResponseEntity<AppointmentResponse> updateStatus(
            @PathVariable Long id, @Valid @RequestBody StatusUpdateRequest body) {
        return ResponseEntity.ok(appointmentService.updateStatus(id, body.status()));
    }

    /**
     * Receptionist/Admin: {"priority": "HIGH_PRIORITY" | "NORMAL"}; the doctor's queue reorders at
     * once.
     */
    @PatchMapping("/{id}/priority")
    @PreAuthorize("hasAnyRole('RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<AppointmentResponse> updatePriority(
            @PathVariable Long id, @Valid @RequestBody PriorityUpdateRequest body) {
        return ResponseEntity.ok(appointmentService.updatePriority(id, body.priority()));
    }

    @PatchMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('PATIENT','RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<AppointmentResponse> cancel(@PathVariable Long id) {
        return ResponseEntity.ok(appointmentService.cancelAppointment(id));
    }

    /**
     * {"slotId": 123} — another open slot of the same doctor. 409 with alternates if it is taken.
     */
    @PatchMapping("/{id}/reschedule")
    @PreAuthorize("hasAnyRole('PATIENT','RECEPTIONIST','ADMINISTRATOR')")
    public ResponseEntity<AppointmentResponse> reschedule(
            @PathVariable Long id, @Valid @RequestBody RescheduleRequest body) {
        return ResponseEntity.ok(appointmentService.rescheduleAppointment(id, body.slotId()));
    }
}
