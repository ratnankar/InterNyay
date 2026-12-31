package com.internyay.util;

import java.util.List;

public final class CaseCatalog {

    public static final List<String> NATURES = List.of("Civil", "Criminal");

    public static final String POLICE_CHALLAN = "Police Challan";

    public static final String NI_ACT_138_COMPLAINT = "Complaint under Sec 138 of NI Act";

    public static final String FAMILY_DISPUTES = "Family Disputes";

    public static final String SIDE_COMPLAINANT = "COMPLAINANT";

    public static final String SIDE_ACCUSED = "ACCUSED";

    public static final List<String> CLIENT_SIDES = List.of(SIDE_COMPLAINANT, SIDE_ACCUSED);

    private CaseCatalog() {}

    public static String canonicalNature(String value) {
        if (value == null || value.isBlank()) return null;

        String wanted = value.trim();
        return NATURES.stream()
                .filter(n -> n.equalsIgnoreCase(wanted))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Case nature must be one of " + String.join(", ", NATURES)));
    }

    public static boolean isPoliceChallan(String reliefSought) {
        return reliefSought != null && POLICE_CHALLAN.equalsIgnoreCase(reliefSought.trim());
    }

    public static boolean isFamilyDispute(String reliefSought) {
        return reliefSought != null && FAMILY_DISPUTES.equalsIgnoreCase(reliefSought.trim());
    }

    public static boolean isNiAct138Complaint(String caseType) {
        return caseType != null && NI_ACT_138_COMPLAINT.equalsIgnoreCase(caseType.trim());
    }

    public static String canonicalSide(String value) {
        if (value == null || value.isBlank()) return null;

        String wanted = value.trim();
        return CLIENT_SIDES.stream()
                .filter(s -> s.equalsIgnoreCase(wanted))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Client side must be one of " + String.join(", ", CLIENT_SIDES)));
    }
}
