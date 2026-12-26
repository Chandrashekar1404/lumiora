package com.lumiora.common.pdf;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;

import com.lumiora.certificate.entity.Certificate;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.entity.auth.User;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.Payment;
import com.lumiora.organization.entity.Organization;

import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Generates payment receipts and course certificates as PDF (OpenPDF).
 * Amounts are printed as "INR 1,234.00" because the standard PDF fonts have
 * no rupee glyph.
 */
@Service
public class PdfService {

    // The web app's colours: accent, ink, ink-muted and line in frontend/src/styles/index.css.
    private static final Color BRAND = new Color(0xC8, 0x43, 0x1F);
    private static final Color INK = new Color(0x25, 0x25, 0x25);
    private static final Color MUTED = new Color(0x66, 0x66, 0x66);
    private static final Color LINE = new Color(0xD1, 0xD1, 0xD1);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    // ------------------------------------------------------------------
    // Payment receipt
    // ------------------------------------------------------------------

    public byte[] paymentReceipt(Payment payment) {
        FeeAccount fee = payment.getFeeAccount();
        Enrollment enrollment = fee.getEnrollment();
        User student = enrollment.getStudent();
        Organization organization = payment.getOrganization();

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4, 48, 48, 48, 48);
        try {
            PdfWriter.getInstance(document, out);
            document.open();

            document.add(paragraph(organization.getName(), font(20, Font.BOLD, BRAND), Element.ALIGN_LEFT, 2));
            String contact = join(" | ", organization.getAddress(), organization.getPhone(), organization.getEmail());
            if (!contact.isEmpty()) {
                document.add(paragraph(contact, font(9, Font.NORMAL, MUTED), Element.ALIGN_LEFT, 16));
            }

            document.add(paragraph("PAYMENT RECEIPT", font(14, Font.BOLD, INK), Element.ALIGN_LEFT, 10));

            PdfPTable details = table(new float[]{1.2f, 2f});
            row(details, "Receipt number", payment.getReceiptNumber());
            row(details, "Payment date", payment.getPaymentDate().format(DATE));
            row(details, "Status", payment.getStatus().name());
            row(details, "Student", student.getFullName());
            row(details, "Email", student.getEmail());
            row(details, "Course", enrollment.getBatch().getCourse() != null
                    ? enrollment.getBatch().getCourse().getName() : "-");
            row(details, "Batch", enrollment.getBatch().getName() + " (" + enrollment.getBatch().getCode() + ")");
            row(details, "Payment method", payment.getPaymentMethod().name());
            if (payment.getReferenceNumber() != null) {
                row(details, "Reference", payment.getReferenceNumber());
            }
            if (payment.getInstallmentNumber() != null) {
                row(details, "Installment", String.valueOf(payment.getInstallmentNumber()));
            }
            document.add(details);

            document.add(paragraph(" ", font(6, Font.NORMAL, INK), Element.ALIGN_LEFT, 6));

            PdfPTable amounts = table(new float[]{2f, 1f});
            amountRow(amounts, "Amount received", payment.getAmount(), true);
            amountRow(amounts, "Total fee payable", fee.getPayableAmount(), false);
            amountRow(amounts, "Total paid to date", fee.getAmountPaid(), false);
            amountRow(amounts, "Balance due", fee.getBalanceAmount(), false);
            document.add(amounts);

            if (payment.getCancelledAt() != null) {
                document.add(paragraph("This payment was cancelled on " + payment.getCancelledAt().toLocalDate().format(DATE)
                                + (payment.getCancellationReason() != null ? ": " + payment.getCancellationReason() : "."),
                        font(10, Font.BOLD, Color.RED), Element.ALIGN_LEFT, 8));
            }

            document.add(paragraph("This is a computer-generated receipt and does not require a signature.",
                    font(8, Font.ITALIC, MUTED), Element.ALIGN_LEFT, 0));
            document.close();
        } catch (DocumentException exception) {
            throw new IllegalStateException("Could not generate receipt PDF", exception);
        }
        return out.toByteArray();
    }

    // ------------------------------------------------------------------
    // Certificate
    // ------------------------------------------------------------------

    public byte[] certificate(Certificate certificate, String verificationUrl) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4.rotate(), 60, 60, 70, 50);
        try {
            PdfWriter writer = PdfWriter.getInstance(document, out);
            document.open();

            // Double border.
            PdfContentByte canvas = writer.getDirectContent();
            Rectangle page = document.getPageSize();
            canvas.setColorStroke(BRAND);
            canvas.setLineWidth(4f);
            canvas.rectangle(24, 24, page.getWidth() - 48, page.getHeight() - 48);
            canvas.stroke();
            canvas.setLineWidth(1f);
            canvas.rectangle(32, 32, page.getWidth() - 64, page.getHeight() - 64);
            canvas.stroke();

            String organization = certificate.getOrganization() != null ? certificate.getOrganization().getName() : "";
            document.add(paragraph(organization, font(18, Font.BOLD, BRAND), Element.ALIGN_CENTER, 18));
            document.add(paragraph("CERTIFICATE OF COMPLETION", font(30, Font.BOLD, INK), Element.ALIGN_CENTER, 24));
            document.add(paragraph("This is to certify that", font(14, Font.ITALIC, MUTED), Element.ALIGN_CENTER, 10));
            document.add(paragraph(certificate.getStudent().getFullName(), font(28, Font.BOLD, BRAND), Element.ALIGN_CENTER, 10));

            String course = certificate.getCourse() != null ? certificate.getCourse().getName() : "the course";
            Paragraph body = new Paragraph();
            body.setAlignment(Element.ALIGN_CENTER);
            body.add(new Chunk("has successfully completed ", font(14, Font.NORMAL, INK)));
            body.add(new Chunk(course, font(14, Font.BOLD, INK)));
            if (certificate.getBatch() != null) {
                body.add(new Chunk(" (batch " + certificate.getBatch().getName() + ")", font(14, Font.NORMAL, INK)));
            }
            body.setSpacingAfter(10);
            document.add(body);

            if (certificate.getAchievement() != null && !certificate.getAchievement().isBlank()) {
                document.add(paragraph(certificate.getAchievement(), font(13, Font.ITALIC, INK), Element.ALIGN_CENTER, 10));
            }

            document.add(paragraph("Issued on " + certificate.getIssueDate().format(DATE),
                    font(12, Font.NORMAL, INK), Element.ALIGN_CENTER, 30));

            PdfPTable footer = table(new float[]{1f, 1f});
            PdfPCell left = new PdfPCell(new Phrase("Certificate No: " + certificate.getCertificateNumber()
                    + "\nVerify at: " + verificationUrl, font(9, Font.NORMAL, MUTED)));
            left.setBorder(Rectangle.NO_BORDER);
            PdfPCell right = new PdfPCell(new Phrase("______________________\nAuthorised Signatory",
                    font(10, Font.NORMAL, INK)));
            right.setBorder(Rectangle.NO_BORDER);
            right.setHorizontalAlignment(Element.ALIGN_RIGHT);
            footer.addCell(left);
            footer.addCell(right);
            document.add(footer);

            document.close();
        } catch (DocumentException exception) {
            throw new IllegalStateException("Could not generate certificate PDF", exception);
        }
        return out.toByteArray();
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private static Font font(float size, int style, Color color) {
        return new Font(Font.HELVETICA, size, style, color);
    }

    private static Paragraph paragraph(String text, Font font, int alignment, float spacingAfter) {
        Paragraph paragraph = new Paragraph(text == null ? "" : text, font);
        paragraph.setAlignment(alignment);
        paragraph.setSpacingAfter(spacingAfter);
        return paragraph;
    }

    private static PdfPTable table(float[] widths) throws DocumentException {
        PdfPTable table = new PdfPTable(widths.length);
        table.setWidthPercentage(100);
        table.setWidths(widths);
        return table;
    }

    private static void row(PdfPTable table, String label, String value) {
        PdfPCell labelCell = new PdfPCell(new Phrase(label, font(10, Font.BOLD, MUTED)));
        PdfPCell valueCell = new PdfPCell(new Phrase(value == null ? "-" : value, font(10, Font.NORMAL, INK)));
        for (PdfPCell cell : new PdfPCell[]{labelCell, valueCell}) {
            cell.setBorder(Rectangle.BOTTOM);
            cell.setBorderColor(LINE);
            cell.setPadding(6);
            table.addCell(cell);
        }
    }

    private static void amountRow(PdfPTable table, String label, BigDecimal amount, boolean highlight) {
        Font font = highlight ? font(12, Font.BOLD, BRAND) : font(10, Font.NORMAL, INK);
        PdfPCell labelCell = new PdfPCell(new Phrase(label, font));
        PdfPCell valueCell = new PdfPCell(new Phrase(money(amount), font));
        valueCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        for (PdfPCell cell : new PdfPCell[]{labelCell, valueCell}) {
            cell.setBorder(Rectangle.BOTTOM);
            cell.setBorderColor(LINE);
            cell.setPadding(6);
            table.addCell(cell);
        }
    }

    static String money(BigDecimal amount) {
        BigDecimal value = amount == null ? BigDecimal.ZERO : amount;
        return String.format(Locale.ENGLISH, "INR %,.2f", value);
    }

    private static String join(String separator, String... parts) {
        StringBuilder builder = new StringBuilder();
        for (String part : parts) {
            if (part != null && !part.isBlank()) {
                if (!builder.isEmpty()) {
                    builder.append(separator);
                }
                builder.append(part);
            }
        }
        return builder.toString();
    }
}
