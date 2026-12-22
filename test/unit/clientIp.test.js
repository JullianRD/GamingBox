import { test } from "node:test";
import assert from "node:assert/strict";
import { trustProxyHops, clientIpFromHeader } from "../../src/config/clientIp.js";

const ipSeenBy = (header, headers) => {
  const req = { ip: "10.0.0.1", get: (name) => headers[name] };
  clientIpFromHeader(header)(req, null, () => {});
  return req.ip;
};

test("nombre de proxys : 1 en production, 0 ailleurs, réglable", () => {
  assert.equal(trustProxyHops({ NODE_ENV: "production" }), 1);
  assert.equal(trustProxyHops({}), 0);
  assert.equal(trustProxyHops({ NODE_ENV: "production", TRUST_PROXY: "3" }), 3);
  assert.throws(() => trustProxyHops({ TRUST_PROXY: "true" }));
});

test("l'IP vient de l'en-tête configuré, jamais d'un en-tête non déclaré ou invalide", () => {
  const headers = { "cf-connecting-ip": "203.0.113.7" };
  assert.equal(ipSeenBy("cf-connecting-ip", headers), "203.0.113.7");
  assert.equal(ipSeenBy("", headers), "10.0.0.1");
  assert.equal(ipSeenBy("cf-connecting-ip", { "cf-connecting-ip": "pas une ip" }), "10.0.0.1");
});
