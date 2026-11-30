package com.lumiora.common.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

/**
 * Sends email over SMTP when {@code lumiora.mail.enabled=true} and Spring
 * Mail is configured ({@code spring.mail.host} etc.). Otherwise the message
 * is only logged, so development works without an SMTP server.
 *
 * <p>Sending is asynchronous and failures are logged, never propagated.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final boolean enabled;
    private final String fromAddress;

    public EmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${lumiora.mail.enabled:false}") boolean enabled,
            @Value("${lumiora.mail.from:no-reply@lumiora.local}") String fromAddress) {

        this.mailSenderProvider = mailSenderProvider;
        this.enabled = enabled;
        this.fromAddress = fromAddress;
    }

    @Async
    public void sendText(String to, String subject, String body) {
        if (!canSend(to, subject)) {
            log.info("[mail disabled] To: {} | Subject: {}\n{}", to, subject, body);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSenderProvider.getObject().send(message);
        } catch (MailException exception) {
            log.warn("Failed to send email to {}: {}", to, exception.getMessage());
        }
    }

    @Async
    public void sendWithAttachment(
            String to,
            String subject,
            String body,
            String attachmentName,
            byte[] attachment,
            String contentType) {

        if (!canSend(to, subject)) {
            log.info("[mail disabled] To: {} | Subject: {} | Attachment: {}", to, subject, attachmentName);
            return;
        }
        try {
            JavaMailSender sender = mailSenderProvider.getObject();
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(body, false);
            helper.addAttachment(attachmentName,
                    new org.springframework.core.io.ByteArrayResource(attachment), contentType);
            sender.send(message);
        } catch (MailException | MessagingException exception) {
            log.warn("Failed to send email with attachment to {}: {}", to, exception.getMessage());
        }
    }

    /** True when real SMTP delivery is configured. */
    public boolean isEnabled() {
        return enabled && mailSenderProvider.getIfAvailable() != null;
    }

    private boolean canSend(String to, String subject) {
        if (to == null || to.isBlank()) {
            return false;
        }
        return enabled && mailSenderProvider.getIfAvailable() != null;
    }
}
