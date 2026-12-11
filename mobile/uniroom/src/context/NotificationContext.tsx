import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../query/keys';
import { obtenerNoLeidas } from '../services/api';

interface NotificationContextType {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const loadSession = async () => {
      const [token, storedUserId] = await Promise.all([
        AsyncStorage.getItem('token'),
        AsyncStorage.getItem('userId'),
      ]);
      if (token && storedUserId) setUserId(storedUserId);
    };
    void loadSession();
  }, []);

  const unreadQuery = useQuery({
    queryKey: queryKeys.notificaciones.unread(userId ?? 'anonimo'),
    queryFn: async () => {
      const notifs = await obtenerNoLeidas(userId as string);
      return notifs.filter((n: any) => !n.visto).length;
    },
    enabled: Boolean(userId),
    staleTime: 0,
  });

  const unreadCount = unreadQuery.data ?? 0;

  const refreshUnreadCount = useCallback(async () => {
    if (!userId) return;
    await queryClient.refetchQueries({
      queryKey: queryKeys.notificaciones.unread(userId),
      type: 'active',
    });
  }, [queryClient, userId]);

  return (
    <NotificationContext.Provider value={{ unreadCount, refreshUnreadCount }}>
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
