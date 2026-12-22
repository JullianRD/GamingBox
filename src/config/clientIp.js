"use strict";

import { isIP } from "node:net";

/**
 * Adresse IP du visiteur derrière le proxy de l'hébergeur (limites de débit, journaux).
 * - TRUST_PROXY : nombre de proxys devant l'app (1 par défaut en production, 0 ailleurs)
 * - CLIENT_IP_HEADER : en-tête posé par le proxy, prioritaire sur X-Forwarded-For.
 *   À n'utiliser que si le proxy l'écrase toujours, sinon un visiteur peut le falsifier.
 */
export const trustProxyHops = (env = process.env) => {
  const fallback = env.NODE_ENV === "production" ? 1 : 0;
  if (!env.TRUST_PROXY) return fallback;
  const hops = Number(env.TRUST_PROXY);
  if (!Number.isInteger(hops) || hops < 0) throw new Error("TRUST_PROXY doit être un nombre de proxys (0, 1, 2...).");
  return hops;
};

export const clientIpFromHeader = (header = process.env.CLIENT_IP_HEADER) => (req, res, next) => {
  const ip = header && req.get(header)?.trim();
  if (ip && isIP(ip)) Object.defineProperty(req, "ip", { value: ip, configurable: true, enumerable: true });
  next();
};
