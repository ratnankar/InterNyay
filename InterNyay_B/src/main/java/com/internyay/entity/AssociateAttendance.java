package com.internyay.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "associate_attendance",
        uniqueConstraints = @UniqueConstraint(name = "uk_attendance_associate_date",
                columnNames = {"associate_id", "attendance_date"}))
@Getter
@Setter
@NoArgsConstructor
public class AssociateAttendance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "advocate_id", nullable = false)
    private Long advocateId;

    @Column(name = "associate_id", nullable = false)
    private Long associateId;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(length = 255)
    private String note;

    @Column(name = "marked_by_id")
    private Long markedById;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
