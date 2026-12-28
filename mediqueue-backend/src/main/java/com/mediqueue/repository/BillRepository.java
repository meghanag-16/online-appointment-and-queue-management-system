package com.mediqueue.repository;

import com.mediqueue.entity.Bill;
import com.mediqueue.entity.enums.PaymentStatus;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BillRepository extends JpaRepository<Bill, Long> {
    Optional<Bill> findByAppointment_AppointmentId(Long appointmentId);

    List<Bill> findByAppointment_Patient_UserIdOrderByGeneratedAtDesc(String patientId);

    List<Bill> findByAppointment_Patient_UserIdAndPaymentStatusNotOrderByGeneratedAtDesc(
            String patientId, PaymentStatus excluded);

    /**
     * Front desk list, newest first; both filters are optional (null = any). {@code text} is a
     * lower-case LIKE term for the patient's name or ID; {@code number} an appointment or bill ID.
     */
    @Query(
            """
        select b from Bill b
        where (:status is null or b.paymentStatus = :status)
          and (:text is null
               or b.billId = :number
               or b.appointment.appointmentId = :number
               or b.appointment.appointmentId in (
                    select a.appointmentId from Appointment a join a.patient p
                    where lower(p.name) like :text or lower(p.userId) like :text))
        order by b.generatedAt desc, b.billId desc
        """)
    Page<Bill> searchForDesk(
            @Param("status") PaymentStatus status,
            @Param("text") String text,
            @Param("number") Long number,
            Pageable page);

    long countByAppointment_Patient_UserIdAndPaymentStatusIn(
            String patientId, Collection<PaymentStatus> statuses);

    long countByPaymentStatusIn(Collection<PaymentStatus> statuses);

    @Query("select coalesce(sum(b.totalAmount), 0) from Bill b where b.paymentStatus in :statuses")
    BigDecimal sumAmountByPaymentStatusIn(@Param("statuses") Collection<PaymentStatus> statuses);
}
