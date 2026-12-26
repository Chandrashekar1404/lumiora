package com.lumiora.lead.entity;

import org.hibernate.annotations.DynamicUpdate;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.lumiora.course.entity.Course;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.base.BaseEntity;
import com.lumiora.organization.entity.Organization;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@DynamicUpdate // assigning a lead must not undo a conversion saved at the same moment
@Table(name = "leads")
@Getter
@Setter
@NoArgsConstructor
public class Lead extends BaseEntity {

    @Column(nullable = false, length = 100)
    private String firstName;

    @Column(length = 100)
    private String lastName;

    @Column(length = 100)
    private String email;

    @Column(nullable = false, length = 15)
    private String phone;

    @Column(length = 500)
    private String notes;

    @Column
    private LocalDate followUpDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Setter(AccessLevel.NONE)
    private LeadStatus status = LeadStatus.NEW;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private LeadSource source;

    @Column(nullable = false)
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id")
    private Course interestedCourse;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "counselor_id")
    @Setter(AccessLevel.NONE)
    private User counselor;

    /** When the lead was given to its present counselor. */
    @Column(name = "assigned_at")
    @Setter(AccessLevel.NONE)
    private LocalDateTime assignedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "converted_student_id")
    private User convertedStudent;

    @Column(name = "converted_at")
    private LocalDateTime convertedAt;

    @Column(name = "lost_reason", length = 500)
    private String lostReason;

    @Column(name = "lost_at")
    @Setter(AccessLevel.NONE)
    private LocalDateTime lostAt;

    /** Gives the lead to a counselor, or to nobody. Keeps the date when nothing changes. */
    public void assignTo(User newCounselor) {
        if (!isAssignedTo(newCounselor)) {
            counselor = newCounselor;
            assignedAt = newCounselor == null ? null : LocalDateTime.now();
        }
    }

    public boolean isAssignedTo(User user) {
        return counselor == null || user == null
                ? counselor == user
                : counselor.getId().equals(user.getId());
    }

    /** Moves the lead to a stage; reopening a lost lead clears when and why it was lost. */
    public void changeStatus(LeadStatus newStatus) {
        status = newStatus;
        lostAt = newStatus == LeadStatus.LOST ? LocalDateTime.now() : null;
        if (newStatus != LeadStatus.LOST) {
            lostReason = null;
        }
    }

    public String getFullName() {
        return lastName == null ? firstName : firstName + " " + lastName;
    }
}