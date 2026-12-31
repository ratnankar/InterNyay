package com.internyay.util;

public final class CaseStatuses {

    public static final String DECIDED   = "Decided";
    public static final String WITHDRAWN = "Withdrawn";

    public static final String WITHDRAWN_OUTCOME = WITHDRAWN;

    private CaseStatuses() {}

    public static boolean isClosed(String status) {
        if (status == null) return false;

        String s = status.trim();
        return DECIDED.equalsIgnoreCase(s)
                || WITHDRAWN.equalsIgnoreCase(s);
    }

    public static boolean isWithdrawn(String status) {
        return status != null && WITHDRAWN.equalsIgnoreCase(status.trim());
    }
}
