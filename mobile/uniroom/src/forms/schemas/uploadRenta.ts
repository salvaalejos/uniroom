import { z } from 'zod';

const mediaSchema = z.object({
  uri: z.string(),
  tipo: z.enum(['foto', 'video']),
  id_imagen: z.number().optional(),
});

const horarioVisitaSchema = z.object({
  fecha: z.string(),
  horas: z.array(z.string()),
});

const cuartoAdicionalSchema = z.object({
  nombre: z.string(),
  precio: z.string(),
  descripcion: z.string(),
});

export const uploadRentaSchema = z.object({
  titulo: z.string()
    .trim()
    .min(8, 'El título debe tener al menos 8 caracteres descriptivos.')
    .regex(/[a-zA-ZáéíóúÁÉÍÓÚñÑ]{3,}/, 'El título debe contener palabras válidas.'),
  descripcion: z.string()
    .trim()
    .min(20, 'La descripción debe tener al menos 20 caracteres detallando el inmueble.'),
  precio: z.string()
    .trim()
    .refine((value) => {
      const precio = parseFloat(value);
      return value !== '' && !Number.isNaN(precio) && precio >= 500 && precio <= 100000;
    }, 'Ingresa un precio mensual válido entre $500 y $100,000 MXN.'),
  ubicacion: z.string(),
  servicios: z.array(z.string()),
  reglas: z.array(z.string()),
  medios: z.array(mediaSchema)
    .min(1, 'Sube al menos 1 foto o video del inmueble (máximo 6).'),
  estado: z.enum(['pendiente', 'publicado']),
  tipoInmueble: z.string().min(1, 'Selecciona el tipo de inmueble.'),
  latitud: z.string(),
  longitud: z.string(),
  horariosVisita: z.array(horarioVisitaSchema)
    .min(1, 'Selecciona al menos un día disponible para visitas.')
    .refine(
      (horarios) => horarios.every((horario) => horario.horas.length > 0),
      'Asigna al menos una hora disponible a cada día seleccionado.',
    ),
  cuartosAdicionales: z.array(cuartoAdicionalSchema),
});

export type UploadRentaFormValues = z.infer<typeof uploadRentaSchema>;
export type Media = z.infer<typeof mediaSchema>;
export type HorarioVisita = z.infer<typeof horarioVisitaSchema>;
export type CuartoAdicional = z.infer<typeof cuartoAdicionalSchema>;

export const uploadRentaDefaultValues: UploadRentaFormValues = {
  titulo: '',
  descripcion: '',
  precio: '',
  ubicacion: '',
  servicios: [],
  reglas: [],
  medios: [],
  estado: 'pendiente',
  tipoInmueble: '',
  latitud: '19.721869',
  longitud: '-101.185483',
  horariosVisita: [],
  cuartosAdicionales: [],
};

export const getUploadRentaDefaultValues = (): UploadRentaFormValues => ({
  ...uploadRentaDefaultValues,
  servicios: [],
  reglas: [],
  medios: [],
  horariosVisita: [],
  cuartosAdicionales: [],
});
