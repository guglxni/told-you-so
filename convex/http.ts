import { httpRouter } from "convex/server";
import { api } from "./_generated/api";
import { httpAction } from "./_generated/server";

const http = httpRouter();

/** GET /api/proof?id=<envelope>: everything needed to check an opened envelope without this app. See scripts/check.ts. */
http.route({
  path: "/proof",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    const found = await ctx.runQuery(api.looking.proof, { id: new URL(req.url).searchParams.get("id") ?? "" });
    return Response.json(found ?? { error: "Nothing to check yet. This envelope is not open, or does not exist." }, {
      status: found ? 200 : 404, headers: { "Access-Control-Allow-Origin": "*" },
    });
  }),
});

export default http;
