import { z } from 'zod';

export const verifyEmailSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, 'Ingresa los 6 dígitos del código enviado a tu correo.'),
});

export type VerifyEmailFormValues = z.infer<typeof verifyEmailSchema>;
