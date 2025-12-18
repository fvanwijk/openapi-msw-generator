import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw';

import { streamSchema } from './schemas.ts';
import type { Stream } from '../../generated/placeholderApi.ts';
import { createStream, mapToQueryCondition } from '../config/attachments.ts';

export const streamCollection = new Collection({ schema: streamSchema });
await streamCollection.createMany(3, (i) => createStream(undefined, i));

export const getAttachmentHandler = http.get<{ attachmentId: string }, never, Stream>(
  '*/attachments/:attachmentId',
  async ({ params }) => {
    const item = streamCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    if (!item) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(item);
  },
);

export const attachmentsHandlers = [getAttachmentHandler];
