package com.mediqueue.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

/** The AI help answers. No real AI service is called. */
class AssistantTest {

    private static final String OPENROUTER = "https://openrouter.ai/api/v1/chat/completions";
    private static final String NVIDIA = "https://integrate.api.nvidia.com/v1/chat/completions";

    private final ObjectMapper json = new ObjectMapper();
    private RestClient.Builder http;
    private MockRestServiceServer server;

    @BeforeEach
    void setUp() {
        http = RestClient.builder();
        server = MockRestServiceServer.bindTo(http).build();
    }

    private AssistantService service(String openRouterKey, String nvidiaKey, int perDay)
            throws Exception {
        var providers = AiClient.providers(openRouterKey, "a:free, b", nvidiaKey, "n");
        return new AssistantService(
                new AiClient(providers, http.build()), new HelpText(json), perDay);
    }

    private String says(String text) throws Exception {
        return json.writeValueAsString(
                Map.of("choices", List.of(Map.of("message", Map.of("content", text)))));
    }

    private static AssistantRequest question(String text) {
        return new AssistantRequest(text, List.of(new AssistantRequest.Turn("before", "earlier")));
    }

    @Test
    void sendsTheKeyTheModelsAndTheConversation() throws Exception {
        server.expect(requestTo(OPENROUTER))
                .andExpect(header("Authorization", "Bearer key"))
                .andExpect(jsonPath("$.models[1]").value("b"))
                .andExpect(jsonPath("$.messages[0].role").value("system"))
                .andExpect(jsonPath("$.messages[2].content").value("earlier"))
                .andExpect(jsonPath("$.messages[3].content").value("now"))
                .andRespond(
                        withSuccess(
                                says("<think>hm</think>\n**Open** My Bills."),
                                MediaType.APPLICATION_JSON));
        var reply = service(" key ", "", 5).answer(question("now"), "PATIENT", "p").orElseThrow();
        assertEquals(new AssistantReply("Open My Bills.", false), reply);
    }

    @Test
    void marksQuestionsAboutOtherThings() throws Exception {
        server.expect(requestTo(NVIDIA))
                .andExpect(jsonPath("$.model").value("n"))
                .andRespond(withSuccess(says("OFF_TOPIC."), MediaType.APPLICATION_JSON));
        var reply = service("", "key", 5).answer(question("cricket"), null, "p").orElseThrow();
        assertEquals(new AssistantReply(null, true), reply);
    }

    @Test
    void triesTheSecondProviderThenLeavesItToTheBuiltInAnswer() throws Exception {
        server.expect(requestTo(OPENROUTER)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        server.expect(requestTo(NVIDIA))
                .andRespond(withSuccess(says("Yes."), MediaType.APPLICATION_JSON));
        server.expect(requestTo(OPENROUTER)).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server.expect(requestTo(NVIDIA)).andRespond(withSuccess("<html>", MediaType.TEXT_HTML));
        var service = service("a", "b", 5);
        assertEquals("Yes.", service.answer(question("q"), null, "p").orElseThrow().answer());
        assertTrue(service.answer(question("q"), null, "p").isEmpty());
        server.verify();
    }

    @Test
    void withoutAKeyNothingIsSent() throws Exception {
        assertTrue(service("", " ", 5).answer(question("q"), null, "p").isEmpty());
        server.verify();
    }

    @Test
    void stopsAtTheDailyLimit() throws Exception {
        var service = service("a", "", 0);
        var refused =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.answer(question("q"), null, "p"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, refused.getStatusCode());
    }

    @Test
    void limitsEachPersonByTheMinuteAndEveryoneByTheDay() {
        var time = new Instant[] {Instant.parse("2026-01-01T10:00:00Z")};
        var clock =
                new Clock() {
                    @Override
                    public Instant instant() {
                        return time[0];
                    }

                    @Override
                    public ZoneOffset getZone() {
                        return ZoneOffset.UTC;
                    }

                    @Override
                    public Clock withZone(java.time.ZoneId zone) {
                        return this;
                    }
                };
        var limiter = new AskLimiter(2, 4, clock);
        assertTrue(limiter.allow("a"));
        assertTrue(limiter.allow("a"));
        assertFalse(limiter.allow("a"));
        assertTrue(limiter.allow("b"));
        time[0] = time[0].plus(Duration.ofMinutes(1));
        assertTrue(limiter.allow("a"));
        assertFalse(limiter.allow("b"));
        time[0] = time[0].plus(Duration.ofDays(1));
        assertTrue(limiter.allow("b"));
    }

    @Test
    void instructionsKeepToMediQueueAndToTheRole() throws Exception {
        String patient = new HelpText(json).instructionsFor("PATIENT");
        assertTrue(patient.contains("answer only questions about MediQueue"));
        assertTrue(patient.contains("How do I pay my bill?"));
        assertFalse(patient.contains("How do I add a staff member?"));
        for (String role : List.of("VISITOR", "DOCTOR", "LAB_TECHNICIAN", "RECEPTIONIST")) {
            assertTrue(new HelpText(json).instructionsFor(role).contains("Q: "), role);
        }
    }
}
