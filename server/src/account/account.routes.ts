import { Router } from "express";
import { accountOf } from "../platform/access.js";
import { endpoint } from "../platform/endpoint.js";
import * as service from "./account.service.js";

/** Reachable without a session: what the landing page says about ellma's model. */
export const accountPublicRoutes = Router();

accountPublicRoutes.get(
  "/options",
  endpoint(async () => service.accountOptions()),
);

/** The signed-in person's own account. */
export const accountRoutes = Router();

accountRoutes.get(
  "/",
  endpoint(async (_request, response) => service.accountInfo(accountOf(response))),
);
