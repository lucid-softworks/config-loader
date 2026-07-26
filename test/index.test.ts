import { memoryConfigSource } from "@lucid-softworks/config-memory";
import { objectSchema } from "@lucid-softworks/schema-object";
import { numberSchema, stringSchema } from "@lucid-softworks/schema-primitives";
import { preprocessSchema } from "@lucid-softworks/schema-transform";
import { describe, expect, expectTypeOf, it } from "vitest";

import {
  ConfigSourceLoadError,
  ConfigValidationError,
  getLoadedConfigOrigin,
  loadConfig,
} from "../src/index.js";

const schema = objectSchema({
  origin: stringSchema(),
  server: objectSchema({
    host: stringSchema(),
    port: preprocessSchema(Number, numberSchema({ integer: true })),
  }),
});

describe("loadConfig", () => {
  it("loads in precedence order, interpolates, validates, and tracks origins", async () => {
    const loaded = await loadConfig(schema, [
      memoryConfigSource(
        {
          origin: "http://${server.host}:${server.port}",
          server: { host: "localhost", port: "3000" },
        },
        "defaults",
      ),
      memoryConfigSource({ server: { port: "4000" } }, "environment"),
    ]);
    expect(loaded.value).toEqual({
      origin: "http://localhost:4000",
      server: { host: "localhost", port: 4000 },
    });
    expectTypeOf(loaded.value.server.port).toEqualTypeOf<number>();
    expect(getLoadedConfigOrigin(loaded, ["server", "port"])).toEqual({
      path: ["server", "port"],
      source: "environment",
    });
    expect(getLoadedConfigOrigin(loaded, ["missing"])).toBeUndefined();
    expect(loaded.layers).toHaveLength(2);
  });

  it("can disable interpolation", async () => {
    const loaded = await loadConfig(
      schema,
      [
        memoryConfigSource({
          origin: "${server.host}",
          server: { host: "localhost", port: "3000" },
        }),
      ],
      { interpolate: false },
    );
    expect(loaded.value.origin).toBe("${server.host}");
  });

  it("wraps source failures with source identity and cause", async () => {
    const cause = new Error("offline");
    const promise = loadConfig(schema, [
      {
        name: "remote",
        load() {
          throw cause;
        },
      },
    ]);
    await expect(promise).rejects.toThrow('source "remote"');
    await expect(promise).rejects.toBeInstanceOf(ConfigSourceLoadError);
  });

  it("wraps final schema failures", async () => {
    const promise = loadConfig(schema, [memoryConfigSource({})]);
    await expect(promise).rejects.toThrow("Merged configuration is invalid");
    await expect(promise).rejects.toBeInstanceOf(ConfigValidationError);
  });
});
