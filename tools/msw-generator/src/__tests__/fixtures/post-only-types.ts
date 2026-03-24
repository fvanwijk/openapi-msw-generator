export interface NotificationRequest {
  to: string;
  message: string;
  priority?: 'low' | 'medium' | 'high';
}
