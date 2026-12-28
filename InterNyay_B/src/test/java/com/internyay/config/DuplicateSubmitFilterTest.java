package com.internyay.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class DuplicateSubmitFilterTest {

    private final DuplicateSubmitFilter filter = new DuplicateSubmitFilter(new ObjectMapper());

    @Test
    void leavesTheCauseListSearchAloneButStillGuardsSaves() {
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("POST", "/api/cause-list/search"))).isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("POST", "/api/cases"))).isFalse();
    }
}
