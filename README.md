# `@lucid-softworks/config-loader`

The orchestration boundary for layered configuration. Sources merge in the
provided low-to-high precedence order with provenance, then interpolate and
validate once against a Lucid schema.

```ts
import {
  getLoadedConfigOrigin,
  loadConfig,
} from "@lucid-softworks/config-loader";
import { memoryConfigSource } from "@lucid-softworks/config-memory";
import { objectSchema } from "@lucid-softworks/schema-object";
import { numberSchema, stringSchema } from "@lucid-softworks/schema-primitives";

const configSchema = objectSchema({
  server: objectSchema({
    host: stringSchema(),
    port: numberSchema({ integer: true }),
  }),
});
const loaded = await loadConfig(configSchema, [
  memoryConfigSource({ server: { host: "localhost", port: 3000 } }, "defaults"),
  memoryConfigSource({ server: { port: 8080 } }, "overrides"),
]);

loaded.value;
getLoadedConfigOrigin(loaded, ["server", "port"]);
```

Source failures identify the source. Validation errors retain the complete
structured `SchemaError` as their cause.
