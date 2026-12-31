package com.internyay.dto;
import jakarta.validation.constraints.*;
import lombok.Data;
import java.time.LocalDate;
@Data
public class TaskRequest {
    @NotBlank public String title;
    public String description, status, category;
    public LocalDate dueDate;
    public Long caseId;
    public boolean clearCase;
    public boolean clearDueDate;
}
