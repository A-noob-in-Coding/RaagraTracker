/**
 * HTML email template for OTP verification.
 * @param {string} code  - 4-digit OTP
 * @param {string} name  - recipient's first name (or full name)
 */
function otpEmailTemplate(code, name = "there") {
  const digits = code.split("");
  const digitBoxes = digits
    .map(
      (d) => `
        <td style="
          width: 52px;
          height: 60px;
          text-align: center;
          vertical-align: middle;
          font-size: 28px;
          font-weight: 700;
          color: #111827;
          background: #f9fafb;
          border: 1.5px solid #e5e7eb;
          border-radius: 8px;
          letter-spacing: 0;
          font-family: 'Segoe UI', Arial, sans-serif;
        ">${d}</td>
        <td style="width: 8px;"></td>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your Raagra Tracker account</title>
</head>
<body style="
  margin: 0;
  padding: 0;
  background: #f3f4f6;
  font-family: 'Segoe UI', Roboto, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation"
    style="background: #f3f4f6; padding: 48px 16px;">
    <tr>
      <td align="center">

        <!-- Card -->
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation"
          style="
            max-width: 500px;
            background: #ffffff;
            border-radius: 12px;
            border: 1px solid #e5e7eb;
          ">

          <!-- Header -->
          <tr>
            <td style="
              padding: 32px 40px 24px;
              border-bottom: 1px solid #f3f4f6;
            ">
              <p style="
                margin: 0;
                font-size: 15px;
                font-weight: 700;
                color: #111827;
                letter-spacing: -0.2px;
              ">Raagra Tracker</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 36px 40px 28px;">
              <h1 style="
                margin: 0 0 12px;
                font-size: 22px;
                font-weight: 700;
                color: #111827;
                letter-spacing: -0.4px;
                line-height: 1.3;
              ">Verify your email address</h1>
              <p style="
                margin: 0 0 32px;
                color: #6b7280;
                font-size: 14px;
                line-height: 1.7;
              ">
                Hi ${name}, use the code below to complete your verification.
                It expires in <span style="color: #111827; font-weight: 600;">5 minutes</span>
                and is single-use only.
              </p>

              <!-- OTP digit boxes -->
              <table cellpadding="0" cellspacing="0" role="presentation"
                style="margin: 0 0 32px;">
                <tr>
                  ${digitBoxes}
                </tr>
              </table>

            </td>
          </tr>


        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;
}

module.exports = { otpEmailTemplate };
