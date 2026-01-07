'use server';
/**
 * @fileOverview A placeholder for a customer notification email.
 *
 * - sendOsStatusEmail - A function that simulates generating email content.
 */

// Define input and output types to match the original contract, without Zod.
export interface SendOsStatusEmailInput {
  customerName: string;
  customerEmail: string;
  osId: string;
  productInvolved: string;
  storeName: string;
}

export interface SendOsStatusEmailOutput {
  subject: string;
  htmlBody: string;
}

export async function sendOsStatusEmail(
  input: SendOsStatusEmailInput
): Promise<SendOsStatusEmailOutput> {
  // In a real application, you would integrate an email sending service (e.g., SendGrid, Nodemailer) here.
  // This flow only generates the content. This is a placeholder implementation.
  console.log(`--- Email Generation for ${input.customerEmail} ---`);
  
  const subject = `[${input.storeName}] Sua Ordem de Serviço #${input.osId} está pronta!`;
  const htmlBody = `
    <p>Olá ${input.customerName},</p>
    <p>Temos uma ótima notícia! O serviço no seu equipamento (${input.productInvolved}), referente à Ordem de Serviço <strong>#${input.osId}</strong>, foi concluído.</p>
    <p>Ele já está pronto para retirada em nossa loja.</p>
    <p>Agradecemos a preferência e confiança!</p>
    <br/>
    <p>Atenciosamente,<br/>Equipe ${input.storeName}</p>
  `;

  console.log(`Subject: ${subject}`);
  console.log(`Body: ${htmlBody}`);
  console.log(`-------------------------------------------------`);

  // This just returns a hardcoded response, replacing the AI generation.
  return {
    subject,
    htmlBody,
  };
}
