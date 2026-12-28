package com.mediqueue.controller;

import com.mediqueue.assistant.AssistantReply;
import com.mediqueue.assistant.AssistantRequest;
import com.mediqueue.assistant.AssistantService;
import com.mediqueue.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** AI answers for the help chat. Open to visitors; 204 means "use the built-in answer". */
@RestController
public class AssistantController {

    private final AssistantService assistant;

    public AssistantController(AssistantService assistant) {
        this.assistant = assistant;
    }

    @PostMapping("/api/v1/assistant/ask")
    public ResponseEntity<AssistantReply> ask(
            @Valid @RequestBody AssistantRequest request,
            @AuthenticationPrincipal AuthenticatedUser user,
            HttpServletRequest http) {
        String role = user == null ? null : user.role().name();
        String who = user == null ? address(http) : user.userId();
        return assistant
                .answer(request, role, who)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    /**
     * Behind a host's proxy every visitor has the same remote address, so use the one it passes on.
     */
    private static String address(HttpServletRequest http) {
        String forwarded = http.getHeader("X-Forwarded-For");
        return forwarded == null ? http.getRemoteAddr() : forwarded.split(",")[0].strip();
    }
}
