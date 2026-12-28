package com.mediqueue.repository;

import com.mediqueue.entity.Appointment;
import com.mediqueue.entity.enums.AppointmentStatus;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    /**
     * Makes changes to one doctor's bookings and queue wait for each other until commit. Take it
     * before any slot lock and before reading the queue, always in that order, so that two bookings
     * can neither block each other for good nor give two patients the same place.
     */
    @Query(value = "select user_id from doctors where user_id = :id for update", nativeQuery = true)
    Optional<String> lockDoctorSchedule(@Param("id") String doctorId);

    @Query("select a.doctor.userId from Appointment a where a.appointmentId = :id")
    Optional<String> findDoctorId(@Param("id") Long appointmentId);

    /** Live appointments from this date on that have no queue entry. */
    @Query(
            """
        select a from Appointment a
        where a.appointmentDate >= :from and a.appointmentStatus in :statuses
          and not exists (select q.queueId from VirtualQueue q where q.appointment = a)
        """)
    List<Appointment> findMissingFromQueue(
            @Param("from") LocalDate from,
            @Param("statuses") Collection<AppointmentStatus> statuses);

    /**
     * Front desk list, latest day first; every filter is optional (null = any). {@code name} is a
     * lower-case LIKE term for the patient's or doctor's name.
     */
    @Query(
            """
        select a from Appointment a
        where (:date is null or a.appointmentDate = :date)
          and (:status is null or a.appointmentStatus = :status)
          and (:name is null
               or a.patient.userId in (select p.userId from User p where lower(p.name) like :name)
               or a.doctor.userId in (select d.userId from User d where lower(d.name) like :name))
        order by a.appointmentDate desc, a.appointmentId desc
        """)
    Page<Appointment> searchForDesk(
            @Param("date") LocalDate date,
            @Param("status") AppointmentStatus status,
            @Param("name") String name,
            Pageable page);

    List<Appointment> findByPatient_UserId(String patientId);

    List<Appointment> findByDoctor_UserId(String doctorId);

    List<Appointment> findByDoctor_UserIdAndPatient_UserId(String doctorId, String patientId);

    List<Appointment> findByAppointmentDate(LocalDate date);

    List<Appointment> findByAppointmentStatus(AppointmentStatus status);

    List<Appointment> findByAppointmentDateGreaterThanEqualAndAppointmentStatusIn(
            LocalDate from, Collection<AppointmentStatus> statuses);

    /** A doctor's appointments in the given statuses whose slot starts after the given time. */
    List<Appointment> findByDoctor_UserIdAndAppointmentStatusInAndSlot_StartTimeAfter(
            String doctorId, Collection<AppointmentStatus> statuses, java.time.LocalDateTime after);

    boolean existsByDoctor_UserIdAndPatient_UserId(String doctorId, String patientId);

    /** Does the patient already have a live appointment overlapping this time (with any doctor)? */
    boolean
            existsByPatient_UserIdAndAppointmentStatusInAndSlot_StartTimeLessThanAndSlot_EndTimeGreaterThan(
                    String patientId,
                    Collection<AppointmentStatus> statuses,
                    java.time.LocalDateTime end,
                    java.time.LocalDateTime start);

    // ── counts (database-side, no findAll().stream()) ──────────────────────
    long countByAppointmentStatus(AppointmentStatus status);

    long countByAppointmentDate(LocalDate date);

    long countByAppointmentDateGreaterThanEqualAndAppointmentStatusIn(
            LocalDate from, Collection<AppointmentStatus> statuses);

    /** Lab search: one appointment by ID, or a patient's appointments by patient ID or name. */
    @Query(
            """
        select a from Appointment a
        where a.appointmentId = :appointmentId
           or a.patient.userId = :text
           or lower(a.patient.name) like lower(concat('%', :text, '%'))
        order by a.appointmentDate desc, a.appointmentId desc
        """)
    List<Appointment> searchForLab(
            @Param("appointmentId") Long appointmentId,
            @Param("text") String text,
            org.springframework.data.domain.Pageable page);

    /**
     * Live appointments starting within (from, until] that have not had a reminder yet. Used by the
     * reminder job; the NOT EXISTS keeps it to one reminder per appointment.
     */
    @Query(
            """
        select a from Appointment a
        where a.appointmentStatus in :statuses
          and a.slot.startTime > :from
          and a.slot.startTime <= :until
          and not exists (select n.notificationId from Notification n
                          where n.appointmentId = a.appointmentId
                            and n.type = com.mediqueue.entity.enums.NotificationType.APPOINTMENT_REMINDER)
        """)
    List<Appointment> findDueForReminder(
            @Param("statuses") Collection<AppointmentStatus> statuses,
            @Param("from") java.time.LocalDateTime from,
            @Param("until") java.time.LocalDateTime until);

    long countByAppointmentDateAndAppointmentStatus(LocalDate date, AppointmentStatus status);

    long countByDoctor_UserIdAndAppointmentDateAndAppointmentStatusNot(
            String doctorId, LocalDate date, AppointmentStatus status);

    long countByDoctor_UserIdAndAppointmentDateAndAppointmentStatus(
            String doctorId, LocalDate date, AppointmentStatus status);

    long countByPatient_UserIdAndAppointmentDateGreaterThanEqualAndAppointmentStatusIn(
            String patientId, LocalDate from, Collection<AppointmentStatus> statuses);

    /**
     * Visits of this doctor still waiting for a prescription: today's live or finished
     * appointments, plus earlier visits that actually took place (in progress or completed). Old
     * bookings that were never attended are left out. One query instead of one prescription lookup
     * per appointment.
     */
    @Query(
            """
        select count(a) from Appointment a
        where a.doctor.userId = :doctorId
          and ((a.appointmentDate = :today and a.appointmentStatus in :todayStatuses)
               or (a.appointmentDate < :today and a.appointmentStatus in :pastStatuses))
          and not exists (select p.prescriptionId from Prescription p where p.appointment = a)
        """)
    long countWithoutPrescription(
            @Param("doctorId") String doctorId,
            @Param("today") LocalDate today,
            @Param("todayStatuses") Collection<AppointmentStatus> todayStatuses,
            @Param("pastStatuses") Collection<AppointmentStatus> pastStatuses);
}
