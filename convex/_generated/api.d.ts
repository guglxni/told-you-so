/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as envelopes from "../envelopes.js";
import type * as http from "../http.js";
import type * as keys from "../keys.js";
import type * as looking from "../looking.js";
import type * as machines from "../machines.js";
import type * as opening from "../opening.js";
import type * as pages from "../pages.js";
import type * as people from "../people.js";
import type * as practice from "../practice.js";
import type * as presence from "../presence.js";
import type * as settling from "../settling.js";
import type * as showroom from "../showroom.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  envelopes: typeof envelopes;
  http: typeof http;
  keys: typeof keys;
  looking: typeof looking;
  machines: typeof machines;
  opening: typeof opening;
  pages: typeof pages;
  people: typeof people;
  practice: typeof practice;
  presence: typeof presence;
  settling: typeof settling;
  showroom: typeof showroom;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
  firecrawl: import("@firecrawl/firecrawl-convex/_generated/component.js").ComponentApi<"firecrawl">;
  daytona: import("@daytona/convex/_generated/component.js").ComponentApi<"daytona">;
  instabox: import("@instabox-sh/convex/_generated/component.js").ComponentApi<"instabox">;
};
