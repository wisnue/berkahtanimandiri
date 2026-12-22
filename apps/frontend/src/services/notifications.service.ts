import { api } from './api';

export interface NotificationItem {
  id: string;
  type: 'warning' | 'info' | 'danger' | 'success';
  title: string;
  message: string;
  count: number;
  link: string;
}

export interface NotificationsSummary {
  items: NotificationItem[];
  totalItems: number;
  totalCount: number;
}

export const notificationsService = {
  async getSummary() {
    return api.get<NotificationsSummary>('/notifications/summary');
  },
};
