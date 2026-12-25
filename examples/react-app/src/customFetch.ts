type RequestOptions = {
  returnResponse?: boolean;
  // Error boundary unwraps response. Pass false when you only need response body after failing mutation
  throwResponse?: boolean;
};

export const customFetch = async <TData = unknown, Error = unknown>(
  url: string,
  {
    returnResponse,
    throwResponse = true,
    ...options
  }: RequestInit & RequestOptions = {}
): Promise<TData> => {
  // Only prefix /api for relative URLs
  const fullUrl = /^https?:\/\//.test(url) ? url : `/api${url}`;
  const response = await fetch(fullUrl, options);

  if (!response.ok) {
    throw throwResponse ? response : await parseJson<Error>(response);
  }

  return returnResponse ? (response as TData) : parseJson(response);
};

const parseJson = async <TData = unknown>(response: Response) => {
  const contentType = response.headers.get("content-type");
  return contentType && /application\/.*json/.test(contentType)
    ? ((await response.json()) as TData)
    : ((await response.text()) as TData);
};
