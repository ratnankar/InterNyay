package com.internyay.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "internyay.rate-limit")
public class RateLimitProperties {

    private boolean enabled = true;

    private Rule login = new Rule(10, 15);

    private Rule google = new Rule(20, 15);

    private Rule otpSend = new Rule(5, 15);

    private Rule otpVerify = new Rule(10, 15);

    @Getter
    @Setter
    public static class Rule {
        private int capacity;
        private int windowMinutes;

        public Rule() {
        }

        public Rule(int capacity, int windowMinutes) {
            this.capacity = capacity;
            this.windowMinutes = windowMinutes;
        }
    }
}
