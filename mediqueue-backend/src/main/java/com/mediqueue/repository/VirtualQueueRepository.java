package com.mediqueue.repository;

import com.mediqueue.entity.VirtualQueue;
import com.mediqueue.entity.enums.QueueStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VirtualQueueRepository extends JpaRepository<VirtualQueue, Long> {
    List<VirtualQueue> findByDoctor_UserIdAndQueueDate(String doctorId, LocalDate date);

    @Query("select q.doctor.userId from VirtualQueue q where q.queueId = :id")
    Optional<String> findDoctorId(@Param("id") Long queueId);

    /** [doctorId, date] of queues from this date on where two entries share a position. */
    @Query(
            """
        select q.doctor.userId, q.queueDate from VirtualQueue q
        where q.queueDate >= :from and q.queuePosition is not null
        group by q.doctor.userId, q.queueDate
        having count(q.queuePosition) <> count(distinct q.queuePosition)
        """)
    List<Object[]> findQueuesWithSharedPositions(@Param("from") LocalDate from);

    Optional<VirtualQueue> findByAppointment_AppointmentId(Long appointmentId);

    long countByDoctor_UserIdAndQueueDateAndVisitStatus(
            String doctorId, LocalDate date, QueueStatus status);
}
