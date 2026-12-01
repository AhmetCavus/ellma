import { useEffect, useState } from "react";
import { SignedOutError, YappioClient } from "yappio-client";
import { EllmaApi, type AccountOptions } from "@ellma/shared";
import { apiBase } from "./session";

export type AssistantHosting = AccountOptions["assistant"];

let loading: Promise<AssistantHosting | null> | null = null;

function load(): Promise<AssistantHosting | null> {
  // A public call: no session, so no tokens.
  const noTokens = { getAccessToken: () => Promise.reject(new SignedOutError()) };
  loading ??= new EllmaApi(new YappioClient({ baseUrl: apiBase }), apiBase, noTokens)
    .accountOptions()
    .then((options) => options.assistant)
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}

/**
 * Where ellma's model runs, as the operator configured it (LLM_PROVIDER), so the landing page,
 * the privacy policy and the dock never claim more than is true. `undefined` while loading.
 */
export function useModelHosting(): AssistantHosting | null | undefined {
  const [hosting, setHosting] = useState<AssistantHosting | null | undefined>(undefined);
  useEffect(() => {
    let current = true;
    void load().then((value) => current && setHosting(value));
    return () => {
      current = false;
    };
  }, []);
  return hosting;
}

/** The outside provider's name, or null when the model runs on the operator's own servers. */
export function externalVendor(hosting: AssistantHosting | null | undefined): string | null {
  return hosting?.hosting === "external" ? (hosting.vendor ?? "an outside provider") : null;
}
