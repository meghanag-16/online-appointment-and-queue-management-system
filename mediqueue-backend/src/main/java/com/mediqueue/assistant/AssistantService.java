package com.mediqueue.assistant;

import com.mediqueue.assistant.AiClient.Message;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** AI answers for questions the built-in help in the browser cannot answer. */
@Service
public class AssistantService {

    private static final int PER_MINUTE = 10;

    /** Answers take seconds, so only a few at once: the rest of the site keeps its threads. */
    private static final int AT_ONCE = 10;

    private final AiClient ai;
    private final HelpText help;
    private final AskLimiter limiter;
    private final Semaphore places = new Semaphore(AT_ONCE);

    AssistantService(
            AiClient ai, HelpText help, @Value("${app.ai.daily-limit}") int questionsPerDay) {
        this.ai = ai;
        this.help = help;
        this.limiter = new AskLimiter(PER_MINUTE, questionsPerDay, Clock.systemUTC());
    }

    /**
     * @param role the person's role, or null for a visitor
     * @param who identifies the person for the limits
     * @return empty when AI is switched off, busy or failing: the built-in answer is used then
     */
    public Optional<AssistantReply> answer(AssistantRequest request, String role, String who) {
        if (!ai.isEnabled()) return Optional.empty();
        if (!limiter.allow(who)) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS, "Too many questions. Please try again later.");
        }
        if (!places.tryAcquire()) return Optional.empty();
        try {
            return ai.ask(messages(request, role == null ? HelpText.VISITOR : role))
                    .map(
                            text ->
                                    text.contains(HelpText.OFF_TOPIC)
                                            ? new AssistantReply(null, true)
                                            : new AssistantReply(text, false));
        } finally {
            places.release();
        }
    }

    private List<Message> messages(AssistantRequest request, String role) {
        List<Message> messages = new ArrayList<>();
        messages.add(new Message("system", help.instructionsFor(role)));
        for (var turn : request.history()) {
            messages.add(new Message("user", turn.question()));
            messages.add(new Message("assistant", turn.answer()));
        }
        messages.add(new Message("user", request.question()));
        return messages;
    }
}
