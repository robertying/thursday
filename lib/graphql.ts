import type { TypedDocumentString } from "gql/graphql";

interface GraphQLResult<TData> {
  data?: TData | null;
  errors?: { message: string }[];
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** Returns the data of a GraphQL response, or throws when it reports a failure or has none. */
const readData = <TData>(status: number, body: string): TData => {
  const result = parseJson(body) as GraphQLResult<TData> | null;
  const errors = result?.errors?.map((e) => e.message).join("; ");
  if (status < 200 || status > 299 || errors || !result?.data) {
    throw new Error(`GraphQL request failed (HTTP ${status}): ${errors || "no data"}`);
  }
  return result.data;
};

// Reports a malformed header without quoting its value, as fetch would.
const toHeaders = (init: Record<string, string>) => {
  try {
    return new Headers(init);
  } catch {
    throw new Error("GraphQL request failed: invalid request header");
  }
};

/** Creates a client that sends the generated documents to `url` with the given headers. */
export const createClient = (url: string, headers: Record<string, string>) => ({
  async request<TData, TVariables>(
    document: TypedDocumentString<TData, TVariables>,
    // Only a document that declares variables takes them.
    ...[variables]: TVariables extends Record<string, never> ? [] : [variables: TVariables]
  ): Promise<TData> {
    const response = await fetch(url, {
      method: "POST",
      headers: toHeaders({
        ...headers,
        accept: "application/graphql-response+json, application/json",
        "content-type": "application/json",
      }),
      body: JSON.stringify({ query: document.toString(), variables }),
    });
    return readData<TData>(response.status, await response.text());
  },
});
