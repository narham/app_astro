import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          { ok: false, message: "Webhook pembayaran belum dikonfigurasi." },
          { status: 503 },
        ),
    },
  },
});
