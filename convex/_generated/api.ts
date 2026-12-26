import { anyApi, type ApiFromModules, type FilterApi, type FunctionReference } from "convex/server";
import type * as envelopes from "../envelopes";
import type * as opening from "../opening";
import type * as settling from "../settling";
declare const full: ApiFromModules<{ envelopes: typeof envelopes; opening: typeof opening; settling: typeof settling }>;
export const api = anyApi as unknown as FilterApi<typeof full, FunctionReference<any, "public">>;
export const internal = anyApi as unknown as FilterApi<typeof full, FunctionReference<any, "internal">>;
