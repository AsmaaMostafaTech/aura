import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { io, type Socket } from 'socket.io-client';
import type { Order } from '@shared/types';
import { useToast } from '@/components/ui/Toast';

/**
 * Socket.io singleton for the back office. Same origin as the page (the Vite
 * dev server proxies `/socket.io`). Imported only by the admin chunk, so the
 * storefront never opens this connection.
 */
export const socket: Socket = io({ autoConnect: true });

/** Server payloads are an `Order`; older builds may wrap it as `{ order }`. */
function asOrder(payload: unknown): Order | null {
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as Partial<Order> & { order?: Order };
  const order = 'order' in p && p.order ? p.order : (p as Order);
  return order && typeof order === 'object' ? order : null;
}

export interface AdminLiveState {
  /** Orders received since the bell was last cleared. */
  newOrders: Order[];
  /** True while the socket is connected. */
  connected: boolean;
  clearNewOrders: () => void;
}

export const AdminLiveContext = createContext<AdminLiveState>({ newOrders: [], connected: false, clearNewOrders: () => undefined });

export const useAdminLiveContext = () => useContext(AdminLiveContext);

/**
 * Listens to `order:created` / `order:updated`, invalidates every `['admin', …]`
 * query and toasts "New order AU-…". Mounted once in the layout; consumers read
 * the bell state through `AdminLiveContext`.
 */
export function useAdminLive(): AdminLiveState {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [newOrders, setNewOrders] = useState<Order[]>([]);
  const [connected, setConnected] = useState(socket.connected);
  // StrictMode double-invokes effects; keep per-event dedupe state outside React.
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

    const onCreated = (payload: unknown) => {
      const order = asOrder(payload);
      if (!order) return;
      if (seen.current.has(`c:${order.id}`)) return;
      seen.current.add(`c:${order.id}`);
      setNewOrders((list) => (list.some((o) => o.id === order.id) ? list : [...list, order]));
      void invalidate();
      toast({
        title: `New order ${order.number}`,
        description: `${order.items.reduce((n, i) => n + i.quantity, 0)} item${order.items.length === 1 ? '' : 's'} · $${(order.total / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
        kind: 'info',
        duration: 6000,
        action: { label: 'View order', onClick: () => navigate(`/admin/orders/${order.id}`) },
      });
    };

    const onUpdated = (payload: unknown) => {
      const order = asOrder(payload);
      if (order && seen.current.has(`c:${order.id}`) === false) seen.current.add(`c:${order.id}`);
      void invalidate();
    };

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('order:created', onCreated);
    socket.on('order:updated', onUpdated);
    if (socket.disconnected && !socket.active) socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('order:created', onCreated);
      socket.off('order:updated', onUpdated);
    };
  }, [queryClient, toast, navigate]);

  const clearNewOrders = useCallback(() => setNewOrders([]), []);

  return useMemo(() => ({ newOrders, connected, clearNewOrders }), [newOrders, connected, clearNewOrders]);
}
