package com.lumiora.integration;

import com.lumiora.audit.entity.AuditLog;
import com.lumiora.audit.repository.AuditLogRepository;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.course.entity.Course;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.notification.entity.Notification;
import com.lumiora.notification.repository.NotificationRepository;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

import java.time.DayOfWeek;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class BatchTrainerIntegrationTest extends IntegrationTestBase {

    @Autowired
    private NotificationRepository notificationRepository;
    @Autowired
    private AuditLogRepository auditLogRepository;

    private Organization organization;
    private Course course;
    private User trainer;
    private String tqm;

    @BeforeEach
    void setUpTeam() throws Exception {
        organization = organization();
        course = course(organization, "1000");
        trainer = user("TRAINER", organization);
        tqm = login(user("TRAINER_QUALITY_MANAGER", organization));
    }

    @Test
    void assignsAndReplacesATrainer() throws Exception {
        Batch batch = batch(course, null, 10);

        assign(tqm, batch, trainer).andExpect(status().isOk()).andExpect(jsonPath("$.data.trainerId").value(trainer.getId()));
        User next = user("TRAINER", organization);
        assign(tqm, batch, next).andExpect(status().isOk());

        assertThat(batch.getTrainer()).isEqualTo(next);
        assertThat(notificationRepository.findAll()).extracting(Notification::getRecipient).contains(trainer, next);
        assertThat(auditLogRepository.findAll()).filteredOn(entry -> batch.getId().equals(entry.getEntityId())
                        && "Batch".equals(entry.getEntityType()))
                .extracting(AuditLog::getDetails)
                .contains("Trainer assigned: " + trainer.getFullName(), "Trainer assigned: " + next.getFullName());
    }

    @Test
    void withoutATrainerTheBatchBecomesFree() throws Exception {
        Batch batch = batch(course, trainer, 10);

        assign(tqm, batch, null).andExpect(status().isOk());

        assertThat(batch.getTrainer()).isNull();
    }

    @Test
    void refusesABatchThatIsOver() throws Exception {
        Batch completed = batch(course, null, 10);
        completed.setStatus(BatchStatus.COMPLETED);
        Batch cancelled = batch(course, null, 10);
        cancelled.setStatus(BatchStatus.CANCELLED);
        Batch inactive = batch(course, null, 10);
        inactive.setActive(false);

        assign(tqm, completed, trainer).andExpect(status().isConflict());
        assign(tqm, cancelled, trainer).andExpect(status().isConflict());
        assign(tqm, inactive, trainer).andExpect(status().isConflict());
    }

    @Test
    void refusesAnyoneWhoIsNotAnActiveTrainerHereAndBatchesElsewhere() throws Exception {
        Batch batch = batch(course, null, 10);
        User inactive = user("TRAINER", organization);
        inactive.setStatus(UserStatus.INACTIVE);
        userRepository.flush();

        assign(tqm, batch, inactive).andExpect(status().isBadRequest());
        assign(tqm, batch, user("COUNSELOR", organization)).andExpect(status().isBadRequest());
        assign(tqm, batch, user("TRAINER", organization())).andExpect(status().isNotFound());
        assign(tqm, batch(course(organization(), "1"), null, 10), trainer).andExpect(status().isNotFound());

        assertThat(batch.getTrainer()).isNull();
    }

    @Test
    void refusesATrainerWhoTeachesAtThatTime() throws Exception {
        Batch theirs = batch(course, trainer, 10);
        timetableEntry(theirs, DayOfWeek.MONDAY, true);
        Batch batch = batch(course, null, 10);
        timetableEntry(batch, DayOfWeek.MONDAY, true);
        String message = trainer.getFullName() + " already teaches " + theirs.getName() + " on Monday from 09:00 to 11:00";

        assign(tqm, batch, trainer).andExpect(status().isConflict()).andExpect(jsonPath("$.message").value(message));
        putAs(login(user("ADMIN", organization)), json("trainerId", trainer.getId()), "/api/batches/{id}", batch.getId())
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value(message));
    }

    @Test
    void classesThatDoNotMeetDoNotClash() throws Exception {
        timetableEntry(batch(course, trainer, 10), DayOfWeek.MONDAY, true);
        Batch otherDay = batch(course, null, 10);
        timetableEntry(otherDay, DayOfWeek.TUESDAY, true);
        Batch removedClass = batch(course, null, 10);
        timetableEntry(removedClass, DayOfWeek.MONDAY, false);
        Batch later = batch(course, null, 10);
        later.setStartDate(LocalDate.now().plusDays(81));
        later.setEndDate(LocalDate.now().plusDays(120));
        timetableEntry(later, DayOfWeek.MONDAY, true);

        assign(tqm, otherDay, trainer).andExpect(status().isOk());
        assign(tqm, removedClass, trainer).andExpect(status().isOk());
        assign(tqm, later, trainer).andExpect(status().isOk());
    }

    @Test
    void onlyAdminsAndTheTqmMayAssign() throws Exception {
        Batch batch = batch(course, null, 10);

        assign(login(user("TEAM_LEADER", organization)), batch, trainer).andExpect(status().isForbidden());
        assign(login(trainer), batch, trainer).andExpect(status().isForbidden());
        assign(login(user("ADMIN", organization)), batch, trainer).andExpect(status().isOk());
    }

    @Test
    void batchesThatStillNeedATrainerCanBeListed() throws Exception {
        batch(course, trainer, 10);
        batch(course, null, 10).setStatus(BatchStatus.COMPLETED);
        batchRepository.flush();
        Batch free = batch(course, null, 10);

        getAs(tqm, "/api/batches?unassigned=true")
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(free.getId()));
    }

    private ResultActions assign(String token, Batch batch, User to) throws Exception {
        return putAs(token, json("trainerId", to == null ? null : to.getId()), "/api/batches/{id}/trainer", batch.getId());
    }
}
