package com.internyay.util;

import com.internyay.dto.CaseRequest;
import com.internyay.dto.HearingFeeRequest;
import com.internyay.dto.StageFeeRequest;
import com.internyay.entity.Case;
import com.internyay.entity.HearingFee;
import com.internyay.entity.StageFee;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.function.Consumer;

public final class FeeMapper {

    public static final String TOTAL = "TOTAL";
    public static final String DATEWISE = "DATEWISE";

    public static final String STAGEWISE = "STAGEWISE";

    private static final List<String> FEE_TYPES = List.of(TOTAL, DATEWISE, STAGEWISE);

    private FeeMapper() {}

    public static void applyFeeFields(Case c, CaseRequest req) {
        applyFeeFieldsFromRequest(c, req);
        dropUnusedFeeFields(c);
    }

    static void dropUnusedFeeFields(Case c) {
        String type = c.getFeeType();
        if (type == null) return;
        boolean total = "TOTAL".equalsIgnoreCase(type);
        if (!total && !c.isTotalFeePaid()) {
            c.setTotalFeeAmount(null);
            c.setTotalFeeAmountDate(null);
        }
        boolean dateWise = "DATEWISE".equalsIgnoreCase(type);
        if (!dateWise && (c.getHearingFees() == null || c.getHearingFees().isEmpty())) {
            c.setDateWiseAmount(null);
        }
    }

    private static void applyFeeFieldsFromRequest(Case c, CaseRequest req) {

        if (req.getFeeType() != null && !req.getFeeType().isBlank()) {
            c.setFeeType(canonicalFeeType(req.getFeeType()));
        }

        if (req.getTotalFeeAmount() != null) {
            BigDecimal amount = parseAmount(req.getTotalFeeAmount());
            stampDateIfChanged(amount, c.getTotalFeeAmount(), c::setTotalFeeAmountDate);
            c.setTotalFeeAmount(amount);
        }

        if (req.getTotalFeePaid() != null) {
            c.setTotalFeePaid(req.getTotalFeePaid());
        }

        if (req.getInitialAmount() != null) {
            BigDecimal amount = parseAmount(req.getInitialAmount());
            stampDateIfChanged(amount, c.getInitialAmount(), c::setInitialAmountDate);
            c.setInitialAmount(amount);
        }

        if (req.getInitialPaid() != null) {
            c.setInitialPaid(req.getInitialPaid());
        }

        if (req.getDateWiseAmount() != null) {
            c.setDateWiseAmount(parseAmount(req.getDateWiseAmount()));
        }

        if (req.getHearingFees() != null) {

            if (c.getHearingFees() == null) {
                c.setHearingFees(new java.util.ArrayList<>());
            }

            Map<String, LocalDateTime> oldPaidAt = new HashMap<>();
            for (HearingFee old : c.getHearingFees()) {
                if (old.isPaid() && old.getPaidAt() != null) oldPaidAt.put(String.valueOf(old.getDate()), old.getPaidAt());
            }

            c.getHearingFees().clear();

            for (HearingFeeRequest h : req.getHearingFees()) {
                BigDecimal amount = parseAmount(h.getAmount());
                BigDecimal received = parseAmount(h.getAmountReceived());

                boolean paid = amount != null
                        ? received != null && received.compareTo(amount) >= 0
                        : (h.getPaid() != null && h.getPaid());

                c.getHearingFees().add(
                        HearingFee.builder()
                                .date(parseDate(h.getDate()))
                                .amount(amount)
                                .amountReceived(received)
                                .paid(paid)
                                .paidAt(resolvePaidAt(paid, oldPaidAt.get(String.valueOf(parseDate(h.getDate())))))
                                .legalCase(c)
                                .build()
                );
            }
        }

        if (req.getStageFees() != null) {
            applyStageFees(c, req.getStageFees());
        }
    }

    private static void applyStageFees(Case c, List<StageFeeRequest> requested) {

        if (c.getStageFees() == null) {
            c.setStageFees(new java.util.ArrayList<>());
        }

        Map<String, LocalDateTime> oldPaidAt = new HashMap<>();
        for (StageFee old : c.getStageFees()) {
            if (old.isPaid() && old.getPaidAt() != null) oldPaidAt.put(feeKey(old.getName(), null), old.getPaidAt());
        }

        c.getStageFees().clear();

        for (StageFeeRequest s : requested) {
            String name = s.getName() == null ? null : s.getName().trim();
            BigDecimal amount = parseAmount(s.getAmount());

            if ((name == null || name.isEmpty()) && amount == null) continue;

            c.getStageFees().add(
                    StageFee.builder()
                            .name(name == null || name.isEmpty() ? null : name)
                            .amount(amount)
                            .paid(s.getPaid() != null && s.getPaid())
                            .paidAt(resolvePaidAt(s.getPaid() != null && s.getPaid(),
                                    oldPaidAt.get(feeKey(name == null || name.isEmpty() ? null : name, null))))
                            .legalCase(c)
                            .build()
            );
        }
    }

    private static String canonicalFeeType(String raw) {
        String wanted = raw.trim();
        return FEE_TYPES.stream()
                .filter(t -> t.equalsIgnoreCase(wanted))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Fee type must be one of " + String.join(", ", FEE_TYPES)));
    }

    private static void stampDateIfChanged(BigDecimal newAmount, BigDecimal oldAmount, Consumer<LocalDate> setDate) {
        boolean changed = newAmount == null
                ? oldAmount != null
                : oldAmount == null || newAmount.compareTo(oldAmount) != 0;

        if (!changed) return;

        setDate.accept(newAmount != null ? LocalDate.now() : null);
    }

    private static LocalDateTime resolvePaidAt(boolean paid, LocalDateTime previous) {
        if (!paid) return null;
        return previous != null ? previous : LocalDateTime.now();
    }

    private static String feeKey(String name, LocalDate date) {
        return (name == null ? "" : name.trim().toLowerCase()) + "|" + date;
    }

    public static BigDecimal parseAmount(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return new BigDecimal(raw.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static LocalDate parseDate(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return LocalDate.parse(raw.trim());
        } catch (DateTimeParseException e) {
            return null;
        }
    }
}
