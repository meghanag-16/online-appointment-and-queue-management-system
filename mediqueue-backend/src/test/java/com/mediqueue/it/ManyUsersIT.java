package com.mediqueue.it;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.mediqueue.entity.TimeSlot;
import com.mediqueue.entity.VirtualQueue;
import com.mediqueue.repository.VirtualQueueRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/** What must stay right when many people use the system at once, or when lists grow long. */
class ManyUsersIT extends IntegrationTestBase {

    @Autowired VirtualQueueRepository queue;

    @Test
    void bookingsMadeAtTheSameMomentEachGetTheirOwnPlaceInTheQueue() throws Exception {
        int people = 6;
        List<Session> patients = new ArrayList<>();
        List<TimeSlot> slots = new ArrayList<>();
        for (int i = 0; i < people; i++) {
            patients.add(newPatient());
            slots.add(slotInMinutes("dr.das", 4 * 24 * 60 + i * 7));
        }

        ExecutorService pool = Executors.newFixedThreadPool(people);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<JsonNode>> bookings = new ArrayList<>();
        for (int i = 0; i < people; i++) {
            int n = i;
            bookings.add(
                    pool.submit(
                            () -> {
                                start.await();
                                return book(patients.get(n), null, slots.get(n), null);
                            }));
        }
        start.countDown();
        for (Future<JsonNode> booking : bookings) booking.get();
        pool.shutdown();

        String doctorId = slots.get(0).getDoctor().getUserId();
        for (var day :
                slots.stream().map(s -> s.getStartTime().toLocalDate()).distinct().toList()) {
            List<Integer> places =
                    queue.findByDoctor_UserIdAndQueueDate(doctorId, day).stream()
                            .map(VirtualQueue::getQueuePosition)
                            .sorted()
                            .toList();
            assertEquals(IntStream.rangeClosed(1, places.size()).boxed().toList(), places);
        }
    }

    @Test
    void longListsAreCutShortButSayHowManyThereAre() throws Exception {
        Session patient = newPatient();
        book(patient, null, slotInMinutes("dr.das", 5 * 24 * 60), null);
        book(patient, null, slotInMinutes("dr.das", 5 * 24 * 60 + 40), null);
        Session desk = login("reception", STAFF_PASSWORD);

        for (String url : List.of("/api/v1/appointments/all", "/api/v1/billing/all")) {
            MvcResult result = getAs(desk, url + "?limit=1");
            assertEquals(1, body(result, 200).size(), url);
            assertTrue(Long.parseLong(result.getResponse().getHeader("X-Total-Count")) >= 2, url);
        }
    }

    @Test
    void frontDeskFiltersAppointmentsByStatusAndName() throws Exception {
        Session desk = login("reception", STAFF_PASSWORD);
        Session patient = newPatient();
        long id =
                book(patient, null, slotInMinutes("dr.das", 5 * 24 * 60 + 80), null)
                        .get("appointmentId")
                        .asLong();

        JsonNode byDoctor =
                body(getAs(desk, "/api/v1/appointments/all?status=BOOKED&q=DAS&limit=500"), 200);
        assertTrue(byDoctor.findValuesAsText("appointmentId").contains(String.valueOf(id)));
        for (JsonNode a : byDoctor) assertEquals("BOOKED", a.get("status").asText());
        assertEquals(0, body(getAs(desk, "/api/v1/appointments/all?q=nobody-at-all"), 200).size());
        body(getAs(desk, "/api/v1/appointments/all?status=NONSENSE"), 400);
    }

    @Test
    void billsAreFoundByAppointmentNumber() throws Exception {
        Session desk = login("reception", STAFF_PASSWORD);
        String id =
                book(newPatient(), null, slotInMinutes("dr.das", 5 * 24 * 60 + 120), null)
                        .get("appointmentId")
                        .asText();
        JsonNode bills = body(getAs(desk, "/api/v1/billing/all?q=" + id), 200);
        assertTrue(bills.findValuesAsText("appointmentId").contains(id));
    }
}
