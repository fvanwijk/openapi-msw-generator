import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import type { AttachmentCollectionItem } from './attachments.seed.ts';
import type { Attachment } from '../../generated/placeholderApi.ts';

export function mapToCollectionItem(
  body: Attachment,
  _params?: PathParams,
): AttachmentCollectionItem {
  return body;
}

export function mapToQueryCondition(_params: PathParams): Condition<AttachmentCollectionItem> {
  return {};
}
