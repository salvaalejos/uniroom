import { z } from 'zod';

export const reporteSchema = z.object({
  destinatario: z.string().min(1, 'Selecciona un destinatario'),
  titulo: z
    .string()
    .trim()
    .min(1, 'Ingresa el asunto del reporte')
    .max(100, 'El asunto no puede superar los 100 caracteres'),
  mensaje: z
    .string()
    .trim()
    .min(1, 'Describe los detalles del reporte')
    .max(500, 'El mensaje no puede superar los 500 caracteres'),
});

export type ReporteFormValues = z.infer<typeof reporteSchema>;
