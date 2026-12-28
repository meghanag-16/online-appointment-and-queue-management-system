package com.mediqueue.assistant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** A question for the help assistant, with the last few AI answers so a follow-up makes sense. */
public record AssistantRequest(
        @NotBlank(message = "Please type a question")
                @Size(max = 300, message = "Question must be at most 300 characters")
                String question,
        @Size(max = 3, message = "At most 3 earlier answers") List<@Valid @NotNull Turn> history) {

    public record Turn(
            @NotBlank @Size(max = 300) String question,
            @NotBlank @Size(max = 1500) String answer) {}

    public AssistantRequest {
        history = history == null ? List.of() : history;
    }
}
