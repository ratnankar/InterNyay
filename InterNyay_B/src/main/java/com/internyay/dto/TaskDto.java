package com.internyay.dto;
import com.internyay.entity.Task;
import com.internyay.util.TaskStatuses;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class TaskDto {
    public Long id, caseId;
    public String title, description, status, category;
    public LocalDate dueDate;
    public LocalDateTime createdAt, completedAt;
    public static TaskDto from(Task t) {
        return TaskDto.builder().id(t.getId()).title(t.getTitle()).description(t.getDescription())
            .status(TaskStatuses.normalize(t.getStatus())).category(t.getCategory())
            .dueDate(t.getDueDate()).caseId(t.getCaseId()).createdAt(t.getCreatedAt()).completedAt(t.getCompletedAt()).build();
    }
}
