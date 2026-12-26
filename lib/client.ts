import { createClient } from "lib/graphql";

const client = createClient(`${process.env.GRAPHQL_API_URL}/v1/graphql`, {
  "x-hasura-admin-secret": process.env.GRAPHQL_ADMIN_SECRET!,
});

export default client;
