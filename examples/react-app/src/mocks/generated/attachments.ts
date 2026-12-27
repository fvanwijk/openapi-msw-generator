import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw/http';

import type { Attachment } from '../../generated/placeholderApi.ts';
import { attachmentSchema, seedAttachment } from '../config/attachments.seed.ts';
import { mapToQueryCondition } from '../config/attachments.ts';

export const attachmentCollection = new Collection({ schema: attachmentSchema });
await attachmentCollection.createMany(3, seedAttachment);

export const getAttachmentHandler = http.get<{ id: string }, never, Attachment>(
  '*/attachments/:id',
  async ({ params }) => {
    const item = attachmentCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });
  },
);

export const attachmentsHandlers = [getAttachmentHandler];
