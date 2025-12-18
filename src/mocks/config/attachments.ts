import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import type { Stream } from '../../generated/placeholderApi.ts';

export function createStream(overrides?: Stream, _i?: number): Stream {
  return overrides ?? new Blob();
}

export function mapToCollectionItem<TBody = Stream>(body: TBody, _params?: PathParams): Stream {
  return createStream(body as Stream);
  // Customize this function to merge path params into the collection item:
  // return createStream({ ...body, id: params?.id });
}

export function mapToQueryCondition(_params: PathParams): Condition<Stream> {
  return {};
}
