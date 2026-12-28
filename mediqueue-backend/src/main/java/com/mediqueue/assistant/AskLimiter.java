package com.mediqueue.assistant;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Protects the AI key, since visitors may ask too: a few questions a minute for each person, and a
 * daily total for everyone. Counts are kept in memory, so a restart clears them.
 */
class AskLimiter {

    private final int perMinute;
    private final int perDay;
    private final Clock clock;

    private final Map<String, Integer> thisMinute = new HashMap<>();
    private Instant minuteStart = Instant.EPOCH;
    private Instant dayStart = Instant.EPOCH;
    private int today;

    AskLimiter(int perMinute, int perDay, Clock clock) {
        this.perMinute = perMinute;
        this.perDay = perDay;
        this.clock = clock;
    }

    synchronized boolean allow(String who) {
        Instant now = clock.instant();
        if (!now.isBefore(minuteStart.plus(Duration.ofMinutes(1)))) {
            minuteStart = now;
            thisMinute.clear();
        }
        if (!now.isBefore(dayStart.plus(Duration.ofDays(1)))) {
            dayStart = now;
            today = 0;
        }
        if (today >= perDay || thisMinute.getOrDefault(who, 0) >= perMinute) return false;
        thisMinute.merge(who, 1, Integer::sum);
        today++;
        return true;
    }
}
