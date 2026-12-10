import { Elysia, t } from "elysia";
import { db } from "../db";
import { MercadoPagoConfig, Payment, Customer, CustomerCard } from "mercadopago";
import { emitToUser } from "../ws-server";
import { authPlugin } from "../middlewares/auth";

// Inicializar cliente de MP (se usa una variable de entorno para el token)
const client = new MercadoPagoConfig({
  accessToken:
    process.env.MP_ACCESS_TOKEN ||
    "TEST-0000000000000000-000000-00000000000000000000000000000000-000000000",
});
const paymentClient = new Payment(client);
const customerClient = new Customer(client);
const customerCardClient = new CustomerCard(client);

async function processMercadoPagoRentalPayment(body: any, user: any, set: any) {
  let customerId =
    user.mp_customer_id && !String(user.mp_customer_id).startsWith("sim_")
      ? user.mp_customer_id
      : null;

  // Si el usuario quiere guardar la tarjeta, creamos/usamos un customer en Mercado Pago
  if (body.saveCard) {
    if (!customerId) {
      const newCustomer = await customerClient.create({
        body: {
          email: user.email,
          first_name: user.nombre,
          last_name: user.apellidos,
        },
      });
      customerId = newCustomer.id || null;
      await db.usuario.update({
        where: { id_usuario: user.id_usuario },
        data: { mp_customer_id: customerId },
      });
    }

    // Guardar la tarjeta ANTES del pago (el token aún no se ha consumido)
    if (customerId && body.token) {
      try {
        await customerCardClient.create({
          customerId,
          body: { token: body.token },
        });
        console.log(`✅ [MercadoPago] Tarjeta guardada para customer ${customerId}`);
      } catch (e: any) {
        console.log("Aviso al guardar tarjeta en MP (puede que ya exista):", e?.message || e);
      }
    }
  }

  const idInmueble = body.id_inmueble;
  if (!idInmueble) {
    set.status = 400;
    return { error: "Falta id_inmueble" };
  }

  const inmueble = await db.inmueble.findUnique({
    where: { id_inmueble: idInmueble },
    include: { arrendador: true },
  });

  if (!inmueble) {
    set.status = 404;
    return { error: "Inmueble no encontrado" };
  }

  const montoRenta = Number(inmueble.precio_mensual);
  if (isNaN(montoRenta) || montoRenta <= 0) {
    set.status = 400;
    return { error: "Precio del inmueble inválido" };
  }

  const comision = Math.round(montoRenta * 0.02 * 100) / 100; // 2% redondeado a centavos
  const montoArrendador = montoRenta - comision;

  const hasValidLandlordToken =
    !!inmueble.arrendador.mp_access_token &&
    !inmueble.arrendador.mp_access_token.startsWith("SIM_");

  const activePaymentClient = hasValidLandlordToken
    ? new Payment(new MercadoPagoConfig({ accessToken: inmueble.arrendador.mp_access_token! }))
    : paymentClient;

  const paymentData: any = {
    body: {
      transaction_amount: montoRenta,
      description: `Pago de Renta: ${inmueble.titulo}`,
      payment_method_id: body.payment_method_id,
      payer: {
        email: user.email,
      },
      installments: body.installments || 1,
      token: body.token,
      ...(hasValidLandlordToken ? { application_fee: comision } : {}),
    },
  };

  if (body.issuer_id && body.issuer_id !== "sim_issuer") {
    paymentData.body.issuer_id = body.issuer_id;
  }

  const result = await activePaymentClient.create(paymentData);
  console.log(
    `✅ [MercadoPago] Pago procesado: ID=${result.id} | Estado=${result.status} | Monto=$${montoRenta} | Comisión=$${comision}`
  );

  if (result.status === "rejected") {
    set.status = 400;
    return { error: "El pago fue rechazado por Mercado Pago", detail: result.status_detail };
  }

  // Crear la transacción en la base de datos
  await db.transaccion.create({
    data: {
      monto: montoRenta,
      estado: result.status || "pending",
      payment_id: result.id?.toString(),
      descripcion: `Pago de Renta: ${inmueble.titulo}`,
      id_usuario: user.id_usuario,
      id_inmueble: inmueble.id_inmueble,
      id_receptor: inmueble.id_arrendador,
      comision_plataforma: comision,
      estado_pago_arrendador: result.status === "approved" ? "TRANSFERIDO" : "PENDIENTE",
    },
  });

  // Actualizar el inmueble: marcar como OCUPADO y asociar al estudiante
  const fechaInicio = new Date();
  const fechaFin = new Date(fechaInicio);
  fechaFin.setMonth(fechaFin.getMonth() + 1);

  await db.inmueble.update({
    where: { id_inmueble: inmueble.id_inmueble },
    data: {
      estado: "OCUPADO",
      id_estudiante: user.id_usuario,
      id_estudiante_autorizado: user.id_usuario,
      fecha_inicio_renta: fechaInicio,
      fecha_fin_renta: fechaFin,
    },
  });

  // Notificar al arrendador en BD y WebSocket
  try {
    await db.notificacion.create({
      data: {
        usuario_id: inmueble.id_arrendador,
        titulo: "¡Renta Pagada!",
        mensaje: `${user.nombre} ${user.apellidos} ha pagado la renta de ${inmueble.titulo}. Ya tienes $${montoArrendador.toFixed(2)} MXN en tu cuenta de Mercado Pago.`,
        tipo: "renta_confirmada",
        remitente_nombre: `${user.nombre} ${user.apellidos}`,
        remitente_id: user.id_usuario,
        visto: false,
        relacionado_a: inmueble.id_inmueble.toString(),
      },
    });

    emitToUser(inmueble.id_arrendador, "renta_confirmada", {
      inmuebleId: inmueble.id_inmueble,
      estudianteNombre: `${user.nombre} ${user.apellidos}`,
      mensaje: `${user.nombre} ${user.apellidos} ha pagado la renta de ${inmueble.titulo}`,
    });
  } catch (err) {
    console.error("Error al notificar al arrendador:", err);
  }

  // Notificar al estudiante vía WebSocket para actualizar HomeScreen
  emitToUser(user.id_usuario, "renta_confirmada_estudiante", {
    inmuebleId: inmueble.id_inmueble,
    mensaje: `Tu pago de renta para ${inmueble.titulo} ha sido procesado exitosamente.`,
  });

  return {
    status: result.status,
    id: result.id,
    message: "Pago de renta procesado exitosamente",
    payout_status: result.status === "approved" ? "TRANSFERIDO" : "PENDIENTE",
  };
}

