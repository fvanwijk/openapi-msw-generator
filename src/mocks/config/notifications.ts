import type { PathParams } from 'msw';

import { createNotificationRequest } from './factories.ts';
import type { NotificationRequest, NotificationRequest } from '../../generated/placeholderApi.ts';

export function mapToCollectionItem<
  TBody extends Partial<NotificationRequest> = Partial<NotificationRequest>,
>(body: TBody, _params?: PathParams): NotificationRequest {
  return createNotificationRequest(body);
  // Customize this function to merge path params into the collection item:
  // return createNotificationRequest({ ...body, id: params?.id });
}
