import mapboxgl from "mapbox-gl";
import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "../context/ThemeContext";

mapboxgl.accessToken = process.env.EXPO_PUBLIC_MAPBOX_TOKEN as string;

export default function MapScreen() {
    const { colors } = useTheme();
    const mapContainer = useRef<HTMLDivElement>(null);
    const mapRef = useRef<mapboxgl.Map | null>(null);
    const shouldReduceMotion = useReducedMotion();

    useEffect(() => {
        const link = document.createElement('link');
        link.href = 'https://api.mapbox.com/mapbox-gl-js/v2.15.0/mapbox-gl.css';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
    }, []);

    useEffect(() => {
        if (!mapContainer.current) return;

        const map = new mapboxgl.Map({
            container: mapContainer.current,
            style: "mapbox://styles/mapbox/streets-v11",
            center: [-101.186311, 19.723090],
            zoom: 13,
        });
        mapRef.current = map;

        return () => map.remove();
    }, []);

    const recenterCampus = () => {
        mapRef.current?.flyTo({
            center: [-101.185483, 19.721869],
            zoom: 14.5,
            essential: true,
            duration: shouldReduceMotion ? 0 : 900,
        });
    };

    return (
        <div
            style={{
                position: "relative",
                width: "100%",
                height: "100vh",
                fontFamily: "'Poppins', system-ui, sans-serif",
            }}
        >
            <motion.header
                role="banner"
                aria-label="Barra superior del mapa UniRoomie"
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                    shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 220, damping: 22 }
                }
                style={{
                    position: "absolute",
                    top: 16,
                    left: 16,
                    right: 16,
                    zIndex: 10,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: colors.cardBackground,
                    color: colors.textPrimary,
                    padding: "12px 18px",
                    borderRadius: 18,
                    boxShadow: `0 8px 24px ${colors.shadow}`,
                    border: `1px solid ${colors.border}`,
                }}
            >
                <div>
                    <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: colors.textPrimary }}>
                        UniRoomie
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: 12, color: colors.textSecondary, fontWeight: 600 }}>
                        Morelia, Mich. · Zona ITM
                    </p>
                </div>

                <motion.button
                    type="button"
                    onClick={recenterCampus}
                    aria-label="Centrar mapa en el campus ITM"
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    style={{
                        backgroundColor: colors.buttonMain,
                        color: colors.buttonText,
                        border: "none",
                        borderRadius: 12,
                        padding: "8px 14px",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                    }}
                >
                    Ir al Campus ITM
                </motion.button>
            </motion.header>

            <div
                ref={mapContainer}
                style={{
                    width: "100%",
                    height: "100vh",
                }}
            />
        </div>
    );
}
