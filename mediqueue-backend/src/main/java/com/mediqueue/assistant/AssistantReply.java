package com.mediqueue.assistant;

/** Either an answer, or offTopic when the question was not about MediQueue. */
public record AssistantReply(String answer, boolean offTopic) {}
