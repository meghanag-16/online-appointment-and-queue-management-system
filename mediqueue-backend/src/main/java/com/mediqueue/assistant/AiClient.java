package com.mediqueue.assistant;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * Sends a chat to OpenRouter or NVIDIA, whichever has a key. With both keys, NVIDIA is tried when
 * OpenRouter cannot answer. The keys and people's questions are never logged.
 */
@Component
class AiClient {

    private static final Logger log = LoggerFactory.getLogger(AiClient.class);

    /** {@code choice} names the model, or several to try in order. */
    record Provider(String name, String url, String key, Map<String, Object> choice) {}

    record Message(String role, String content) {}

    private final List<Provider> providers;
    private final RestClient http;

    @Autowired
    AiClient(
            @Value("${app.ai.openrouter-key}") String openRouterKey,
            @Value("${app.ai.openrouter-model}") String openRouterModel,
            @Value("${app.ai.nvidia-key}") String nvidiaKey,
            @Value("${app.ai.nvidia-model}") String nvidiaModel) {
        this(
                providers(openRouterKey, openRouterModel, nvidiaKey, nvidiaModel),
                RestClient.builder().requestFactory(requests()).build());
    }

    AiClient(List<Provider> providers, RestClient http) {
        this.providers = providers;
        this.http = http;
    }

    static List<Provider> providers(
            String openRouterKey, String openRouterModel, String nvidiaKey, String nvidiaModel) {
        List<Provider> found = new ArrayList<>();
        if (!openRouterKey.isBlank()) {
            found.add(
                    new Provider(
                            "OpenRouter",
                            "https://openrouter.ai/api/v1/chat/completions",
                            openRouterKey.strip(),
                            Map.of("models", List.of(openRouterModel.strip().split("\\s*,\\s*")))));
        }
        if (!nvidiaKey.isBlank()) {
            found.add(
                    new Provider(
                            "NVIDIA",
                            "https://integrate.api.nvidia.com/v1/chat/completions",
                            nvidiaKey.strip(),
                            Map.of("model", nvidiaModel.strip())));
        }
        return List.copyOf(found);
    }

    private static JdkClientHttpRequestFactory requests() {
        var factory =
                new JdkClientHttpRequestFactory(
                        HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(15));
        return factory;
    }

    boolean isEnabled() {
        return !providers.isEmpty();
    }

    /** The reply as plain text, or empty when no provider could answer. */
    Optional<String> ask(List<Message> messages) {
        for (Provider provider : providers) {
            try {
                String reply = clean(send(provider, messages));
                if (!reply.isEmpty()) return Optional.of(reply);
                log.warn("{} sent an empty answer", provider.name());
            } catch (RestClientResponseException e) {
                log.warn("{} answered {}", provider.name(), e.getStatusCode().value());
            } catch (RestClientException e) {
                log.warn("{} could not be reached or understood", provider.name());
            }
        }
        return Optional.empty();
    }

    private String send(Provider provider, List<Message> messages) {
        Map<String, Object> body = new HashMap<>(provider.choice());
        body.put("messages", messages);
        body.put("max_tokens", 1500);
        body.put("temperature", 0.2);
        JsonNode answer =
                http.post()
                        .uri(provider.url())
                        .headers(h -> h.setBearerAuth(provider.key()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(JsonNode.class);
        return answer == null ? "" : answer.at("/choices/0/message/content").asText("");
    }

    /** Drops thinking some models write out, and Markdown marks the chat does not show. */
    static String clean(String text) {
        return text.replaceAll("(?s)<think>.*?(</think>|$)", "")
                .replaceAll("(?s)^.*</think>", "")
                .replaceAll("\\*\\*|__|(?m)^#+\\s*", "")
                .replaceFirst("^null$", "")
                .strip();
    }
}
