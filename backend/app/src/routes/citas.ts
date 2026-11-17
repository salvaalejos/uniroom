import { Elysia, t } from "elysia";
import { db } from "../db";
import jwt from "@elysiajs/jwt";
import { emitToUser } from "../ws-server";

import { authPlugin } from "../middlewares/auth";

export const citasRoutes = new Elysia({ prefix: "/citas" })
  .use(authPlugin)
  .derive(({ authenticatedUser, set }) => {
    if (authenticatedUser && (typeof authenticatedUser === "object" && "error" in (authenticatedUser as any))) {
      set.status = 401;
      throw new Error((authenticatedUser as any).error);
    }
    return { user: authenticatedUser! };
  })
  // 1. Solicitar cita (estudiante)
  .post(
    "/solicitar",
    async ({ body, user, set }) => {
      if (user.rol !== "ESTUDIANTE") {
        set.status = 403;
        return { error: "Solo estudiantes pueden solicitar citas" };
      }
      const { id_inmueble, fecha_hora } = body;
      const inmueble = await db.inmueble.findUnique({
        where: { id_inmueble },
        include: { arrendador: true },
      });
      if (!inmueble) {
        set.status = 404;
        return { error: "Propiedad no encontrada" };
      }

      // Validar que el estudiante no tenga ya una cita pendiente o activa para este inmueble
      const citaExistente = await db.cita.findFirst({
        where: {
          id_inmueble: inmueble.id_inmueble,
          id_estudiante: user.id_usuario,
          estado: {
            in: ["PENDIENTE", "ACEPTADA", "REAGENDADA", "REALIZADA"],
          },
        },
        orderBy: { creado_en: "desc" },
      });

      if (citaExistente) {
        set.status = 400;
        if (citaExistente.estado === "PENDIENTE") {
          return {
            error: "Ya tienes una solicitud de cita pendiente de aprobar o rechazar para este inmueble.",
          };
        }
        if (citaExistente.estado === "ACEPTADA" || citaExistente.estado === "REAGENDADA") {
          return {
            error: "Ya tienes una cita aprobada y programada para este inmueble.",
          };
        }
        return {
          error: "Ya realizaste una visita a este inmueble y está pendiente la decisión del arrendador.",
        };
      }

      const fecha = new Date(fecha_hora);
      if (isNaN(fecha.getTime())) {
        set.status = 400;
        return { error: "Fecha inválida" };
      }
      const nuevaCita = await db.cita.create({
        data: {
          fecha_hora: fecha,
          estado: "PENDIENTE",
          id_inmueble: inmueble.id_inmueble,
          id_estudiante: user.id_usuario,
          id_anfitrion: inmueble.id_arrendador,
        },
        include: {
          inmueble: { select: { titulo: true } },
          estudiante: { select: { nombre: true, apellidos: true } },
          anfitrion: { select: { nombre: true, apellidos: true } },
        },
      });
      // Crear notificación en BD para el anfitrión
      const notif = await db.notificacion.create({
        data: {
          usuario_id: nuevaCita.id_anfitrion,
          titulo: "Nueva solicitud de visita",
          mensaje: `${nuevaCita.estudiante.nombre} ${nuevaCita.estudiante.apellidos} quiere visitar tu propiedad ${nuevaCita.inmueble.titulo} el ${nuevaCita.fecha_hora.toLocaleString()}`,
          tipo: "solicitud_cita",
          remitente_nombre: `${nuevaCita.estudiante.nombre} ${nuevaCita.estudiante.apellidos}`,
          remitente_id: user.id_usuario,
          visto: false,
          relacionado_a: nuevaCita.id_cita,
        },
      });

      // Crear registro de solicitud en la bandeja del estudiante para que pueda consultarla o cancelarla mientras siga PENDIENTE
      await db.notificacion.create({
        data: {
          usuario_id: nuevaCita.id_estudiante,
          titulo: "Solicitud de visita enviada",
          mensaje: `Solicitaste visitar ${nuevaCita.inmueble.titulo} el ${nuevaCita.fecha_hora.toLocaleString()}. Estado: Pendiente de aprobación del arrendador.`,
          tipo: "solicitud_cita",
          remitente_nombre: `${nuevaCita.anfitrion.nombre} ${nuevaCita.anfitrion.apellidos}`,
          remitente_id: nuevaCita.id_anfitrion,
          visto: true,
          relacionado_a: nuevaCita.id_cita,
        },
      });

      // Notificar al anfitrión vía WebSocket con el ID de la notificación real
      emitToUser(nuevaCita.id_anfitrion, "solicitud_cita", {
        id: notif.id,
        id_cita: nuevaCita.id_cita,
        estado: nuevaCita.estado,
        propiedadId: nuevaCita.id_inmueble,
        propiedadTitulo: nuevaCita.inmueble.titulo,
        estudianteId: nuevaCita.id_estudiante,
        estudianteNombre: `${nuevaCita.estudiante.nombre} ${nuevaCita.estudiante.apellidos}`,
        remitenteFoto: user.foto,
        anfitrionId: nuevaCita.id_anfitrion,
        fecha: notif.fecha_creacion.toISOString(),
        mensaje: notif.mensaje,
      });

      set.status = 201;
      return nuevaCita;
    },
    {
      body: t.Object({
        id_inmueble: t.Number(),
        fecha_hora: t.String(),
      }),
    }
  )
  // 2. Obtener mis citas (Filtrando las ocultas)
  .get("/mis-citas", async ({ user }) => {
    if (user.rol === "ESTUDIANTE") {
      return await db.cita.findMany({
        where: {
          id_estudiante: user.id_usuario,
          visto_estudiante: false,
        },
        include: {
          inmueble: true,
          anfitrion: { select: { nombre: true, apellidos: true, numero_contacto: true } },
        },
        orderBy: { fecha_hora: "asc" },
      });
    } else {
      return await db.cita.findMany({
        where: {
          id_anfitrion: user.id_usuario,
          visto_anfitrion: false,
        },
        include: {
          inmueble: true,
          estudiante: { select: { nombre: true, apellidos: true, numero_contacto: true } },
        },
        orderBy: { fecha_hora: "asc" },
      });
    }
  })
  // 3. Actualizar estado de una cita (solo anfitrión)
  .patch(
    "/:id/estado",
    async ({ params: { id }, body, user, set }) => {
      const citaPrevia = await db.cita.findUnique({ where: { id_cita: id } });
      if (!citaPrevia) {
        set.status = 404;
        return { error: "Cita no encontrada" };
      }
      if (citaPrevia.id_anfitrion !== user.id_usuario) {
        set.status = 403;
        return { error: "No eres el anfitrión de esta propiedad" };
      }

      const { estado, motivo_rechazo, nueva_fecha_hora } = body;

      try {
        const citaActualizada = await db.cita.update({
          where: {
            id_cita: id,
            estado: "PENDIENTE",
          },
          data: {
            estado,
            motivo_rechazo: motivo_rechazo || null,
            fecha_hora: nueva_fecha_hora ? new Date(nueva_fecha_hora) : citaPrevia.fecha_hora,
          },
          include: { estudiante: true, inmueble: true },
        });

        const notifEstudiante = await db.notificacion.create({
          data: {
            usuario_id: citaActualizada.id_estudiante,
            titulo: estado === "ACEPTADA" ? "Cita aceptada" : estado === "RECHAZADA" ? "Cita rechazada" : "Cita reagendada",
            mensaje:
              estado === "ACEPTADA"
                ? `Tu solicitud para visitar ${citaActualizada.inmueble.titulo} ha sido ACEPTADA. Fecha: ${citaActualizada.fecha_hora.toLocaleString()}`
                : estado === "RECHAZADA"
                ? `Tu solicitud para visitar ${citaActualizada.inmueble.titulo} fue RECHAZADA. Motivo: ${motivo_rechazo || "No especificado"}.`
                : `Tu cita para ${citaActualizada.inmueble.titulo} ha sido reagendada. Nueva fecha: ${citaActualizada.fecha_hora.toLocaleString()}`,
            tipo: "respuesta_cita",
            remitente_nombre: `${user.nombre} ${user.apellidos}`,
            remitente_id: user.id_usuario,
            visto: false,
            relacionado_a: citaActualizada.id_cita,
          },
        });

        await db.notificacion.create({
          data: {
            usuario_id: user.id_usuario,
            titulo: estado === "ACEPTADA" ? "Cita aceptada" : estado === "RECHAZADA" ? "Cita rechazada" : "Cita reagendada",
            mensaje:
              estado === "ACEPTADA"
                ? `Has aceptado la visita de ${citaActualizada.estudiante.nombre} a ${citaActualizada.inmueble.titulo}.`
                : `Has rechazado la visita de ${citaActualizada.estudiante.nombre}.`,
            tipo: "respuesta_cita",
            remitente_nombre: "Sistema UniRoom",
            visto: true,
            relacionado_a: citaActualizada.id_cita,
          },
        });

        emitToUser(citaActualizada.id_estudiante, "respuesta_cita", {
          id: notifEstudiante.id,
          id_cita: citaActualizada.id_cita,
          estado: citaActualizada.estado,
          aceptada: estado === "ACEPTADA",
          motivo: motivo_rechazo,
          estudianteId: citaActualizada.id_estudiante,
          propiedadId: citaActualizada.id_inmueble,
          propiedadTitulo: citaActualizada.inmueble.titulo,
          anfitrionNombre: `${user.nombre} ${user.apellidos}`,
          remitenteFoto: user.foto,
          fecha: notifEstudiante.fecha_creacion.toISOString(),
          mensaje: notifEstudiante.mensaje,
        });

        return citaActualizada;
      } catch (error) {
        set.status = 400;
        return { error: "Ya has respondido a esta solicitud o la cita ya no es válida" };
      }
    },
    {
      body: t.Object({
        estado: t.Union([
          t.Literal("ACEPTADA"),
          t.Literal("RECHAZADA"),
          t.Literal("REAGENDADA"),
        ]),
        motivo_rechazo: t.Optional(t.String()),
        nueva_fecha_hora: t.Optional(t.String()),
      }),
    }
  )
  // 4. Marcar cita como realizada (solo anfitrión)
  .patch(
    "/:id/realizada",
    async ({ params: { id }, user, set }) => {
      const citaPrevia = await db.cita.findUnique({ where: { id_cita: id } });
      if (!citaPrevia) {
        set.status = 404;
        return { error: "Cita no encontrada" };
      }
      if (citaPrevia.id_anfitrion !== user.id_usuario) {
        set.status = 403;
        return { error: "No eres el anfitrión de esta propiedad" };
      }

      try {
        const citaActualizada = await db.cita.update({
          where: {
            id_cita: id,
            estado: "ACEPTADA",
          },
          data: { estado: "REALIZADA" },
          include: { estudiante: true, inmueble: true },
        });

        const notif = await db.notificacion.create({
          data: {
            usuario_id: citaActualizada.id_anfitrion,
            titulo: "Decisión de renta requerida",
            mensaje: `La visita de ${citaActualizada.estudiante.nombre} ${citaActualizada.estudiante.apellidos} a ${citaActualizada.inmueble.titulo} se realizó. ¿Deseas autorizarlo para rentar?`,
            tipo: "decision_renta",
            remitente_nombre: "Sistema UniRoom",
            visto: false,
            relacionado_a: citaActualizada.id_cita,
          },
        });

        emitToUser(citaActualizada.id_anfitrion, "decision_renta_pendiente", {
          id: notif.id,
          id_cita: citaActualizada.id_cita,
          estado: citaActualizada.estado,
          propiedadId: citaActualizada.id_inmueble,
          propiedadTitulo: citaActualizada.inmueble.titulo,
          estudianteId: citaActualizada.id_estudiante,
          estudianteNombre: `${citaActualizada.estudiante.nombre} ${citaActualizada.estudiante.apellidos}`,
          remitenteFoto: citaActualizada.estudiante.foto,
          anfitrionId: citaActualizada.id_anfitrion,
          fecha: notif.fecha_creacion.toISOString(),
          mensaje: notif.mensaje,
        });

        return citaActualizada;
      } catch (error) {
        set.status = 400;
        return { error: "La cita ya fue marcada como realizada o no está en estado ACEPTADA" };
      }
    }
  )
  // 5. Decisión de renta (solo anfitrión aprueba/rechaza después de la visita)
  .put(
    "/:id/decision-renta",
    async ({ params: { id }, body, user, set }) => {
      const citaPrevia = await db.cita.findUnique({ where: { id_cita: id } });
      if (!citaPrevia) {
        set.status = 404;
        return { error: "Cita no encontrada" };
      }
      if (citaPrevia.id_anfitrion !== user.id_usuario) {
        set.status = 403;
        return { error: "No eres el anfitrión de esta propiedad" };
      }
      const { decision } = body;
      const nuevoEstado = decision === "APROBAR" ? "RENTA_APROBADA" : "RENTA_RECHAZADA";
      const nuevoEstadoRenta = decision === "APROBAR" ? "APROBADO" : "RECHAZADO";

      try {
        const citaActualizada = await db.cita.update({
          where: {
            id_cita: id,
            estado: "REALIZADA",
          },
          data: {
            estado: nuevoEstado,
            estado_renta: nuevoEstadoRenta,
          },
          include: { estudiante: true, inmueble: true },
        });

        if (decision === "APROBAR") {
          await db.inmueble.update({
            where: { id_inmueble: citaActualizada.id_inmueble },
            data: { id_estudiante_autorizado: citaActualizada.id_estudiante },
          });
        } else {
          await db.inmueble.update({
            where: { id_inmueble: citaActualizada.id_inmueble },
            data: { id_estudiante_autorizado: null },
          });
        }

        const notif = await db.notificacion.create({
          data: {
            usuario_id: citaActualizada.id_estudiante,
            titulo: decision === "APROBAR" ? "¡Renta aprobada!" : "Renta rechazada",
            mensaje:
              decision === "APROBAR"
                ? `El arrendador ${user.nombre} ${user.apellidos} te ha autorizado para rentar ${citaActualizada.inmueble.titulo}. ¡Procede al pago para confirmar tu renta!`
                : `El arrendador ${user.nombre} ${user.apellidos} ha decidido no autorizarte para rentar ${citaActualizada.inmueble.titulo}.`,
            tipo: "decision_renta",
            remitente_nombre: `${user.nombre} ${user.apellidos}`,
            remitente_id: user.id_usuario,
            visto: false,
            relacionado_a: citaActualizada.id_cita,
          },
        });

        emitToUser(citaActualizada.id_estudiante, "decision_renta", {
          id: notif.id,
          id_cita: citaActualizada.id_cita,
          estado: citaActualizada.estado,
          aceptada: decision === "APROBAR",
          propiedadId: citaActualizada.id_inmueble,
          propiedadTitulo: citaActualizada.inmueble.titulo,
          anfitrionNombre: `${user.nombre} ${user.apellidos}`,
          remitenteFoto: user.foto,
          fecha: notif.fecha_creacion.toISOString(),
          mensaje: notif.mensaje,
        });

        return citaActualizada;
      } catch (error) {
        set.status = 400;
        return { error: "Ya has respondido a esta solicitud o la cita no es válida para esta acción" };
      }
    },
    {
      body: t.Object({
        decision: t.Union([
          t.Literal("APROBAR"),
          t.Literal("RECHAZAR"),
        ]),
      }),
    }
  )
  // 6. Ocultar cita para un usuario
  .patch(
    "/:id/ocultar",
    async ({ params: { id }, user, set }) => {
      const cita = await db.cita.findUnique({
        where: { id_cita: id },
      });

      if (!cita) {
        set.status = 404;
        return { error: "Cita no encontrada" };
      }

      const esEstudiante = cita.id_estudiante === user.id_usuario;
      const esAnfitrion = cita.id_anfitrion === user.id_usuario;

      if (!esEstudiante && !esAnfitrion) {
        set.status = 403;
        return { error: "No autorizado" };
      }

      const updateData: any = {};
      if (esEstudiante) updateData.visto_estudiante = true;
      if (esAnfitrion) updateData.visto_anfitrion = true;

      await db.cita.update({
        where: { id_cita: id },
        data: updateData,
      });

      return { success: true };
    }
  )
  // 7. Ocultar todas las citas finalizadas de un usuario
  .patch(
    "/ocultar-todas",
    async ({ user }) => {
      const estadosFinales = ["RENTA_APROBADA", "RECHAZADA", "RENTA_RECHAZADA"];

      // Ocultar como estudiante
      await db.cita.updateMany({
        where: {
          id_estudiante: user.id_usuario,
          estado: { in: estadosFinales as any },
        },
        data: { visto_estudiante: true },
      });

      // Ocultar como anfitrión
      await db.cita.updateMany({
        where: {
          id_anfitrion: user.id_usuario,
          estado: { in: estadosFinales as any },
        },
        data: { visto_anfitrion: true },
      });

      return { success: true };
    }
  )
  // 8. Cancelar una cita pendiente (solo el estudiante que la solicitó)
  .delete(
    "/:id/cancelar",
    async ({ params: { id }, user, set }) => {
      const cita = await db.cita.findUnique({
        where: { id_cita: id },
        include: {
          inmueble: { select: { titulo: true } },
          estudiante: { select: { nombre: true, apellidos: true } },
        },
      });

      if (!cita) {
        set.status = 404;
        return { error: "Cita no encontrada" };
      }

      if (cita.id_estudiante !== user.id_usuario) {
        set.status = 403;
        return { error: "No tienes permiso para cancelar esta cita" };
      }

      if (cita.estado !== "PENDIENTE") {
        set.status = 400;
        return {
          error: "Solo puedes cancelar citas que aún estén pendientes de aprobación o rechazo",
        };
      }

      // Eliminar notificación de solicitud pendiente del arrendador para que no pueda aceptarla/rechazarla después
      await db.notificacion.deleteMany({
        where: {
          relacionado_a: cita.id_cita,
          tipo: "solicitud_cita",
        },
      });

      await db.cita.delete({
        where: { id_cita: cita.id_cita },
      });

      // Notificar al arrendador que el estudiante canceló la solicitud
      const notifCancelacion = await db.notificacion.create({
        data: {
          usuario_id: cita.id_anfitrion,
          titulo: "Solicitud de visita cancelada",
          mensaje: `${cita.estudiante.nombre} ${cita.estudiante.apellidos} canceló su solicitud de visita para ${cita.inmueble.titulo}.`,
          tipo: "respuesta_cita",
          remitente_nombre: `${cita.estudiante.nombre} ${cita.estudiante.apellidos}`,
          remitente_id: user.id_usuario,
          visto: false,
        },
      });

      emitToUser(cita.id_anfitrion, "mensaje_nuevo", {
        id: notifCancelacion.id,
        titulo: notifCancelacion.titulo,
        mensaje: notifCancelacion.mensaje,
        tipo: notifCancelacion.tipo,
        remitente_nombre: notifCancelacion.remitente_nombre,
        remitente_foto: user.foto,
        fecha: notifCancelacion.fecha_creacion.toISOString(),
      });

      return {
        success: true,
        message: "Solicitud de cita cancelada correctamente",
        id_cita: cita.id_cita,
      };
    }
  )
  // 9. Cancelar cita pendiente por ID de inmueble (estudiante)
  .delete(
    "/inmueble/:id_inmueble/cancelar",
    async ({ params: { id_inmueble }, user, set }) => {
      const inmuebleIdNum = parseInt(id_inmueble);
      if (isNaN(inmuebleIdNum)) {
        set.status = 400;
        return { error: "ID de inmueble inválido" };
      }

      const cita = await db.cita.findFirst({
        where: {
          id_inmueble: inmuebleIdNum,
          id_estudiante: user.id_usuario,
          estado: "PENDIENTE",
        },
        orderBy: { creado_en: "desc" },
        include: {
          inmueble: { select: { titulo: true } },
          estudiante: { select: { nombre: true, apellidos: true } },
        },
      });

      if (!cita) {
        set.status = 404;
        return {
          error: "No se encontró ninguna solicitud de cita pendiente para este inmueble",
        };
      }

      await db.notificacion.deleteMany({
        where: {
          relacionado_a: cita.id_cita,
          tipo: "solicitud_cita",
        },
      });

      await db.cita.delete({
        where: { id_cita: cita.id_cita },
      });

      const notifCancelacion = await db.notificacion.create({
        data: {
          usuario_id: cita.id_anfitrion,
          titulo: "Solicitud de visita cancelada",
          mensaje: `${cita.estudiante.nombre} ${cita.estudiante.apellidos} canceló su solicitud de visita para ${cita.inmueble.titulo}.`,
          tipo: "respuesta_cita",
          remitente_nombre: `${cita.estudiante.nombre} ${cita.estudiante.apellidos}`,
          remitente_id: user.id_usuario,
          visto: false,
        },
      });

      emitToUser(cita.id_anfitrion, "mensaje_nuevo", {
        id: notifCancelacion.id,
        titulo: notifCancelacion.titulo,
        mensaje: notifCancelacion.mensaje,
        tipo: notifCancelacion.tipo,
        remitente_nombre: notifCancelacion.remitente_nombre,
        remitente_foto: user.foto,
        fecha: notifCancelacion.fecha_creacion.toISOString(),
      });

      return {
        success: true,
        message: "Solicitud de cita cancelada correctamente",
        id_cita: cita.id_cita,
      };
    }
  );
