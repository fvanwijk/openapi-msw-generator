import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import type { Attachment } from '../../generated/placeholderApi.ts';
import { createSchema } from '../generated/schemas.ts';

// The type of the items in the collection. Extend it to store private fields:
// export type AttachmentCollectionItem = Attachment & { ownerId: string };
export type AttachmentCollectionItem = Attachment;

export const attachmentSchema = createSchema<AttachmentCollectionItem>();

export function seedAttachment(_i: number): AttachmentCollectionItem {
  return new Blob();
}

export function mapToCollectionItem(
  body: Attachment,
  _params?: PathParams,
): AttachmentCollectionItem {
  return body;
}

export function mapToQueryCondition(_params: PathParams): Condition<AttachmentCollectionItem> {
  return {};
}
