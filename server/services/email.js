import nodemailer from "nodemailer";

// Email is optional. If SMTP env vars are not set, send() is a no-op that logs,
// so the app runs fully without email configured.
let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

export function isEmailConfigured() {
  return Boolean(getTransporter());
}

export async function sendEmail({ to, subject, text }) {
  const tx = getTransporter();
  if (!tx) {
    console.log(`[email disabled] would send "${subject}" to ${to}`);
    return { sent: false, reason: "SMTP not configured" };
  }
  await tx.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
  return { sent: true };
}
