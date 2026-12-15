import { test } from "node:test";
import assert from "node:assert/strict";
import { publicKeyPem } from "../src/lib/public-key";
import { widgetTokenValid } from "../src/lib/widget-auth";

test("only a public key is served", () => {
  const pub = "-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----";
  assert.equal(publicKeyPem(pub), `${pub}\n`);
  assert.equal(publicKeyPem(pub.replace(/\n/g, "\\n")), `${pub}\n`);
  assert.equal(publicKeyPem("-----BEGIN EC PRIVATE KEY-----\nAAAA\n-----END EC PRIVATE KEY-----"), null);
  assert.equal(publicKeyPem(`${pub}\n-----BEGIN EC PRIVATE KEY-----\nAAAA`), null);
  assert.equal(publicKeyPem(""), null);
});

test("widget token is checked from the query or a bearer header", () => {
  process.env.WIDGET_TOKEN = "secret";
  try {
    assert.equal(widgetTokenValid(new Request("http://x/api/summary?token=secret")), true);
    assert.equal(widgetTokenValid(new Request("http://x/api/summary?token=secreT")), false);
    assert.equal(widgetTokenValid(new Request("http://x/api/summary")), false);
    assert.equal(
      widgetTokenValid(new Request("http://x/api/summary", { headers: { Authorization: "Bearer secret" } })),
      true,
    );
  } finally {
    delete process.env.WIDGET_TOKEN;
  }
  assert.equal(widgetTokenValid(new Request("http://x/api/summary")), true);
});