export const paymentRoutes = new Elysia({ prefix: "/payments" })
  .post("/webhook", async ({ body, set }) => {
    try {
      console.log("Webhook recibido:", body);
      const action = (body as any)?.action || (body as any)?.type;
      const dataId = (body as any)?.data?.id;

      if ((action === "payment.created" || action === "payment.updated") && dataId) {
        const paymentInfo = await paymentClient.get({ id: dataId });

        if (paymentInfo && paymentInfo.status) {
          await db.transaccion.updateMany({
            where: { payment_id: dataId.toString() },
            data: { estado: paymentInfo.status },
          });
          console.log(`Transacción ${dataId} actualizada a ${paymentInfo.status}`);
        }
      }
      return { received: true };
    } catch (e) {
      console.error("Error procesando webhook:", e);
      set.status = 500;
      return { error: "Webhook failed" };
    }
  })
  .use(authPlugin)
  .derive(({ authenticatedUser, set }) => {
    if (
      authenticatedUser &&
      typeof authenticatedUser === "object" &&
      "error" in (authenticatedUser as any)
    ) {
      set.status = 401;
      throw new Error((authenticatedUser as any).error);
    }
    return { user: authenticatedUser! };
  })
  .post(
    "/process",
    async ({ body, user, set }) => {
      try {
        return await processMercadoPagoRentalPayment(body, user, set);
      } catch (error: any) {
        console.error("Error procesando pago con Mercado Pago:", error);
        set.status = 500;
        return { error: "Error interno al procesar el pago", details: error.message };
      }
    },
    {
      body: t.Object({
        token: t.String(),
        payment_method_id: t.String(),
        issuer_id: t.Optional(t.String()),
        id_inmueble: t.Number(),
        installments: t.Optional(t.Number()),
        saveCard: t.Optional(t.Boolean()),
      }),
    }
  )
  .get("/cards", async ({ user }) => {
    try {
      if (!user.mp_customer_id || String(user.mp_customer_id).startsWith("sim_")) {
        return { cards: [] };
      }
      const cards = await customerCardClient.list({ customerId: user.mp_customer_id });
      return { cards: cards || [] };
    } catch (error) {
      console.error("Error obteniendo tarjetas de MP:", error);
      return { cards: [] };
    }
  })
  .delete("/cards/:cardId", async ({ params: { cardId }, user, set }) => {
    try {
      if (!user.mp_customer_id || String(user.mp_customer_id).startsWith("sim_")) {
        set.status = 400;
        return { error: "No tienes tarjetas guardadas" };
      }
      await customerCardClient.remove({
        customerId: user.mp_customer_id,
        cardId: cardId,
      });
      return { message: "Tarjeta eliminada correctamente" };
    } catch (error) {
      console.error("Error eliminando tarjeta de MP:", error);
      set.status = 500;
      return { error: "No se pudo eliminar la tarjeta" };
    }
  })
  .get("/history", async ({ query, user, set }) => {
    try {
      if (user.rol !== "ARRENDADOR") {
        set.status = 403;
        return { error: "Solo los arrendadores tienen historial de ingresos" };
      }
      const paginationRequested = query.page !== undefined || query.limit !== undefined;
      const pageNumber = Math.max(1, parseInt(query.page ?? "1", 10) || 1);
      const pageSize = Math.min(50, Math.max(1, parseInt(query.limit ?? "10", 10) || 10));
      const total = paginationRequested
        ? await db.transaccion.count({ where: { id_receptor: user.id_usuario } })
        : 0;

      const transacciones = await db.transaccion.findMany({
        where: { id_receptor: user.id_usuario },
        orderBy: { fecha_creacion: "desc" },
        include: {
          inmueble: { select: { titulo: true } },
          usuario: { select: { nombre: true, apellidos: true } },
        },
        ...(paginationRequested
          ? { skip: (pageNumber - 1) * pageSize, take: pageSize }
          : {}),
      });

      if (!paginationRequested) {
        return { transacciones };
      }

      const hasMore = pageNumber * pageSize < total;
      return {
        transacciones,
        page: pageNumber,
        limit: pageSize,
        total,
        hasMore,
        nextPage: hasMore ? pageNumber + 1 : null,
      };
    } catch (error) {
      console.error("Error obteniendo historial de pagos:", error);
      set.status = 500;
      return { error: "No se pudo obtener el historial" };
    }
  }, {
    query: t.Object({
      page: t.Optional(t.String()),
      limit: t.Optional(t.String()),
    }),
  })
  .post(
    "/process-renta",
    async ({ body, user, set }) => {
      try {
        return await processMercadoPagoRentalPayment(body, user, set);
      } catch (error: any) {
        console.error("Error procesando pago de renta con Mercado Pago:", error);
        set.status = 500;
        return { error: "Error interno al procesar el pago de renta", details: error.message };
      }
    },
    {
      body: t.Object({
        id_inmueble: t.Number(),
        token: t.String(),
        payment_method_id: t.String(),
        issuer_id: t.Optional(t.String()),
        installments: t.Optional(t.Number()),
        saveCard: t.Optional(t.Boolean()),
      }),
    }
  );
