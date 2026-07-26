const nodemailer = require("nodemailer");

const TARGET_SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "sainikhil3816@gmail.com";

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  } else {
    // Fallback test account transporter for development/testing
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      auth: {
        user: "ethereal_test@ethereal.email",
        pass: "ethereal_pass"
      }
    });
  }

  return transporter;
}

async function sendSupportTicketEmail({ ticketId, name, email, subject, message }) {
  const mailOptions = {
    from: `"CrowdFAQ Support" <no-reply@crowdfaq.com>`,
    to: TARGET_SUPPORT_EMAIL,
    replyTo: email,
    subject: `[Support Ticket ${ticketId}] ${subject}`,
    text: `
New Support Ticket Submitted on CrowdFAQ!

Ticket ID: ${ticketId}
From: ${name} (${email})
Subject: ${subject}
Submitted At: ${new Date().toLocaleString()}

Message Content:
----------------------------------------
${message}
----------------------------------------
    `,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 20px; border: 1px solid #e5e5e5; border-radius: 8px;">
        <h2 style="color: #3b82f6; margin-top: 0;">🎫 New Support Ticket: ${ticketId}</h2>
        <p style="font-size: 14px; color: #475569;">
          A new contact support ticket has been submitted on CrowdFAQ.
        </p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr>
            <td style="padding: 8px; font-weight: bold; width: 120px; color: #64748b;">Ticket ID:</td>
            <td style="padding: 8px; color: #0f172a;">${ticketId}</td>
          </tr>
          <tr>
            <td style="padding: 8px; font-weight: bold; color: #64748b;">Customer Name:</td>
            <td style="padding: 8px; color: #0f172a;">${name}</td>
          </tr>
          <tr>
            <td style="padding: 8px; font-weight: bold; color: #64748b;">Customer Email:</td>
            <td style="padding: 8px; color: #0f172a;"><a href="mailto:${email}">${email}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px; font-weight: bold; color: #64748b;">Subject:</td>
            <td style="padding: 8px; color: #0f172a;">${subject}</td>
          </tr>
        </table>
        <div style="background-color: #f8fafc; padding: 16px; border-radius: 6px; border-left: 4px solid #3b82f6; margin-top: 16px;">
          <h4 style="margin-top: 0; color: #1e293b;">Ticket Message:</h4>
          <p style="white-space: pre-wrap; font-size: 14px; color: #334155; line-height: 1.5;">${message}</p>
        </div>
        <p style="font-size: 12px; color: #94a3b8; margin-top: 24px;">
          Automated email notification sent to ${TARGET_SUPPORT_EMAIL} via CrowdFAQ Support System.
        </p>
      </div>
    `
  };

  try {
    const mailer = getTransporter();
    const info = await mailer.sendMail(mailOptions);
    console.log(`Support ticket email sent for ${ticketId} to ${TARGET_SUPPORT_EMAIL}:`, info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.warn(`Email sending notice for ${ticketId} to ${TARGET_SUPPORT_EMAIL}:`, err.message);
    // Return graceful status even if SMTP network credentials are not configured in dev
    return { success: false, error: err.message };
  }
}

module.exports = {
  sendSupportTicketEmail,
  TARGET_SUPPORT_EMAIL
};
