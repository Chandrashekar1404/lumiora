package com.lumiora.leadconversion.service;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.repository.BatchRepository;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.mail.EmailService;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.service.EnrollmentService;
import com.lumiora.entity.auth.Role;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.repository.FeeAccountRepository;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.service.LeadService;
import com.lumiora.leadconversion.dto.LeadConversionRequest;
import com.lumiora.leadconversion.dto.LeadConversionResponse;
import com.lumiora.organization.entity.Organization;
import com.lumiora.repository.RoleRepository;
import com.lumiora.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Turns a lead into a student in one transaction: creates the STUDENT
 * account, enrolls it in the chosen batch (capacity-safe) and, unless
 * disabled, creates the fee account from the course fee.
 */
@Service
public class LeadConversionServiceImpl implements LeadConversionService {

    private final LeadService leadService;
    private final BatchRepository batchRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final FeeAccountRepository feeAccountRepository;
    private final EnrollmentService enrollmentService;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final EmailService emailService;
    private final String frontendUrl;

    public LeadConversionServiceImpl(
            LeadService leadService,
            BatchRepository batchRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            FeeAccountRepository feeAccountRepository,
            EnrollmentService enrollmentService,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            EmailService emailService,
            @Value("${lumiora.app.frontend-url:http://localhost:5173}") String frontendUrl) {

        this.leadService = leadService;
        this.batchRepository = batchRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.feeAccountRepository = feeAccountRepository;
        this.enrollmentService = enrollmentService;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.emailService = emailService;
        this.frontendUrl = frontendUrl;
    }

    @Override
    @Transactional
    public LeadConversionResponse convertLead(Long leadId, LeadConversionRequest request) {
        Lead lead = leadService.requireManageable(leadId);

        if (lead.getStatus() == LeadStatus.CONVERTED) {
            throw new ConflictException("Lead is already converted");
        }
        if (lead.getStatus() == LeadStatus.LOST) {
            throw new ConflictException("Lead is marked LOST; reopen it before converting");
        }
        if (lead.getEmail() == null || lead.getEmail().isBlank()) {
            throw new BadRequestException("Lead email is required for conversion (it becomes the login)");
        }

        Organization organization = lead.getOrganization();
        Batch batch = batchRepository.findByIdAndOrganization_Id(request.batchId(), organization.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Batch not found in this organization: " + request.batchId()));

        if (lead.getInterestedCourse() != null && batch.getCourse() != null
                && !lead.getInterestedCourse().getId().equals(batch.getCourse().getId())) {
            throw new BadRequestException("Selected batch does not belong to the lead's interested course");
        }
        if (userRepository.existsByEmail(lead.getEmail())) {
            throw new ConflictException("A user already exists with email " + lead.getEmail());
        }
        if (lead.getPhone() != null && userRepository.existsByPhone(lead.getPhone())) {
            throw new ConflictException("A user already exists with phone " + lead.getPhone());
        }

        Role studentRole = roleRepository.findByName(RoleConstants.STUDENT)
                .orElseThrow(() -> new IllegalStateException("STUDENT role is not initialized"));

        User student = new User();
        student.setFirstName(lead.getFirstName());
        student.setLastName(lead.getLastName());
        student.setEmail(lead.getEmail());
        student.setPhone(lead.getPhone());
        student.setPassword(passwordEncoder.encode(request.password()));
        student.setRole(studentRole);
        student.setOrganization(organization);
        student.setStatus(UserStatus.ACTIVE);
        student = userRepository.save(student);

        Enrollment enrollment = enrollmentService.enroll(
                student, batch, "Converted from lead #" + lead.getId(),
                !Boolean.FALSE.equals(request.createFeeAccount()),
                request.feeDiscount(), request.feeDueDate());

        lead.changeStatus(LeadStatus.CONVERTED);
        lead.setConvertedStudent(student);
        lead.setConvertedAt(LocalDateTime.now());

        auditService.log(AuditAction.CONVERT, "Lead", lead.getId(), organization.getId(),
                "Converted to student " + student.getId() + " in batch " + batch.getCode());

        if (!Boolean.FALSE.equals(request.sendWelcomeEmail())) {
            emailService.sendText(student.getEmail(), "Welcome to " + organization.getName(),
                    "Hello " + student.getFirstName() + ",\n\n"
                            + "Your student account has been created and you are enrolled in "
                            + batch.getName() + ".\n"
                            + "Sign in at " + frontendUrl + " with this email address and the password "
                            + "shared by your counselor. You can change it after signing in.\n\n- "
                            + organization.getName());
        }

        Optional<FeeAccount> fee = feeAccountRepository.findByEnrollment_IdAndOrganization_Id(
                enrollment.getId(), organization.getId());

        return new LeadConversionResponse(
                lead.getId(),
                lead.getStatus().name(),
                student.getId(),
                student.getFullName(),
                student.getEmail(),
                batch.getId(),
                batch.getName(),
                enrollment.getId(),
                enrollment.getStatus().name(),
                fee.map(FeeAccount::getId).orElse(null),
                fee.map(FeeAccount::getPayableAmount).orElse(null));
    }
}
