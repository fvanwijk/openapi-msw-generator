import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw';

import { attachmentSchema } from './schemas.ts';
import type { Attachment } from '../../generated/placeholderApi.ts';
import { mapToQueryCondition } from '../config/attachments.ts';

export const attachmentCollection = new Collection({ schema: attachmentSchema });
await attachmentCollection.createMany(3, () => new Blob());

export const getAttachmentHandler = http.get<{ id: string }, never, Attachment>(
  '*attachments/:id',
  async ({ params }) => {
    const item = attachmentCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    if (!item) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(item);
  },
);

export const attachmentsHandlers = [getAttachmentHandler];
