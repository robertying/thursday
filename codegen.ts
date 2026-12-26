import type { CodegenConfig } from "@graphql-codegen/cli";
import dotenv from "dotenv";

dotenv.config({
  path: ".env.local",
});

const config: CodegenConfig = {
  overwrite: true,
  schema: [
    {
      [`${process.env.GRAPHQL_API_URL}/v1/graphql`]: {
        headers: (process.env.GRAPHQL_ADMIN_SECRET
          ? { "x-hasura-admin-secret": process.env.GRAPHQL_ADMIN_SECRET }
          : {}) as Record<string, string>,
      },
    },
  ],
  documents: "app/**/*.{ts,tsx}",
  generates: {
    "gql/": {
      preset: "client",
      plugins: [],
    },
  },
  config: {
    // Documents are plain strings, so the app doesn't load the graphql package.
    documentMode: "string",
    scalars: {
      timestamptz: "string",
      uuid: "string",
    },
  },
};

export default config;
