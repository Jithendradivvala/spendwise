import nodemailer from "nodemailer";

export const sendOtpEmail = async ({ to, name, otp }) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

  if (!SMTP_USER || !SMTP_PASS) {
    console.log(`[SpendWise OTP - Dev Fallback] Email: ${to} | OTP: ${otp}`);
    return { delivered: false, devLogged: true };
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST || "smtp.gmail.com",
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: SMTP_FROM || `"SpendWise" <${SMTP_USER}>`,
    to,
    subject: "Your SpendWise Email Verification Code",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 460px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #143D2B; margin-bottom: 8px;">Verify your SpendWise email</h2>
        <p style="color: #475569; font-size: 14px;">Hi ${name || "there"}, use the 6-digit verification code below to activate your account:</p>
        <div style="margin: 20px 0; padding: 14px; background: #ecfdf5; border-radius: 10px; text-align: center; font-size: 26px; font-weight: bold; letter-spacing: 6px; color: #065f46;">
          ${otp}
        </div>
        <p style="color: #64748b; font-size: 12px;">This code expires in 10 minutes. If you did not create a SpendWise account, you can ignore this email.</p>
      </div>
    `,
  });

  return { delivered: true };
};