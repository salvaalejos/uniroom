import { z } from 'zod';
import { validarPasswordCliente } from '../../utils/validation';

export const resetPasswordSchema = z
  .object({
    otp: z.string().regex(/^\d{6}$/, 'Ingresa el código completo de 6 dígitos enviado a tu correo.'),
    newPassword: z.string(),
    confirmPassword: z.string().min(1, 'Confirma tu nueva contraseña.'),
  })
  .superRefine((data, ctx) => {
    const passwordError = validarPasswordCliente(data.newPassword);
    if (passwordError) {
      ctx.addIssue({ code: 'custom', path: ['newPassword'], message: passwordError });
    }
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Las contraseñas no coinciden.' });
    }
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
