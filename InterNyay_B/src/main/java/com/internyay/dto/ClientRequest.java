package com.internyay.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ClientRequest {

    public interface Create {}

    @NotBlank(groups = Create.class)
    public String name;

    @Email
    public String email;

    @Pattern(
        regexp = "^$|^(\\+91[\\s-]?|0)?[6-9]\\d{9}$",
        message = "Enter a valid 10-digit Indian mobile number (optionally with +91)"
    )
    public String whatsappPhone;

    @Pattern(
        regexp = "^$|^(\\+91[\\s-]?|0)?[6-9]\\d{9}$",
        message = "Enter a valid 10-digit Indian mobile number (optionally with +91)"
    )
    public String additionalPhone;

    public String address;

    @Pattern(regexp = "^$|^(S/o|D/o|W/o|H/o|C/o)$", message = "Relation must be S/o, D/o, W/o, H/o or C/o")
    public String relationType;
    @Size(max = 255)
    public String relationName;

    public java.util.List<@Size(max = 255) String> otherNames;

    public String profilePicture;
    public String type;
    public String customLabel;
}
