package com.lumiora.common.pdf;

import com.lowagie.text.pdf.PdfReader;
import com.lumiora.batch.entity.Batch;
import com.lumiora.certificate.entity.Certificate;
import com.lumiora.course.entity.Course;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.entity.auth.User;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.entity.PaymentStatus;
import com.lumiora.organization.entity.Organization;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/** PDFs use the web app's colours. In a PDF, "r g b rg" fills (text) and "r g b RG" draws lines, from 0 to 1. */
class PdfServiceTest {

    private static final String ACCENT = "0.78431 0.26275 0.12157";
    private static final String OLD_PURPLE = "0.23137 0.18431 0.56078";

    private final PdfService pdfService = new PdfService();
    private final Organization organization = new Organization();
    private final User student = new User();
    private final Course course = new Course();
    private final Batch batch = new Batch();

    PdfServiceTest() {
        organization.setName("Demo Institute");
        student.setFirstName("Meena");
        student.setLastName("Rao");
        student.setEmail("meena@demo.in");
        course.setName("Full Stack Java");
        batch.setName("Morning Batch");
        batch.setCode("JAVA-M1");
        batch.setCourse(course);
    }

    @Test
    void certificateUsesTheAppsAccentForItsBorderAndNames() throws IOException {
        Certificate certificate = new Certificate();
        certificate.setOrganization(organization);
        certificate.setStudent(student);
        certificate.setCourse(course);
        certificate.setBatch(batch);
        certificate.setCertificateNumber("LUM-2026-ABC123DEF456");
        certificate.setIssueDate(LocalDate.of(2026, 12, 26));

        String page = page("certificate", pdfService.certificate(certificate, "https://app.example.com/verify/LUM-2026-ABC123DEF456"));

        assertThat(page).contains(ACCENT + " RG", ACCENT + " rg").doesNotContain(OLD_PURPLE);
    }

    @Test
    void receiptUsesTheAppsAccent() throws IOException {
        Enrollment enrollment = new Enrollment();
        enrollment.setStudent(student);
        enrollment.setBatch(batch);
        FeeAccount fee = new FeeAccount();
        fee.setEnrollment(enrollment);
        Payment payment = new Payment();
        payment.setFeeAccount(fee);
        payment.setOrganization(organization);
        payment.setReceiptNumber("RCPT-2026-000009");
        payment.setAmount(new BigDecimal("2000.50"));
        payment.setPaymentDate(LocalDate.of(2026, 12, 26));
        payment.setPaymentMethod(PaymentMethod.UPI);
        payment.setStatus(PaymentStatus.SUCCESS);

        assertThat(page("receipt", pdfService.paymentReceipt(payment))).contains(ACCENT + " rg").doesNotContain(OLD_PURPLE);
    }

    /** The first page's drawing commands. Also keeps the file in target/ to look at. */
    private static String page(String name, byte[] pdf) throws IOException {
        Files.write(Files.createDirectories(Path.of("target", "pdf")).resolve(name + ".pdf"), pdf);
        PdfReader reader = new PdfReader(pdf);
        try {
            return new String(reader.getPageContent(1), StandardCharsets.ISO_8859_1);
        } finally {
            reader.close();
        }
    }
}
