import type { APIRoute } from "astro";

import { listDocExamples } from "@/shared/lib/docs";

export function getStaticPaths() {
  return listDocExamples().map((example) => ({
    params: { file: example.fileName },
    props: { json: example.json },
  }));
}

export const GET: APIRoute = ({ props }) => {
  return new Response(props.json as string, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
