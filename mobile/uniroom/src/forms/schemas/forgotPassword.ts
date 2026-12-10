import { z } from 'zod';
import { validarEmailCliente } from '../../utils/validation';

export const forgotPasswordSchema = z.object({
  email: z.string().superRefine((value, ctx) => {
    const error = validarEmailCliente(value);
    if (error) {
      ctx.addIssue({ code: 'custom', message: error });
    }
  }),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
