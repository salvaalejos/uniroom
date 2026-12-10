import { z } from 'zod';
import {
  validarEmailCliente,
  validarNombreCompletoCliente,
  validarPasswordCliente,
  validarTelefonoCliente,
} from '../../utils/validation';

export const registerSchema = z
  .object({
    fullName: z.string().min(1, 'Ingresa tu nombre completo'),
    email: z.string().min(1, 'Ingresa tu correo electrónico'),
    phone: z.string().min(1, 'El número de teléfono es obligatorio'),
    password: z.string().min(1, 'Ingresa una contraseña'),
    confirmPassword: z.string().min(1, 'Confirma tu contraseña'),
    role: z.string().min(1, 'Selecciona cómo usarás la aplicación'),
    gender: z.string().min(1, 'Selecciona el género con el que te identificas'),
  })
  .superRefine((data, ctx) => {
    const nameError = validarNombreCompletoCliente(data.fullName);
    if (nameError) {
      ctx.addIssue({ code: 'custom', path: ['fullName'], message: nameError });
    }

    const emailError = validarEmailCliente(data.email);
    if (emailError) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: emailError });
    }

    const phoneError = validarTelefonoCliente(data.phone);
    if (phoneError) {
      ctx.addIssue({ code: 'custom', path: ['phone'], message: phoneError });
    }

    const passwordError = validarPasswordCliente(data.password, {
      email: data.email,
      fullName: data.fullName,
    });
    if (passwordError) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: passwordError });
    }

    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Las contraseñas no coinciden' });
    }
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;
