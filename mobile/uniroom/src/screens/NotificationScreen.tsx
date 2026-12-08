import { palette } from '../theme/palette';
import React, { useState, useEffect, useRef } from "react";
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';
import { 
  View, Text, FlatList, StyleSheet, TouchableOpacity, Modal, SafeAreaView, TextInput, Alert, ScrollView, RefreshControl, Image, Platform, ActivityIndicator
} from "react-native";
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { socketService } from '../services/websocketService';
import { obtenerMisCitas, actualizarEstadoCita, marcarCitaRealizada, decisionRenta, crearCalificacionEstudiante, obtenerPerfil, cancelarCita } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNotifications } from '../context/NotificationContext';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL as BACKEND_URL } from '../config';
import { Notificacion, ContactoType } from '../types/notifications';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export default function NotificationScreen() {
  const navigation = useNavigation<any>();
  // --- ESTADOS ---
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [notificacionSeleccionada, setNotificacionSeleccionada] = useState<Notificacion | null>(null);
  const { refreshUnreadCount } = useNotifications();
  const { colors, isDark } = useTheme();
  const queryClient = useQueryClient();
  
  const [userId, setUserId] = useState<string>("");
  const [userRole, setUserRole] = useState<"estudiante" | "anfitrion">("estudiante");

  const [modalVisible, setModalVisible] = useState(false);
  const [modalFormularioVisible, setModalFormularioVisible] = useState(false);
  const [nuevoTitulo, setNuevoTitulo] = useState("");
  const [nuevoMensaje, setNuevoMensaje] = useState("");
  const [contactos, setContactos] = useState<ContactoType[]>([]);
  const [destinatarioSeleccionado, setDestinatarioSeleccionado] = useState<string | null>(null);

  // Nuevos estados para calificación de estudiante
  const [modalCalificarEstudianteVisible, setModalCalificarEstudianteVisible] = useState(false);
  const [estudianteACalificar, setEstudianteACalificar] = useState<{ id: string; nombre: string } | null>(null);
  const [ratingEstudiante, setRatingEstudiante] = useState(0);
  const [comentarioEstudiante, setComentarioEstudiante] = useState("");
  const [enviandoCalificacion, setEnviandoCalificacion] = useState(false);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [ratingEstudianteMap, setRatingEstudianteMap] = useState<Record<string, number>>({});

  // Ref para acceder al userRole actual dentro de los listeners
  const userRoleRef = useRef(userRole);
  useEffect(() => { userRoleRef.current = userRole; }, [userRole]);
  const userIdRef = useRef(userId);
  useEffect(() => { userIdRef.current = userId; }, [userId]);

  const [citasOcultas, setCitasOcultas] = useState<string[]>([]);
  const [citasLeidas, setCitasLeidas] = useState<string[]>([]);

  // Notificaciones con TanStack Query
  const notifsQuery = useQuery({
    queryKey: ['notificaciones', userId],
    queryFn: async () => {
      const token = await AsyncStorage.getItem('token');
      const respuesta = await fetch(`${BACKEND_URL}/api/notificaciones/${userId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!respuesta.ok) throw new Error("Error al cargar notificaciones");
      const datos = await respuesta.json();
      const formateadas: Notificacion[] = datos.map((notif: any) => {
        const d = new Date(notif.fecha_creacion);
        const nombreFinal = notif.remitente
          ? `${notif.remitente.nombre} ${notif.remitente.apellidos}`
          : notif.remitente_nombre;
        return {
          id: notif.id.toString(),
          tipo: notif.tipo || 'mensaje',
          titulo: notif.titulo,
          mensaje: notif.mensaje,
          leida: notif.visto,
          remitente: nombreFinal,
          remitenteFoto: notif.remitente?.foto,
          fecha: `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`,
          relacionado_a: notif.relacionado_a,
          datosExtra: { ...notif, estado: notif.estado_cita }
        };
      });
      return formateadas;
    },
    enabled: !!userId,
  });

  useEffect(() => {
    if (notifsQuery.data) {
      setNotificaciones(notifsQuery.data);
    }
  }, [notifsQuery.data]);

  // --- INICIALIZACIÓN Y WEBSOCKETS ---
  useEffect(() => {
    const init = async () => {
      const token = await AsyncStorage.getItem('token');
      if (!token) return;

      const ocultas = await AsyncStorage.getItem('citas_ocultas');
      if (ocultas) setCitasOcultas(JSON.parse(ocultas));
      const leidas = await AsyncStorage.getItem('citas_leidas');
      if (leidas) setCitasLeidas(JSON.parse(leidas));
      
      const payload = JSON.parse(atob(token.split('.')[1]));
      const id = payload.sub || payload.id_usuario; 
      const rol = payload.rol === 'ESTUDIANTE' ? 'estudiante' : 'anfitrion';
      
      setUserId(id);
      setUserRole(rol);
      
      socketService.connect(id, rol);
      await cargarContactosReales(id);
    };

    init();

    // Listeners existentes
    socketService.on('mensaje_nuevo', (data) => {
      const d = new Date(data.fecha || new Date());
      const nuevaNotif: Notificacion = {
        id: data.id.toString(),
        tipo: data.tipo || 'REPORTE',
        titulo: data.titulo,
        mensaje: data.mensaje,
        leida: false,
        remitente: data.remitente_nombre,
        remitenteFoto: data.remitente_foto,
        fecha: `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`,
        datosExtra: data,
      };
      setNotificaciones(prev => [nuevaNotif, ...prev]);
      refreshUnreadCount();
    });

    socketService.on('solicitud_cita', (data) => {
      if (userRoleRef.current === 'anfitrion') {
        const d = new Date(data.fecha || new Date());
        const nuevaNotif: Notificacion = {
          id: data.id.toString(),
          tipo: 'solicitud_cita',
          titulo: 'Nueva solicitud de visita',
          mensaje: data.mensaje,
          leida: false,
          remitente: data.estudianteNombre,
          remitenteFoto: data.remitenteFoto,
          fecha: `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`,
          relacionado_a: data.id_cita || data.id, 
          datosExtra: data,
        };
        setNotificaciones(prev => [nuevaNotif, ...prev]);
        refreshUnreadCount();
      }
    });

    socketService.on('respuesta_cita', (data) => {
      if (userRoleRef.current === 'estudiante') {
        const d = new Date(data.fecha || new Date());
        const nuevaNotif: Notificacion = {
          id: data.id.toString(),
          tipo: 'respuesta_cita',
          titulo: data.aceptada ? 'Cita aceptada' : 'Cita rechazada',
          mensaje: data.mensaje,
          leida: false,
          remitente: data.anfitrionNombre,
          remitenteFoto: data.remitenteFoto,
          fecha: `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`,
          relacionado_a: data.id_cita || data.id, 
          datosExtra: data,
        };
        setNotificaciones(prev => [nuevaNotif, ...prev]);
        refreshUnreadCount();
      }
    });

    // Listener para decisión de renta pendiente (anfitrión)
    socketService.on('decision_renta_pendiente', (data) => {
      if (userRoleRef.current === 'anfitrion') {
        const d = new Date(data.fecha || new Date());
        const nuevaNotif: Notificacion = {
          id: data.id.toString(),
          tipo: 'decision_renta_pendiente',
          titulo: 'Decisión de renta requerida',
          mensaje: data.mensaje,
          leida: false,
          remitente: 'Sistema UniRoom',
          remitenteFoto: data.remitenteFoto,
          fecha: `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`,
          relacionado_a: data.id_cita || data.id, 
          datosExtra: data,
        };
        setNotificaciones(prev => [nuevaNotif, ...prev]);
        refreshUnreadCount();
      }
    });

    // Listener para decisión de renta (estudiante)
    socketService.on('decision_renta', (data) => {
      if (userRoleRef.current === 'estudiante') {
        const d = new Date(data.fecha || new Date());
        const nuevaNotif: Notificacion = {
          id: data.id.toString(),
          tipo: 'decision_renta',
          titulo: data.aceptada ? '¡Renta aprobada!' : 'Renta rechazada',
          mensaje: data.mensaje,
          leida: false,
          remitente: data.anfitrionNombre,
          remitenteFoto: data.remitenteFoto,
          fecha: `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`,
          relacionado_a: data.id_cita || data.id, 
          datosExtra: data,
        };
        setNotificaciones(prev => [nuevaNotif, ...prev]);
        refreshUnreadCount();
      }
    });

    socketService.on('renta_confirmada_estudiante', (data) => {
      if (userRoleRef.current === 'estudiante' && userIdRef.current) {
        cargarContactosReales(userIdRef.current);
      }
    });

    // Listener para calificar estudiante (arrendador)
    socketService.on('calificar_estudiante', (data) => {
      if (userRoleRef.current === 'anfitrion') {
        const nuevaNotif: Notificacion = {
          id: `calif_${data.estudianteId}`,
          tipo: 'calificar_estudiante',
          titulo: 'Califica al estudiante',
          mensaje: data.mensaje,
          leida: false,
          remitente: data.estudianteNombre,
          fecha: new Date().toLocaleString(),
          datosExtra: data,
          relacionado_a: data.estudianteId,
        };
        setNotificaciones(prev => [nuevaNotif, ...prev]);
        refreshUnreadCount();
        
        // Cargar rating del estudiante
        cargarRatingEstudiante(data.estudianteId);
      }
    });

    return () => {
      socketService.off('mensaje_nuevo');
      socketService.off('solicitud_cita');
      socketService.off('respuesta_cita');
      socketService.off('decision_renta_pendiente');
      socketService.off('decision_renta');
      socketService.off('calificar_estudiante');
    };
  }, []);

  // --- FUNCIONES DE CARGA DE DATOS ---
  const cargarContactosReales = async (idActual: string) => {
    try {
      const token = await AsyncStorage.getItem('token');
      const respuesta = await fetch(`${BACKEND_URL}/api/notificaciones/contactos/${idActual}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (respuesta.ok) {
        const datos = await respuesta.json();
        setContactos(datos);
      }
    } catch (error) {
      console.error("Error al cargar contactos reales:", error);
    }
  };

  const cargarTodo = async () => {
    await notifsQuery.refetch();
  };

  const onRefresh = async () => {
    if (userId) {
      await cargarTodo();
      await cargarContactosReales(userId);
      await refreshUnreadCount();
    }
  };

  // Cargar rating de estudiante
  const cargarRatingEstudiante = async (idEstudiante: string) => {
    try {
      const response = await obtenerPerfil(idEstudiante);
      if (response && response.rating) {
        setRatingEstudianteMap(prev => ({ ...prev, [idEstudiante]: response.rating }));
      }
    } catch (error) {
      console.error("Error cargando rating de estudiante:", error);
    }
  };

  // --- INTERACCIONES ---
  const abrirDetalle = async (item: Notificacion) => {
    setNotificacionSeleccionada(item);
    setModalVisible(true);

    if (!item.leida) {
      setNotificaciones(prev => prev.map(n => n.id === item.id ? { ...n, leida: true } : n));
      
      // Si es una cita, guardar estado de lectura localmente
      if (item.datosExtra?.id_cita) {
        const listaLeidasActualizada = [...new Set([...citasLeidas, item.id])];
        setCitasLeidas(listaLeidasActualizada);
        AsyncStorage.setItem('citas_leidas', JSON.stringify(listaLeidasActualizada));
      }

      refreshUnreadCount();
      try {
        const token = await AsyncStorage.getItem('token');
        await fetch(`${BACKEND_URL}/api/notificaciones/${item.id}/visto`, { 
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
      } catch (e) { /* Ignorar si es una cita local */ }
    }

    // Si es notificación para calificar estudiante, cargar datos
    if (item.tipo === 'calificar_estudiante' && item.relacionado_a) {
      setEstudianteACalificar({ 
        id: item.relacionado_a, 
        nombre: item.remitente 
      });
      cargarRatingEstudiante(item.relacionado_a);
    }
  };

  const handleCalificarEstudiante = async () => {
    if (!estudianteACalificar || ratingEstudiante === 0) {
      Alert.alert("Error", "Por favor selecciona una calificación");
      return;
    }

    setEnviandoCalificacion(true);
    try {
      await crearCalificacionEstudiante({
        id_estudiante: estudianteACalificar.id,
        calificacion: ratingEstudiante,
        comentario: comentarioEstudiante || undefined,
      });
      Alert.alert("Éxito", "Has calificado al estudiante correctamente");
      setModalCalificarEstudianteVisible(false);
      setEstudianteACalificar(null);
      setRatingEstudiante(0);
      setComentarioEstudiante("");

      if (userId) await cargarTodo();
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setEnviandoCalificacion(false);
    }
  };

  const responderSolicitud = async (notif: Notificacion, aceptar: boolean, motivoRechazo?: string) => {
    const citaId = notif.relacionado_a || notif.datosExtra?.id_cita || notif.id;
    if (!citaId || procesandoAccion) return;

    setProcesandoAccion(true);
    try {
      const nuevoEstado = aceptar ? 'ACEPTADA' : 'RECHAZADA';
      await actualizarEstadoCita(citaId, nuevoEstado, motivoRechazo);
      Alert.alert(aceptar ? 'Cita aceptada' : 'Cita rechazada', 'Se ha notificado al solicitante.');
      setModalVisible(false);
      if(userId) await cargarTodo();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setProcesandoAccion(false);
    }
  };

  // Cancelar cita pendiente (estudiante)
  const handleCancelarCitaEstudiante = (notif: Notificacion) => {
    const citaId = notif.relacionado_a || notif.datosExtra?.id_cita;
    if (!citaId || procesandoAccion) return;

    Alert.alert(
      '¿Cancelar solicitud de cita?',
      'Tu solicitud de visita aún está pendiente de aprobación o rechazo por el arrendador. ¿Deseas cancelarla?',
      [
        { text: 'Conservar cita', style: 'cancel' },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: async () => {
            setProcesandoAccion(true);
            try {
              await cancelarCita(citaId);
              Alert.alert('Solicitud cancelada', 'Tu solicitud de cita pendiente ha sido cancelada.');
              setModalVisible(false);
              queryClient.invalidateQueries({ queryKey: ['inmueblesMapa'] });
              if (notif.datosExtra?.propiedadId) {
                queryClient.invalidateQueries({ queryKey: ['permisoRenta', notif.datosExtra.propiedadId] });
              }
              if (userId) await cargarTodo();
            } catch (error: any) {
              Alert.alert('Error', error.message || 'No se pudo cancelar la solicitud');
            } finally {
              setProcesandoAccion(false);
            }
          },
        },
      ]
    );
  };

  // Marcar cita como realizada
  const marcarRealizada = async (notif: Notificacion) => {
    const citaId = notif.relacionado_a || notif.datosExtra?.id_cita || notif.id;
    if (!citaId || procesandoAccion) return;

    setProcesandoAccion(true);
    try {
      await marcarCitaRealizada(citaId);
      Alert.alert('Visita registrada', 'Ahora puedes decidir si autorizas al estudiante para rentar.');
      setModalVisible(false);
      if(userId) await cargarTodo();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setProcesandoAccion(false);
    }
  };

  // Decisión de renta (aprobar/rechazar)
  const responderDecisionRenta = async (notif: Notificacion, aprobar: boolean) => {
    const citaId = notif.relacionado_a || notif.datosExtra?.id_cita || notif.id;
    if (!citaId || procesandoAccion) return;

    setProcesandoAccion(true);
    try {
      await decisionRenta(citaId, aprobar ? 'APROBAR' : 'RECHAZAR');
      Alert.alert(
        aprobar ? 'Renta aprobada' : 'Renta rechazada',
        aprobar
          ? `Has autorizado a ${notif.datosExtra?.estudianteNombre || 'el estudiante'} para rentar ${notif.datosExtra?.propiedadTitulo || 'tu propiedad'}.`
          : `Has rechazado la renta.`
      );
      setModalVisible(false);
      if(userId) await cargarTodo();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setProcesandoAccion(false);
    }
  };

  const enviarReporte = async () => {
    if (userRole === 'estudiante' && contactos.length === 0) {
      Alert.alert("Acceso Restringido", "Solo puedes enviar reportes si tienes una renta activa con un arrendador.");
      return;
    }

    if (!destinatarioSeleccionado || nuevoTitulo.trim() === "" || nuevoMensaje.trim() === "") {
      Alert.alert("Campos incompletos", "Por favor completa todos los campos del reporte.");
      return;
    }
    
    try {
      const token = await AsyncStorage.getItem('token');
      const userName = await AsyncStorage.getItem('userName') || "Usuario";

      const respuesta = await fetch(`${BACKEND_URL}/api/notificaciones`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          usuario_id: destinatarioSeleccionado,
          titulo: nuevoTitulo,
          mensaje: nuevoMensaje,
          tipo: "REPORTE",
          remitente_nombre: userName,
        }),
      });
      
      if (respuesta.ok) {
        const notifCreada = await respuesta.json();
        
        // Notificar en tiempo real vía WebSocket
        socketService.emit('enviar_mensaje', {
          id: notifCreada.id,
          usuario_id: destinatarioSeleccionado,
          destinatario_id: destinatarioSeleccionado,
          titulo: nuevoTitulo,
          mensaje: nuevoMensaje,
          remitente_nombre: userName,
          tipo: "REPORTE"
        });

        Alert.alert("¡Enviado!", "Tu mensaje ha sido enviado exitosamente.");
        setNuevoTitulo(""); setNuevoMensaje(""); setDestinatarioSeleccionado(null);
        setModalFormularioVisible(false);
        if(userId) cargarTodo();
      }
    } catch (error) {
      Alert.alert("Error de conexión", "No se pudo conectar con el servidor.");
    }
  };

  // --- BORRADO ---
  const vaciarBandeja = () => {
    if (Platform.OS === 'web') {
      if (window.confirm("¿Limpiar mensajes leídos? Esta acción es irreversible. Se mantendrán los mensajes no leídos.")) ejecutarBorrado();
    } else {
      Alert.alert(
        "¿Limpiar mensajes leídos?",
        "Esta acción eliminará permanentemente todas las notificaciones que ya has visto. Las notificaciones no leídas se mantendrán en tu bandeja.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Sí, limpiar", style: "destructive", onPress: ejecutarBorrado }
        ],
        { cancelable: true }
      );
    }
  };

  const ejecutarBorrado = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      let currentId = userId || await AsyncStorage.getItem('userId');

      if (!currentId) {
        Alert.alert("Error", "No se pudo identificar al usuario.");
        return;
      }

      // 1. Borrar notificaciones normales en el backend
      const respuesta = await fetch(`${BACKEND_URL}/api/notificaciones/${currentId}/todas`, { 
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      // 2. Ocultar citas finalizadas en el backend de forma persistente
      await fetch(`${BACKEND_URL}/citas/ocultar-todas`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}));
        
        const estadosFinales = ['RENTA_APROBADA', 'RECHAZADA', 'RENTA_RECHAZADA'];
        
        setNotificaciones(prev => prev.filter(n => {
          if (n.datosExtra?.id_cita) {
            return !estadosFinales.includes(n.datosExtra.estado);
          }
          return !n.leida;
        }));

        refreshUnreadCount();
        const cantidad = data.count !== undefined ? data.count : '';
        mostrarTooltip(`¡Bandeja limpia! ${cantidad} eliminados.`);
      }
    } catch (error) { 
      console.error("Error al borrar:", error);
      Alert.alert("Error de conexión", "Revisa tu internet.");
    }
  };

  const borrarIndividual = async (id: string) => {
    try {
      const token = await AsyncStorage.getItem('token');
      const respuesta = await fetch(`${BACKEND_URL}/api/notificaciones/${id}`, { 
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (respuesta.ok) {
        setNotificaciones(prev => prev.filter(n => n.id !== id));
      }
    } catch (error) { console.error(error); }
  };

  const [tooltip, setTooltip] = useState({ visible: false, message: "" });

  const mostrarTooltip = (mensaje: string) => {
    setTooltip({ visible: true, message: mensaje });
    setTimeout(() => setTooltip({ visible: false, message: "" }), 2000);
  };

  const marcarTodoVisto = async () => {
    try {
      let currentId = userId;
      const token = await AsyncStorage.getItem('token');
      
      if (!currentId && token) {
        const parts = token.split('.');
        if (parts.length === 3) {
           const savedUserId = await AsyncStorage.getItem('userId');
           if (savedUserId) {
             currentId = savedUserId;
           }
        }
      }

      if (!currentId) {
        Alert.alert("Error", "No se pudo identificar al usuario.");
        return;
      }

      const respuesta = await fetch(`${BACKEND_URL}/api/notificaciones/marcar-todo-leido/${currentId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const contentType = respuesta.headers.get("content-type");
      if (respuesta.ok) {
        const data = await respuesta.json().catch(() => ({}));

        setNotificaciones(prev => prev.map(n => ({ ...n, leida: true })));

        const idsCitasActuales = notificaciones
          .filter(n => n.datosExtra?.id_cita)
          .map(n => n.id);

        if (idsCitasActuales.length > 0) {
          const listaLeidasActualizada = [...new Set([...citasLeidas, ...idsCitasActuales])];
          setCitasLeidas(listaLeidasActualizada);
          await AsyncStorage.setItem('citas_leidas', JSON.stringify(listaLeidasActualizada));
        }

        refreshUnreadCount();
        const cantidad = data.count !== undefined ? data.count : '';
        mostrarTooltip(`¡Hecho! ${cantidad} marcados.`);
      } else {
        let mensajeError = `Error (${respuesta.status})`;
        if (contentType && contentType.includes("application/json")) {
           const errorData = await respuesta.json();
           mensajeError = errorData.error || mensajeError;
        }
        Alert.alert("Error", mensajeError);
      }
    } catch (error) {
      console.error("Error al marcar todo como visto:", error);
      Alert.alert("Error de conexión", "Asegúrate de tener internet.");
    }
  };

  // --- RENDERIZADOS ---
  const renderLeftActions = (id: string) => (
    <TouchableOpacity style={styles.contenedorEliminarSwipe} onPress={() => borrarIndividual(id)}>
      <Ionicons name="trash" size={28} color="white" />
      <Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}>Borrar</Text>
    </TouchableOpacity>
  );

  const renderNotificacion = ({ item }: { item: Notificacion }) => {
    const idEstudiante = 
      item.tipo === 'solicitud_cita' ? item.datosExtra?.estudianteId :
      item.tipo === 'decision_renta_pendiente' ? item.datosExtra?.estudianteId :
      item.tipo === 'calificar_estudiante' ? item.relacionado_a : null;

    const rating = idEstudiante ? ratingEstudianteMap[idEstudiante] || 0 : 0;
    const fotoUrl = item.remitenteFoto ? `${BACKEND_URL}${item.remitenteFoto}` : null;

    return (
      <Swipeable renderLeftActions={() => renderLeftActions(item.id)} friction={2} rightThreshold={40}>
        <TouchableOpacity 
          style={[
            styles.tarjeta, 
            { backgroundColor: colors.cardBackground, borderBottomColor: colors.border },
            !item.leida && [styles.tarjetaNoLeida, { backgroundColor: isDark ? palette.gray900 : palette.infoSoft, borderLeftColor: colors.buttonMain }]
          ]}
          onPress={() => abrirDetalle(item)}
        >
          <View style={styles.encabezadoTarjeta}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
               {fotoUrl ? (
                 <Image source={{ uri: fotoUrl }} style={styles.avatarMiniatura} />
               ) : (
                 <View style={[styles.avatarMiniatura, { backgroundColor: colors.buttonMain, justifyContent: 'center', alignItems: 'center' }]}>
                   <Text style={{ color: palette.white, fontSize: 10, fontWeight: 'bold' }}>{item.remitente.charAt(0)}</Text>
                 </View>
               )}
               <Text style={[styles.titulo, { color: colors.textPrimary }, !item.leida && styles.textoNegrita]} numberOfLines={1}>{item.titulo}</Text>
            </View>
            <Text style={[styles.fecha, { color: colors.textSecondary }]}>{item.fecha}</Text>
          </View>
          <View style={styles.remitenteRow}>
            <Text style={[styles.remitenteLista, { color: colors.textSecondary }]}>{item.remitente}</Text>
            {rating > 0 && (
              <View style={[styles.ratingBadgeLista, { backgroundColor: isDark ? palette.darkWarningSurface : palette.warningSoft }]}>
                <Ionicons name="star" size={12} color={palette.gold} />
                <Text style={[styles.ratingTextLista, { color: isDark ? palette.gold : palette.warning }]}>{rating.toFixed(1)}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.mensajeResumen, { color: colors.textSecondary }]} numberOfLines={1}>{item.mensaje}</Text>
        </TouchableOpacity>
      </Swipeable>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={[styles.contenedor, { backgroundColor: colors.background }]}>
        {/* ENCABEZADO */}
        <View style={styles.contenedorEncabezado}>
          <Text style={[styles.encabezadoPrincipal, { color: colors.textPrimary }]}>Bandeja de Entrada</Text>
          <View style={styles.iconosEncabezado}>
            <TouchableOpacity 
              onPress={marcarTodoVisto}
              onLongPress={() => mostrarTooltip("Marcar todo como leído")}
              style={styles.botonIconoHeader}
            >
              <Ionicons name="eye-outline" size={28} color={colors.buttonMain} />
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={vaciarBandeja}
              onLongPress={() => mostrarTooltip("Limpiar mensajes leídos")}
              style={styles.botonIconoHeader}
            >
              <Image source={require('../../assets/borrarnotificaciones.png')} resizeMode="contain" style={[styles.imagenBorrar, { tintColor: colors.buttonMain }]} /> 
            </TouchableOpacity>
          </View>
        </View>

        {/* TOOLTIP FLOTANTE */}
        {tooltip.visible && (
          <View style={[styles.contenedorTooltip, { backgroundColor: isDark ? palette.gray700 : palette.overlayStrong }]}>
            <Text style={styles.textoTooltip}>{tooltip.message}</Text>
          </View>
        )}
      
        {/* LISTA */}
        <FlatList
          data={notificaciones}
          keyExtractor={(item, index) => item.id ? item.id.toString() : index.toString()}
          renderItem={renderNotificacion}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={notifsQuery.isFetching} onRefresh={onRefresh} colors={[colors.buttonMain]} />}
          ListEmptyComponent={<Text style={{textAlign: 'center', marginTop: 50, color: colors.textSecondary}}>No hay notificaciones aún.</Text>}
        />

        {/* BOTÓN FLOTANTE NUEVO REPORTE */}
        <TouchableOpacity style={[styles.botonFlotanteCircular, { backgroundColor: colors.buttonMain }]} onPress={() => setModalFormularioVisible(true)}>
          <Ionicons name="add" size={28} color="white" /> 
        </TouchableOpacity>

        {/* ================= MODAL 1: DETALLE ================= */}
        <Modal animationType="slide" transparent={false} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
          {notificacionSeleccionada && (
            <SafeAreaView style={[styles.contenedorModal, { backgroundColor: colors.background }]}>
              <View style={[styles.barraSuperiorModal, { borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Text style={[styles.botonCerrar, { color: colors.buttonMain }]}>← Regresar</Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.contenidoDetalle}>
                <Text style={[styles.tituloModal, { color: colors.textPrimary }]}>{notificacionSeleccionada.titulo}</Text>
                <View style={styles.infoRemitente}>
                  {notificacionSeleccionada.remitenteFoto ? (
                    <Image 
                      source={{ uri: `${BACKEND_URL}${notificacionSeleccionada.remitenteFoto}` }} 
                      style={styles.avatarCircular} 
                    />
                  ) : (
                    <View style={[styles.avatarCircular, { backgroundColor: colors.buttonMain }]}>
                      <Text style={styles.letraAvatar}>{notificacionSeleccionada.remitente.charAt(0)}</Text>
                    </View>
                  )}
                  <View>
                    <Text style={[styles.nombreRemitente, { color: colors.textPrimary }]}>{notificacionSeleccionada.remitente}</Text>
                    <Text style={[styles.fechaModal, { color: colors.textSecondary }]}>{notificacionSeleccionada.fecha}</Text>
                  </View>
                </View>
                <View style={[styles.separador, { backgroundColor: colors.border }]} />
                <Text style={[styles.mensajeCompleto, { color: colors.textPrimary }]}>{notificacionSeleccionada.mensaje}</Text>

                {/* BOTONES ANFITRIÓN — Aceptar/Rechazar cita */}
                {userRole === 'anfitrion' && notificacionSeleccionada.tipo === 'solicitud_cita' && (!notificacionSeleccionada.datosExtra?.estado || notificacionSeleccionada.datosExtra?.estado === 'PENDIENTE') && (
                  <View style={styles.botonesRespuesta}>
                    <TouchableOpacity 
                      style={[styles.botonAceptar, procesandoAccion && { opacity: 0.7 }]} 
                      onPress={() => responderSolicitud(notificacionSeleccionada, true)}
                      disabled={procesandoAccion}
                    >
                      {procesandoAccion ? <ActivityIndicator color={palette.white} /> : <Text style={styles.textoBotonAceptar}>Aceptar</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.botonRechazar, procesandoAccion && { opacity: 0.7 }]} 
                      onPress={() => {
                        if (Platform.OS === 'ios') {
                          Alert.prompt(
                            'Motivo de rechazo', 
                            'Escribe el motivo del rechazo (opcional):', 
                            (motivo) => responderSolicitud(notificacionSeleccionada, false, motivo)
                          );
                        } else {
                          Alert.alert(
                            'Rechazar Cita',
                            '¿Estás seguro de que deseas rechazar esta solicitud de visita?',
                            [
                              { text: 'Cancelar', style: 'cancel' },
                              { text: 'Rechazar', style: 'destructive', onPress: () => responderSolicitud(notificacionSeleccionada, false) }
                            ]
                          );
                        }
                      }}
                      disabled={procesandoAccion}
                    >
                      <Text style={styles.textoBotonRechazar}>Rechazar</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* BOTONES ANFITRIÓN — Marcar como realizada (cuando cita está ACEPTADA) */}
                {userRole === 'anfitrion' && notificacionSeleccionada.datosExtra?.estado === 'ACEPTADA' && (
                  <View style={styles.botonesRespuesta}>
                    <TouchableOpacity 
                      style={[styles.botonRentar, { backgroundColor: colors.buttonMain }, procesandoAccion && { opacity: 0.7 }]} 
                      onPress={() => marcarRealizada(notificacionSeleccionada)}
                      disabled={procesandoAccion}
                    >
                      {procesandoAccion ? <ActivityIndicator color={palette.white} /> : <Text style={styles.textoBotonRentar}>Marcar visita realizada</Text>}
                    </TouchableOpacity>
                  </View>
                )}

                {/* BOTONES ANFITRIÓN — Decisión de renta (cuando es decision_renta_pendiente o estado REALIZADA) */}
                {userRole === 'anfitrion' && (notificacionSeleccionada.tipo === 'decision_renta_pendiente' || notificacionSeleccionada.datosExtra?.estado === 'REALIZADA') && (
                  <View style={styles.botonesRespuesta}>
                    <TouchableOpacity 
                      style={[styles.botonAceptar, procesandoAccion && { opacity: 0.7 }]} 
                      onPress={() => responderDecisionRenta(notificacionSeleccionada, true)}
                      disabled={procesandoAccion}
                    >
                      {procesandoAccion ? <ActivityIndicator color={palette.white} /> : <Text style={styles.textoBotonAceptar}>Aceptar Renta</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.botonRechazar, procesandoAccion && { opacity: 0.7 }]} 
                      onPress={() => responderDecisionRenta(notificacionSeleccionada, false)}
                      disabled={procesandoAccion}
                    >
                      <Text style={styles.textoBotonRechazar}>Cancelar Renta</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* BOTÓN ESTUDIANTE — Cancelar solicitud de cita pendiente */}
                {userRole === 'estudiante' && notificacionSeleccionada.tipo === 'solicitud_cita' && (!notificacionSeleccionada.datosExtra?.estado || notificacionSeleccionada.datosExtra?.estado === 'PENDIENTE') && (
                  <View style={styles.botonesRespuesta}>
                    <TouchableOpacity
                      style={[styles.botonRechazar, procesandoAccion && { opacity: 0.7 }]}
                      onPress={() => handleCancelarCitaEstudiante(notificacionSeleccionada)}
                      disabled={procesandoAccion}
                    >
                      {procesandoAccion ? (
                        <ActivityIndicator color={palette.white} />
                      ) : (
                        <Text style={styles.textoBotonRechazar}>Cancelar solicitud de cita</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {/* BOTONES ESTUDIANTE — Al ver notificación de renta aprobada, navegar al inmueble */}
                {userRole === 'estudiante' && notificacionSeleccionada.tipo === 'decision_renta' && (notificacionSeleccionada.datosExtra?.aceptada || notificacionSeleccionada.datosExtra?.estado === 'RENTA_APROBADA') && (
                  <View style={styles.botonesRespuesta}>
                    <TouchableOpacity
                      style={[styles.botonRentar, { backgroundColor: colors.buttonMain }]}
                      onPress={async () => {
                        setModalVisible(false);
                        const inmuebleId = notificacionSeleccionada.datosExtra?.propiedadId;
                        if (inmuebleId) {
                          try {
                            const token = await AsyncStorage.getItem('token');
                            const resp = await fetch(`${BACKEND_URL}/inmuebles/${inmuebleId}`, {
                              headers: { 'Authorization': `Bearer ${token}` }
                            });
                            const inmueble = await resp.json();
                            navigation.navigate("InmuebleScreen", { inmueble, token });
                          } catch {
                            Alert.alert("Info", "Ve al mapa y selecciona el inmueble para rentarlo.");
                          }
                        }
                      }}
                    >
                      <Text style={styles.textoBotonRentar}>Ir a Rentar</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* BOTÓN ANFITRIÓN — Calificar estudiante (cuando es calificar_estudiante) */}
                {userRole === 'anfitrion' && notificacionSeleccionada.tipo === 'calificar_estudiante' && (
                  <View style={styles.botonesRespuesta}>
                    <TouchableOpacity 
                      style={[styles.botonRentar, { backgroundColor: colors.buttonMain }]}
                      onPress={() => {
                        setEstudianteACalificar({ 
                          id: notificacionSeleccionada.relacionado_a || '', 
                          nombre: notificacionSeleccionada.remitente 
                        });
                        setModalCalificarEstudianteVisible(true);
                      }}
                    >
                      <Ionicons name="star" size={20} color={palette.white} />
                      <Text style={styles.textoBotonRentar}>Calificar Estudiante</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </SafeAreaView>
          )}
        </Modal>

        {/* ================= MODAL 2: FORMULARIO ================= */}
        <Modal animationType="fade" transparent={true} visible={modalFormularioVisible} onRequestClose={() => setModalFormularioVisible(false)}>
          <View style={styles.fondoOscuroModal}>
            <View style={[styles.tarjetaFormulario, { backgroundColor: colors.cardBackground }]}>
              <Text style={[styles.tituloFormulario, { color: colors.textPrimary }]}>Nuevo Reporte</Text>
             
              <Text style={[styles.labelInput, { color: colors.textPrimary }]}>Para:</Text>
              <View style={styles.contenedorScrollChips}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {contactos.map((contacto) => (
                    <TouchableOpacity
                      key={contacto.id_usuario}
                      style={[
                        styles.chipContacto, 
                        { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
                        destinatarioSeleccionado === contacto.id_usuario && [styles.chipSeleccionado, { backgroundColor: colors.buttonMain, borderColor: colors.buttonMain }]
                      ]}
                      onPress={() => setDestinatarioSeleccionado(contacto.id_usuario)}
                    >
                      <Text style={[
                        styles.textoChip, 
                        { color: colors.textSecondary },
                        destinatarioSeleccionado === contacto.id_usuario && styles.textoChipSeleccionado
                      ]}>
                        {contacto.nombre}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              
              <Text style={[styles.labelInput, { color: colors.textPrimary }]}>Asunto</Text>
              <TextInput 
                style={[styles.inputTexto, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border, color: colors.textPrimary }]} 
                placeholder="Ej. Problema con el internet" 
                placeholderTextColor={colors.textSecondary}
                value={nuevoTitulo} 
                onChangeText={setNuevoTitulo} 
              />
              
              <Text style={[styles.labelInput, { color: colors.textPrimary }]}>Mensaje</Text>
              <TextInput 
                style={[styles.inputTexto, styles.inputMultilinea, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border, color: colors.textPrimary }]} 
                placeholder="Describe los detalles aquí..." 
                placeholderTextColor={colors.textSecondary}
                multiline={true} 
                numberOfLines={4} 
                textAlignVertical="top" 
                value={nuevoMensaje} 
                onChangeText={setNuevoMensaje} 
              />
              
              <View style={styles.contenedorBotonesForm}>
                <TouchableOpacity style={[styles.botonCancelar, { backgroundColor: isDark ? palette.gray700 : palette.gray100 }]} onPress={() => { setModalFormularioVisible(false); setDestinatarioSeleccionado(null); }}>
                  <Text style={[styles.textoBotonCancelar, { color: colors.textSecondary }]}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.botonEnviar, { backgroundColor: colors.buttonMain }]} onPress={enviarReporte}>
                  <Text style={styles.textoBotonEnviar}>Enviar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ================= MODAL 3: CALIFICAR ESTUDIANTE ================= */}
        <Modal visible={modalCalificarEstudianteVisible} transparent animationType="fade">
          <View style={styles.ratingOverlay}>
            <View style={[styles.ratingCard, { backgroundColor: colors.cardBackground }]}>
              <TouchableOpacity
                style={styles.ratingSkipBtn}
                onPress={() => {
                  setModalCalificarEstudianteVisible(false);
                  setEstudianteACalificar(null);
                  setRatingEstudiante(0);
                  setComentarioEstudiante("");
                }}
              >
                <Text style={[styles.ratingSkipBtnText, { color: colors.buttonMain }]}>Cerrar</Text>
              </TouchableOpacity>

              <Text style={[styles.ratingTitle, { color: colors.textPrimary }]}>
                Calificar a {estudianteACalificar?.nombre || "Estudiante"}
              </Text>

              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => setRatingEstudiante(star)}>
                    <Ionicons
                      name={star <= ratingEstudiante ? "star" : "star-outline"}
                      size={40}
                      color={star <= ratingEstudiante ? palette.warningStrong : palette.gray300}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={[styles.ratingInput, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border, color: colors.textPrimary }]}
                placeholder="Comentario sobre el estudiante (opcional)"
                placeholderTextColor={colors.textSecondary}
                value={comentarioEstudiante}
                onChangeText={setComentarioEstudiante}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={[styles.ratingSubmitBtn, { backgroundColor: colors.buttonMain }, enviandoCalificacion && { opacity: 0.7 }]}
                onPress={handleCalificarEstudiante}
                disabled={enviandoCalificacion}
              >
                {enviandoCalificacion ? (
                  <ActivityIndicator color={palette.white} />
                ) : (
                  <Text style={styles.ratingSubmitBtnText}>Enviar Calificación</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, paddingHorizontal: 16, paddingTop: 40 },
  encabezadoPrincipal: { fontSize: 25, fontWeight: "bold", marginBottom: 16 },
  tarjeta: { padding: 14, borderRadius: 8, marginBottom: 10, borderBottomWidth: 1 },
  tarjetaNoLeida: { borderLeftWidth: 3 },
  encabezadoTarjeta: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  titulo: { fontSize: 16, flex: 1, paddingRight: 8 },
  textoNegrita: { fontWeight: "600" },
  fecha: { fontSize: 12, marginLeft: 8 },
  avatarMiniatura: { width: 24, height: 24, borderRadius: 12, marginRight: 8 },
  remitenteLista: { fontSize: 14, marginTop: 2 },
  remitenteRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  ratingBadgeLista: { flexDirection: "row", alignItems: "center", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, gap: 2 },
  ratingTextLista: { fontSize: 12, fontWeight: "bold" },
  mensajeResumen: { fontSize: 14, marginTop: 6 },
  botonFlotanteCircular: { position: 'absolute', bottom: 90, right: 20, padding: 16, borderRadius: 30, elevation: 4, shadowColor: palette.black, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 2, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  contenedorEncabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginTop: 6, marginBottom: 10 },
  iconosEncabezado: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  botonIconoHeader: { padding: 4 },
  imagenBorrar: { width: 30, height: 30 },
  contenedorTooltip: {
    position: 'absolute',
    top: 85,
    right: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    zIndex: 100,
  },
  textoTooltip: {
    color: palette.white,
    fontSize: 12,
    fontWeight: '600',
  },
  contenedorEliminarSwipe: { backgroundColor: palette.error, justifyContent: 'center', alignItems: 'center', width: 80, height: '90%', marginTop: 5, borderRadius: 10, marginLeft: 10 },
  contenedorModal: { flex: 1 },
  barraSuperiorModal: { padding: 16, borderBottomWidth: 1 },
  botonCerrar: { fontSize: 16, fontWeight: "bold" },
  contenidoDetalle: { padding: 20 },
  tituloModal: { fontSize: 22, fontWeight: "bold", marginBottom: 16 },
  infoRemitente: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  avatarCircular: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center", marginRight: 12 },
  letraAvatar: { color: palette.white, fontSize: 18, fontWeight: "bold" },
  nombreRemitente: { fontSize: 16, fontWeight: "bold" },
  fechaModal: { fontSize: 13 },
  separador: { height: 1, marginBottom: 16 },
  mensajeCompleto: { fontSize: 16, lineHeight: 24 },
  fondoOscuroModal: { flex: 1, backgroundColor: palette.overlay, justifyContent: "center", alignItems: "center", padding: 16 },
  tarjetaFormulario: { width: "100%", borderRadius: 12, padding: 20 },
  tituloFormulario: { fontSize: 20, fontWeight: "bold", marginBottom: 20, textAlign: "center" },
  labelInput: { fontSize: 15, fontWeight: "bold", marginBottom: 6 },
  inputTexto: { borderWidth: 1, borderRadius: 6, padding: 10, fontSize: 16, marginBottom: 16 },
  inputMultilinea: { minHeight: 120 },
  contenedorBotonesForm: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  botonCancelar: { flex: 1, padding: 14, borderRadius: 6, marginRight: 8, alignItems: "center" },
  textoBotonCancelar: { fontSize: 16, fontWeight: "bold" },
  botonEnviar: { flex: 1, padding: 14, borderRadius: 6, marginLeft: 8, alignItems: "center" },
  textoBotonEnviar: { fontSize: 16, color: palette.white, fontWeight: "bold" },
  contenedorScrollChips: { height: 40, marginBottom: 16 },
  chipContacto: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginRight: 8, borderWidth: 1, justifyContent: "center" },
  chipSeleccionado: { },
  textoChip: { fontSize: 14 },
  textoChipSeleccionado: { color: palette.white, fontWeight: "bold" },
  botonesRespuesta: { flexDirection: "row", justifyContent: "space-around", marginTop: 24, flexWrap: "wrap", gap: 12 },
  botonAceptar: { backgroundColor: palette.success, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 30 },
  textoBotonAceptar: { color: palette.white, fontWeight: "bold" },
  botonRechazar: { backgroundColor: palette.errorStrong, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 30 },
  textoBotonRechazar: { color: palette.white, fontWeight: "bold" },
  botonRentar: { 
    paddingVertical: 12, 
    paddingHorizontal: 32, 
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  textoBotonRentar: { color: palette.white, fontWeight: "bold" },
  ratingOverlay: {
    flex: 1,
    backgroundColor: palette.overlay,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  ratingCard: {
    borderRadius: 20,
    padding: 24,
    width: "90%",
    alignItems: "center",
    gap: 16,
  },
  ratingSkipBtn: {
    position: "absolute",
    top: 16,
    right: 16,
  },
  ratingSkipBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  ratingTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  starsRow: {
    flexDirection: "row",
    gap: 10,
  },
  ratingInput: {
    borderRadius: 12,
    padding: 14,
    width: "100%",
    minHeight: 90,
    fontSize: 14,
    borderWidth: 1,
  },
  ratingSubmitBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  ratingSubmitBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: palette.white,
  },
});
