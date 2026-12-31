package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

public final class TxnPinRequests {

    private TxnPinRequests() {}

    private static final String PIN_REGEX = "^\\d{4}$";
    private static final String PIN_MESSAGE = "PIN must be exactly 4 digits";

    @Data
    public static class Verify {
        @NotBlank(message = "Enter your PIN")
        @Pattern(regexp = PIN_REGEX, message = PIN_MESSAGE)
        private String pin;
    }

    @Data
    public static class Change {
        @NotBlank(message = "Enter your current PIN")
        @Pattern(regexp = PIN_REGEX, message = "Current PIN must be exactly 4 digits")
        private String currentPin;

        @NotBlank(message = "Enter a new PIN")
        @Pattern(regexp = PIN_REGEX, message = PIN_MESSAGE)
        private String newPin;
    }

    @Data
    public static class Reset {
        private String password;

        private String googleIdToken;

        @NotBlank(message = "Enter a new PIN")
        @Pattern(regexp = PIN_REGEX, message = PIN_MESSAGE)
        private String newPin;
    }
}
