import { z } from 'zod';
import {
  validarExpiracionTarjeta,
  validarLuhnTarjeta,
  validarNombreCompletoCliente,
} from '../../utils/validation';

export const paymentSchema = z
  .object({
    useNewCard: z.boolean(),
    cardNumber: z.string(),
    expiration: z.string(),
    cvc: z.string(),
    cardholderName: z.string(),
  })
  .superRefine((data, ctx) => {
    if (!/^\d{3,4}$/.test(data.cvc)) {
      ctx.addIssue({ code: 'custom', path: ['cvc'], message: 'Ingresa el código de seguridad (CVC) de 3 o 4 dígitos' });
    }

    if (!data.useNewCard) {
      return;
    }

    const digits = data.cardNumber.replace(/\D/g, '');
    if (!digits) {
      ctx.addIssue({ code: 'custom', path: ['cardNumber'], message: 'Ingresa el número de la tarjeta' });
    } else if (digits.length < 15 || digits.length > 16 || !validarLuhnTarjeta(digits)) {
      ctx.addIssue({ code: 'custom', path: ['cardNumber'], message: 'Ingresa un número de tarjeta válido (15 o 16 dígitos)' });
    }

    const expirationError = validarExpiracionTarjeta(data.expiration);
    if (expirationError) {
      ctx.addIssue({ code: 'custom', path: ['expiration'], message: expirationError });
    }

    const holderError = validarNombreCompletoCliente(data.cardholderName);
    if (holderError) {
      ctx.addIssue({ code: 'custom', path: ['cardholderName'], message: holderError });
    }
  });

export type PaymentFormValues = z.infer<typeof paymentSchema>;
