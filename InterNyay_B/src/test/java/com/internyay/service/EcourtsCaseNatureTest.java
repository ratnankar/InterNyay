package com.internyay.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class EcourtsCaseNatureTest {

    @Test
    void bnssComplaintCaseIsCriminal() {
        assertEquals("Criminal", EcourtsCaseService.natureOf(
                "CT Cases - COMPLAINT CASES Bharatiya Nagarik Suraksha Sanhita - Section 175(3)", false));
    }
}
