package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class OptionItemRequest {

    public String listKey;

    public String parent;

    @NotBlank(message = "Enter a name")
    @Size(max = 255, message = "Name is too long")
    public String label;

    @Size(max = 255, message = "Name is too long")
    public String value;

    public Boolean enabled;
}
