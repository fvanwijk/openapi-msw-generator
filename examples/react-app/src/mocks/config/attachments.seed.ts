import type { Attachment } from '../../generated/placeholderApi.ts';
import { createSchema } from '../generated/schemas.ts';

// The type of the items in the collection. Extend it to store private fields:
// export type AttachmentCollectionItem = Attachment & { ownerId: string };
export type AttachmentCollectionItem = Attachment;

export const attachmentSchema = createSchema<AttachmentCollectionItem>();

export function seedAttachment(_i: number): AttachmentCollectionItem {
  return new Blob();
}
