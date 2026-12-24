import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/payments/callback")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(
          { ok: false, message: "Callback pembayaran belum dikonfigurasi." },
          { status: 503 },
        ),
      POST: async () =>
        Response.json(
          { ok: false, message: "Callback pembayaran belum dikonfigurasi." },
          { status: 503 },
        ),
    },
  },
});
