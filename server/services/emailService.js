const nodemailer = require("nodemailer");
require("dotenv").config();

// Configure email transporter
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

// SEND TICKET CREATED NOTIFICATION
exports.sendTicketCreatedEmail = async (ticket, employeeEmail) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: employeeEmail,
      subject: `Ticket Created: ${ticket.ticketId}`,
      html: `
        <h2>Ticket Created Successfully</h2>
        <p><strong>Ticket ID:</strong> ${ticket.ticketId}</p>
        <p><strong>Title:</strong> ${ticket.title}</p>
        <p><strong>Priority:</strong> ${ticket.priority}</p>
        <p><strong>Category:</strong> ${ticket.category}</p>
        <p><strong>Status:</strong> ${ticket.status}</p>
        <p><strong>Description:</strong></p>
        <p>${ticket.description}</p>
        <p>Your ticket has been created and will be reviewed by our support team shortly.</p>
        <p>Thank you for contacting us!</p>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${employeeEmail} for ticket ${ticket.ticketId}`);
  } catch (error) {
    console.error("Error sending ticket creation email:", error);
  }
};

// SEND TICKET STATUS CHANGE NOTIFICATION
exports.sendStatusChangeEmail = async (ticket, employeeEmail, oldStatus, newStatus) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: employeeEmail,
      subject: `Ticket Status Updated: ${ticket.ticketId}`,
      html: `
        <h2>Ticket Status Updated</h2>
        <p><strong>Ticket ID:</strong> ${ticket.ticketId}</p>
        <p><strong>Title:</strong> ${ticket.title}</p>
        <p><strong>Status Changed:</strong> ${oldStatus} → ${newStatus}</p>
        <p><strong>Category:</strong> ${ticket.category}</p>
        <p><strong>Current Priority:</strong> ${ticket.priority}</p>
        ${ticket.adminNote ? `<p><strong>Admin Note:</strong> ${ticket.adminNote}</p>` : ""}
        <p>Please log in to view more details about your ticket.</p>
        <p>Thank you!</p>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Status update email sent to ${employeeEmail} for ticket ${ticket.ticketId}`);
  } catch (error) {
    console.error("Error sending status change email:", error);
  }
};

// SEND TICKET RESOLVED NOTIFICATION
exports.sendTicketResolvedEmail = async (ticket, employeeEmail) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: employeeEmail,
      subject: `Ticket Resolved: ${ticket.ticketId}`,
      html: `
        <h2>Ticket Resolved</h2>
        <p><strong>Ticket ID:</strong> ${ticket.ticketId}</p>
        <p><strong>Title:</strong> ${ticket.title}</p>
        <p><strong>Category:</strong> ${ticket.category}</p>
        <p><strong>Resolution Notes:</strong></p>
        <p>${ticket.adminNote || "No additional notes"}</p>
        <p>If you have any further questions or issues, please feel free to contact us.</p>
        <p>Thank you for using our helpdesk!</p>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Resolution email sent to ${employeeEmail} for ticket ${ticket.ticketId}`);
  } catch (error) {
    console.error("Error sending ticket resolved email:", error);
  }
};

// SEND COMMENT ADDED NOTIFICATION
exports.sendCommentAddedEmail = async (ticket, recipientEmail, commentUser, commentText) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: recipientEmail,
      subject: `New Comment on Ticket: ${ticket.ticketId}`,
      html: `
        <h2>New Comment on Your Ticket</h2>
        <p><strong>Ticket ID:</strong> ${ticket.ticketId}</p>
        <p><strong>Title:</strong> ${ticket.title}</p>
        <p><strong>Comment by:</strong> ${commentUser}</p>
        <p><strong>Comment:</strong></p>
        <p>${commentText}</p>
        <p>Please log in to view and reply to this comment.</p>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Comment notification sent to ${recipientEmail} for ticket ${ticket.ticketId}`);
  } catch (error) {
    console.error("Error sending comment notification email:", error);
  }
};

// TEST EMAIL SENDING (for configuration verification)
exports.sendTestEmail = async (testEmail) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: testEmail,
      subject: "Test Email from Helpdesk System",
      html: `
        <h2>Email Configuration Test</h2>
        <p>This is a test email to verify your helpdesk system email notifications are configured correctly.</p>
        <p>If you receive this email, your email service is working properly!</p>
      `
    };

    await transporter.sendMail(mailOptions);
    return { success: true, message: "Test email sent successfully" };
  } catch (error) {
    console.error("Error sending test email:", error);
    return { success: false, message: error.message };
  }
};

module.exports = exports;
