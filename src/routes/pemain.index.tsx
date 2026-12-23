import { createFileRoute, Link } from "@tanstack/react-router";
import { PlayersPage } from "./pemain";

export const Route = createFileRoute("/pemain/")({
  component: PlayersPage,
});
