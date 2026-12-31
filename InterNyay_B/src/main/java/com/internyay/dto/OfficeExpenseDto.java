package com.internyay.dto;

import com.internyay.entity.OfficeExpense;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class OfficeExpenseDto {

    public Long id;
    public String description;
    public BigDecimal amount;
    public String upiId;
    public String qrImage;
    public boolean paid;
    public LocalDateTime paidAt;
    public LocalDateTime createdAt;

    public Long submittedById;
    public String submittedByName;
    public boolean submittedByAdvocate;

    public static OfficeExpenseDto from(OfficeExpense e, String qrImage) {
        return OfficeExpenseDto.builder()
                .id(e.getId())
                .description(e.getDescription())
                .amount(e.getAmount())
                .upiId(e.getUpiId())
                .qrImage(qrImage)
                .paid(e.isPaid())
                .paidAt(e.getPaidAt())
                .createdAt(e.getCreatedAt())
                .submittedById(e.getSubmittedBy().getId())
                .submittedByName(e.getSubmittedBy().getName())
                .submittedByAdvocate(e.getSubmittedBy().isAdvocate())
                .build();
    }
}
