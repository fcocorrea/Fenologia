import nodemailer from 'nodemailer'

const DEFAULT_RECIPIENT = 'fjcorreaa@gmail.com'

function formatDateEs(date: Date): string {
  return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })
}

export async function sendReportEmail(pdfBuffer: Buffer, filename: string, date: Date): Promise<void> {
  const user = process.env.GMAIL_USER
  const pass = process.env.GMAIL_APP_PASSWORD
  if (!user || !pass) {
    console.warn('[mailer] GMAIL_USER/GMAIL_APP_PASSWORD not set — skipping email, PDF was still saved to disk.')
    return
  }

  const to = (process.env.REPORT_EMAIL_TO || DEFAULT_RECIPIENT)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  })

  await transporter.sendMail({
    from: user,
    to,
    subject: `Informe Fenológico — ${formatDateEs(date)}`,
    text: `Adjunto el informe fenológico diario correspondiente al ${formatDateEs(date)}.`,
    attachments: [{ filename, content: pdfBuffer, contentType: 'application/pdf' }],
  })
}
