package com.internyay.dto;

import lombok.Data;

@Data
public class HearingFeeRequest {
    public String date;
    public String amount;
    public String amountReceived;
    public Boolean paid;
}
