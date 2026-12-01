import { chatProvider } from "../assistant/model/provider.js";
import type { AccountInfo, AccountOptions } from "@ellma/shared";
import type { Account } from "../platform/access.js";

/**
 * Public facts the landing page and the privacy policy show. Signing in, passwords, second
 * factors and recovery live in yappio-auth.
 */
export function accountOptions(): AccountOptions {
  const model = chatProvider();
  return { assistant: { hosting: model.hosting, vendor: model.vendor } };
}

/** Who is signed in, from the access token; the sites read the role from here. */
export function accountInfo(account: Account): AccountInfo {
  return { id: account.id, name: account.name, email: account.email, role: account.role };
}
