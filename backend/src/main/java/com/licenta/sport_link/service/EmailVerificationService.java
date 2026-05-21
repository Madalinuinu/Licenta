package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.EmailVerificationCode;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.domain.VerificationPurpose;
import com.licenta.sport_link.repository.EmailVerificationCodeRepository;
import jakarta.mail.internet.MimeMessage;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmailVerificationService {

    private final EmailVerificationCodeRepository verificationCodeRepository;
    private final JavaMailSender mailSender;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, LocalDateTime> lastResendByKey = new ConcurrentHashMap<>();

    @Value("${app.verification.code-expiry-minutes:15}")
    private int codeExpiryMinutes;

    @Value("${app.verification.resend-cooldown-seconds:60}")
    private int resendCooldownSeconds;

    @Value("${app.verification.from:}")
    private String fromAddress;

    public EmailVerificationService(
            EmailVerificationCodeRepository verificationCodeRepository,
            JavaMailSender mailSender
    ) {
        this.verificationCodeRepository = verificationCodeRepository;
        this.mailSender = mailSender;
    }

    @Transactional
    public void sendVerificationCode(UserAccount user) {
        sendCode(user, VerificationPurpose.EMAIL_VERIFICATION, null);
    }

    @Transactional
    public void sendPasswordChangeCode(UserAccount user) {
        sendCode(user, VerificationPurpose.PASSWORD_CHANGE, null);
    }

    @Transactional
    public void sendPasswordResetCode(UserAccount user) {
        sendCode(user, VerificationPurpose.PASSWORD_RESET, null);
    }

    @Transactional
    public void sendEmailChangeCode(UserAccount user, String newEmail) {
        sendCode(user, VerificationPurpose.EMAIL_CHANGE, normalizeEmail(newEmail));
    }

    @Transactional
    public void verifyEmailCode(UserAccount user, String submittedCode) {
        verifyCode(user, submittedCode, VerificationPurpose.EMAIL_VERIFICATION);
        user.setEmailVerified(true);
    }

    @Transactional
    public void verifyPasswordChangeCode(UserAccount user, String submittedCode) {
        verifyCode(user, submittedCode, VerificationPurpose.PASSWORD_CHANGE);
    }

    @Transactional
    public void verifyPasswordResetCode(UserAccount user, String submittedCode) {
        verifyCode(user, submittedCode, VerificationPurpose.PASSWORD_RESET);
    }

    @Transactional
    public void verifyEmailChangeCode(UserAccount user, String submittedCode, String expectedNewEmail) {
        EmailVerificationCode activeCode = verifyCode(user, submittedCode, VerificationPurpose.EMAIL_CHANGE);
        String pendingEmail = activeCode.getPendingEmail();
        if (pendingEmail == null || !pendingEmail.equals(normalizeEmail(expectedNewEmail))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email confirmation does not match");
        }
    }

    private void sendCode(UserAccount user, VerificationPurpose purpose, String pendingEmail) {
        enforceResendCooldown(user.getId(), purpose);

        verificationCodeRepository.invalidateActiveCodesForUserAndPurpose(user, purpose);

        String code = generateCode();
        LocalDateTime now = LocalDateTime.now();

        EmailVerificationCode verificationCode = new EmailVerificationCode();
        verificationCode.setUser(user);
        verificationCode.setCode(code);
        verificationCode.setExpiresAt(now.plusMinutes(codeExpiryMinutes));
        verificationCode.setUsed(false);
        verificationCode.setCreatedAt(now);
        verificationCode.setPurpose(purpose);
        verificationCode.setPendingEmail(pendingEmail);
        verificationCodeRepository.save(verificationCode);

        switch (purpose) {
            case PASSWORD_CHANGE -> sendPasswordChangeEmail(user.getEmail(), code);
            case PASSWORD_RESET -> sendPasswordResetEmail(user.getEmail(), code);
            case EMAIL_CHANGE -> sendEmailChangeEmail(pendingEmail, code);
            default -> sendRegistrationEmail(user.getEmail(), code);
        }

        lastResendByKey.put(cooldownKey(user.getId(), purpose), now);
    }

    private EmailVerificationCode verifyCode(UserAccount user, String submittedCode, VerificationPurpose purpose) {
        EmailVerificationCode activeCode = verificationCodeRepository
                .findFirstByUserAndPurposeAndUsedFalseOrderByCreatedAtDesc(user, purpose)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "No active verification code found. Request a new code."
                ));

        if (activeCode.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Verification code expired");
        }

        if (!activeCode.getCode().equals(submittedCode.trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid verification code");
        }

        activeCode.setUsed(true);
        verificationCodeRepository.save(activeCode);
        return activeCode;
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private void enforceResendCooldown(Long userId, VerificationPurpose purpose) {
        LocalDateTime lastResend = lastResendByKey.get(cooldownKey(userId, purpose));
        if (lastResend == null) {
            return;
        }

        LocalDateTime allowedAt = lastResend.plusSeconds(resendCooldownSeconds);
        if (LocalDateTime.now().isBefore(allowedAt)) {
            long secondsLeft = java.time.Duration.between(LocalDateTime.now(), allowedAt).getSeconds();
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Please wait " + Math.max(secondsLeft, 1) + " seconds before requesting a new code"
            );
        }
    }

    private String cooldownKey(Long userId, VerificationPurpose purpose) {
        return userId + ":" + purpose.name();
    }

    private String generateCode() {
        int value = secureRandom.nextInt(1_000_000);
        return String.format("%06d", value);
    }

    private void sendRegistrationEmail(String toEmail, String code) {
        sendHtmlEmail(
                toEmail,
                "Cod verificare SportLink",
                buildEmailHtml("Verificare cont", "Codul tau de verificare SportLink este:", code,
                        "Daca nu ai creat un cont SportLink, ignora acest email.")
        );
    }

    private void sendPasswordChangeEmail(String toEmail, String code) {
        sendHtmlEmail(
                toEmail,
                "Cod schimbare parola SportLink",
                buildEmailHtml("Schimbare parola", "Codul tau pentru schimbarea parolei este:", code,
                        "Daca nu ai solicitat schimbarea parolei, ignora acest email.")
        );
    }

    private void sendPasswordResetEmail(String toEmail, String code) {
        sendHtmlEmail(
                toEmail,
                "Resetare parola SportLink",
                buildEmailHtml("Resetare parola", "Codul tau pentru resetarea parolei este:", code,
                        "Daca nu ai solicitat resetarea parolei, ignora acest email.")
        );
    }

    private void sendEmailChangeEmail(String toEmail, String code) {
        sendHtmlEmail(
                toEmail,
                "Confirmare email nou SportLink",
                buildEmailHtml("Schimbare email", "Codul tau pentru confirmarea noului email este:", code,
                        "Daca nu ai solicitat schimbarea emailului, ignora acest email.")
        );
    }

    private void sendHtmlEmail(String toEmail, String subject, String htmlBody) {
        if (fromAddress == null || fromAddress.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email service is not configured. Set MAIL_USERNAME and MAIL_PASSWORD."
            );
        }

        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(mimeMessage);
        } catch (Exception exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Failed to send verification email. Check SMTP configuration."
            );
        }
    }

    private String buildEmailHtml(String title, String intro, String code, String footer) {
        return """
                <!DOCTYPE html>
                <html lang="ro">
                <head>
                  <meta charset="UTF-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1.0">
                </head>
                <body style="margin:0;padding:0;background-color:#eef3ff;font-family:Segoe UI,Arial,sans-serif;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background-color:#eef3ff;padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(31,79,214,0.15);">
                          <tr>
                            <td style="background:linear-gradient(135deg,#0f2d6b,#1f4fd6);padding:28px 24px;text-align:center;">
                              <p style="margin:0;font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#c8d9ff;">SportLink</p>
                              <h1 style="margin:10px 0 0;font-size:26px;color:#ffffff;font-weight:700;">%s</h1>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:32px 28px;text-align:center;">
                              <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#5a6472;">%s</p>
                              <div style="display:inline-block;padding:20px 32px;background:#f4f7ff;border:2px dashed #1f4fd6;border-radius:12px;margin:0 auto 24px;">
                                <p style="margin:0;font-size:36px;font-weight:800;letter-spacing:0.28em;color:#1f4fd6;">%s</p>
                              </div>
                              <p style="margin:0;font-size:14px;color:#5a6472;">Codul expira in <strong>%d minute</strong>.</p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:0 28px 28px;text-align:center;">
                              <p style="margin:0;font-size:12px;line-height:1.5;color:#8a94a6;">%s</p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(title, intro, code, codeExpiryMinutes, footer)
                .replace("<div ", "<div ")
                .replace("</div>", "</div>");
    }
}
