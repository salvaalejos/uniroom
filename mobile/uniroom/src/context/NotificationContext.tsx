import React, { createContext, useState, useContext, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../query/keys';
import { obtenerNoLeidas } from '../services/api';

interface NotificationContextType {
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  refreshUnreadCount: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [unreadCount, setUnreadCount] = useState(0);
  const queryClient = useQueryClient();

  const refreshUnreadCount = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      const userId = await AsyncStorage.getItem('userId');

      if (!token || !userId) return;

      const notifs = await queryClient.fetchQuery({
        queryKey: queryKeys.notificaciones.unread(userId),
        queryFn: () => obtenerNoLeidas(userId),
        staleTime: 0,
      });

      setUnreadCount(notifs.filter((n: any) => !n.visto).length);
    } catch (error) {
      console.error("Error refreshing unread count:", error);
    }
  }, [queryClient]);

  return (
    <NotificationContext.Provider value={{ unreadCount, setUnreadCount, refreshUnreadCount }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
