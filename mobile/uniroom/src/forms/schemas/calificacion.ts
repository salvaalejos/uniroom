import { z } from 'zod';

export const calificacionSchema = z.object({
  calificacion: z
    .number()
    .int()
    .min(0)
    .max(5, 'La calificación máxima es de 5 estrellas'),
  comentario: z
    .string()
    .max(500, 'El comentario no puede superar los 500 caracteres'),
});

export type CalificacionFormValues = z.infer<typeof calificacionSchema>;
