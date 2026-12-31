package com.internyay.service;

import com.internyay.dto.*;
import com.internyay.entity.*;
import com.internyay.repository.*;
import com.internyay.util.TaskStatuses;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

import static com.internyay.util.Texts.emptyToNull;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepo;
    private final UserRepository userRepo;
    private final CaseRepository caseRepo;

    public Page<TaskDto> list(Long userId, String status, int page, int size) {
        Pageable p = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return taskRepo.findByFilters(userId, emptyToNull(status), p).map(TaskDto::from);
    }

    public TaskDto create(TaskRequest req, Long userId) {
        Task t = Task.builder()
                .title(req.getTitle()).description(req.getDescription())
                .status(TaskStatuses.normalize(req.getStatus())).category(req.getCategory())
                .dueDate(req.getDueDate())
                .caseId(ownedCaseId(req.getCaseId(), userId))
                .user(userRepo.getReferenceById(userId))
                .build();
        return TaskDto.from(taskRepo.save(t));
    }

    public TaskDto update(Long id, TaskRequest req, Long userId) {
        Task t = findOwned(id, userId);
        if (req.getTitle() != null && req.getTitle().isBlank()) throw new IllegalArgumentException("Enter the task title");
        if (req.getTitle()       != null) t.setTitle(req.getTitle());
        if (req.getDescription() != null) t.setDescription(req.getDescription());
        if (req.getCategory()    != null) t.setCategory(req.getCategory());
        if (req.isClearDueDate()) t.setDueDate(null);
        else if (req.getDueDate() != null) t.setDueDate(req.getDueDate());
        if (req.isClearCase()) t.setCaseId(null);
        else if (req.getCaseId() != null) t.setCaseId(ownedCaseId(req.getCaseId(), userId));
        if (req.getStatus()      != null) {
            t.setStatus(TaskStatuses.normalize(req.getStatus()));
            t.setCompletedAt(TaskStatuses.COMPLETED.equals(t.getStatus()) ? LocalDateTime.now() : null);
        }
        return TaskDto.from(taskRepo.save(t));
    }

    public void delete(Long id, Long userId) {
        taskRepo.delete(findOwned(id, userId));
    }

    private Task findOwned(Long id, Long userId) {
        Task t = taskRepo.findById(id).orElseThrow(() -> new RuntimeException("Task not found"));
        if (!t.getUser().getId().equals(userId)) throw new RuntimeException("Forbidden");
        return t;
    }

    private Long ownedCaseId(Long caseId, Long userId) {
        if (caseId == null) return null;
        Case c = caseRepo.findById(caseId).orElseThrow(() -> new RuntimeException("Case not found"));
        if (!c.getUser().getId().equals(userId)) throw new RuntimeException("Forbidden");
        return c.getId();
    }
}
