import { z } from 'zod';
import { validarEmailCliente } from '../../utils/validation';

export const loginSchema = z.object({
  email: z.string().superRefine((value, ctx) => {
    const error = validarEmailCliente(value);
    if (error) {
      ctx.addIssue({ code: 'custom', message: error });
    }
  }),
  password: z
    .string()
    .min(1, 'Ingresa tu contraseña')
    .max(128, 'La contraseña no puede exceder 128 caracteres'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
