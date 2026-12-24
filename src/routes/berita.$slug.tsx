import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { SiteLayout } from "@/components/site-layout";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { postQuery } from "@/lib/site.queries";
import { tanggal } from "@/lib/format";

export const Route = createFileRoute("/berita/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(postQuery(params.slug)),
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Berita - SSB Astro M.E Makassar" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const title = `${loaderData.title} - SSB Astro M.E Makassar`;
    const description = loaderData.excerpt || "Berita SSB Astro M.E Makassar.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: BeritaDetail,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <SiteLayout>
      <RouteNotFound />
    </SiteLayout>
  ),
});

function BeritaDetail() {
  const { slug } = Route.useParams();
  const { data: post } = useSuspenseQuery(postQuery(slug));
  return (
    <SiteLayout>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <Link
          to="/berita"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4" /> Semua berita
        </Link>
        <p className="mt-8 text-xs font-semibold uppercase text-primary">Berita klub</p>
        <p className="mt-2 text-sm text-muted-foreground">{tanggal(post.published_at)}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight sm:text-4xl md:text-5xl">
          {post.title}
        </h1>
        {post.cover_url ? (
          <img
            src={post.cover_url}
            alt=""
            fetchPriority="high"
            className="mt-8 aspect-video w-full rounded-sm object-cover"
          />
        ) : null}
        <div className="mt-8 whitespace-pre-line text-base leading-8 sm:text-lg">
          {post.content}
        </div>
      </article>
    </SiteLayout>
  );
}
