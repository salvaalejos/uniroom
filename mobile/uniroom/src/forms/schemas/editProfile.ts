import { z } from 'zod';
import {
  validarNombreCompletoCliente,
  validarPasswordCliente,
  validarTelefonoCliente,
} from '../../utils/validation';

export const editProfileSchema = z
  .object({
    fullName: z.string().min(1, 'Ingresa tu nombre completo'),
    phone: z.string().min(1, 'El número de teléfono es obligatorio'),
    password: z.string(),
    gender: z.string().min(1, 'Selecciona el género con el que te identificas'),
  })
  .superRefine((data, ctx) => {
    const nameError = validarNombreCompletoCliente(data.fullName);
    if (nameError) {
      ctx.addIssue({ code: 'custom', path: ['fullName'], message: nameError });
    }

    const phoneError = validarTelefonoCliente(data.phone);
    if (phoneError) {
      ctx.addIssue({ code: 'custom', path: ['phone'], message: phoneError });
    }

    if (data.password.trim().length > 0) {
      const passwordError = validarPasswordCliente(data.password, { fullName: data.fullName });
      if (passwordError) {
        ctx.addIssue({ code: 'custom', path: ['password'], message: passwordError });
      }
    }
  });

export type EditProfileFormValues = z.infer<typeof editProfileSchema>;
