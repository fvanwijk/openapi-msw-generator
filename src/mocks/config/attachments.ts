import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import type { Attachment } from '../../generated/placeholderApi.ts';

export function mapToCollectionItem<TBody extends Attachment = Attachment>(
  body: TBody,
  _params?: PathParams,
): Attachment {
  return body;
}

export function mapToQueryCondition(_params: PathParams): Condition<Attachment> {
  return {};
}
