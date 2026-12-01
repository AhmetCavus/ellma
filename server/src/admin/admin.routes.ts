import { Router } from "express";
import { endpoint } from "../platform/endpoint.js";
import * as service from "./admin.service.js";

/**
 * Mounted behind requireAccount(true): administrators and root only. People, roles, second
 * factors and recovery are administered by root on yappio-auth.
 */
export const adminRoutes = Router();

adminRoutes.get(
  "/overview",
  endpoint(() => service.overview()),
);
