import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./test/server-only-stub.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
      GOOGLE_CLIENT_ID: "test-client-id",
      GOOGLE_CLIENT_SECRET: "test-client-secret",
      GOOGLE_REDIRECT_URI: "http://localhost:3000/api/auth/callback",
      LLM_API_KEY: "test-llm-key",
      LLM_BASE_URL: "http://localhost/llm",
      LLM_MODEL: "test-model",
      // 32 zero bytes, base64 — satisfies the env TOKEN_ENCRYPTION_KEY check.
      TOKEN_ENCRYPTION_KEY: Buffer.alloc(32).toString("base64"),
      CRON_SECRET: "test-cron-secret",
    },
  },
});
