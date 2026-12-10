import { z } from 'zod';

export const agendarCitaSchema = z.object({
  fecha: z.string().min(1, 'Selecciona un día disponible'),
  hora: z.string().min(1, 'Selecciona una hora disponible'),
});

export type AgendarCitaFormValues = z.infer<typeof agendarCitaSchema>;
