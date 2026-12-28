package com.internyay.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DisposalOutcomesTest {

    @Test
    void tellsAGenericNatureFromOneWithAResult() {
        assertThat(DisposalOutcomes.isGeneric("Uncontested--DISPOSED")).isTrue();
        assertThat(DisposalOutcomes.isGeneric("Contested--DISPOSED OF")).isTrue();
        assertThat(DisposalOutcomes.isGeneric("DISPOSED OTHERWISE")).isTrue();
        assertThat(DisposalOutcomes.isGeneric("Contested--ACQUITTED")).isFalse();
    }

    @Test
    void readsTheResultOfTheOrder() {
        assertThat(outcome("Accused Akash is hereby acquitted. Bail bond stands discharged.")).isEqualTo("Acquitted");
        assertThat(outcome("The offence is compounded and the accused stands acquitted.")).isEqualTo("Compounded");
        assertThat(outcome("Accused is convicted for the offence u/s 138.")).isEqualTo("Convicted");
        assertThat(outcome("The accused is discharged.")).isEqualTo("Discharged");
        assertThat(outcome("The suit of the plaintiff is decreed.")).isEqualTo("Decreed");
        assertThat(outcome("The complaint is dismissed in default.")).isEqualTo("Dismissed");
    }

    @Test
    void staysSilentWhenUnsure() {
        assertThat(outcome("He prays that the accused be acquitted.")).isEmpty();
        assertThat(outcome("The accused is not acquitted.")).isEmpty();
        assertThat(outcome("Co-accused is acquitted vide order dated 1.1.2024.")).isEmpty();
        assertThat(outcome("Accused is convicted u/s 279 IPC. He is acquitted u/s 338 IPC.")).isEmpty();
        assertThat(outcome("Bail bond of accused stands discharged.")).isEmpty();
        assertThat(outcome("File be consigned to record room.")).isEmpty();
    }

    private static String outcome(String text) {
        return DisposalOutcomes.fromOrderText(text).orElse("");
    }
}
