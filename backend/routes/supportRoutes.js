const express = require("express");
const router = express.Router();
const { z } = require("zod");
const { validate } = require("../middleware/validate");
const { success, fail } = require("../utils/apiResponse");
const { sendSupportTicketEmail, TARGET_SUPPORT_EMAIL } = require("../services/emailService");

const ticketSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Valid email is required"),
    subject: z.string().min(1, "Subject is required"),
    message: z.string().min(1, "Message is required")
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});

router.post("/ticket", validate(ticketSchema), async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    const ticketId = `CS-${Date.now().toString(36).toUpperCase()}`;

    // Send email notification to sainikhil3816@gmail.com
    const emailResult = await sendSupportTicketEmail({
      ticketId,
      name,
      email,
      subject,
      message
    });

    return success(res, {
      data: {
        ticketId,
        sentTo: TARGET_SUPPORT_EMAIL,
        emailSent: emailResult.success,
        message: `Support ticket ${ticketId} submitted successfully. Email sent to ${TARGET_SUPPORT_EMAIL}.`
      }
    });
  } catch (error) {
    return fail(res, {
      statusCode: 500,
      code: "TICKET_SUBMISSION_FAILED",
      message: "Failed to submit support ticket.",
      details: error.message
    });
  }
});

module.exports = router;
