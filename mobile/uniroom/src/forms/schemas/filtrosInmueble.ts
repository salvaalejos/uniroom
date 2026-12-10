import { z } from 'zod';

const numeroOpcional = (mensaje: string) =>
  z.string().trim().refine((value) => value === '' || /^\d+(\.\d+)?$/.test(value), {
    message: mensaje,
  });

export const filtrosInmuebleSchema = z.object({
  precioMax: numeroOpcional('Ingresa un precio válido'),
  distanciaChip: z.number().min(1, 'Selecciona una distancia válida'),
  distanciaManual: numeroOpcional('Ingresa una distancia válida'),
  servicios: z.array(z.string()),
  restricciones: z.array(z.string()),
  calificacionMin: z.number().int().min(0).max(5, 'Selecciona una calificación válida'),
});

export type FiltrosInmuebleFormValues = z.infer<typeof filtrosInmuebleSchema>;

export const filtrosInmuebleDefaultValues: FiltrosInmuebleFormValues = {
  precioMax: '',
  distanciaChip: 5,
  distanciaManual: '',
  servicios: [],
  restricciones: [],
  calificacionMin: 0,
};
