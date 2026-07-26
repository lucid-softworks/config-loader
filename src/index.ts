import {
  configPathKey,
  type ConfigLayer,
  type ConfigOrigin,
  type ConfigPath,
  type ConfigSource,
} from "@lucid-softworks/config-core";
import { interpolateConfig } from "@lucid-softworks/config-interpolate";
import { mergeConfigLayers } from "@lucid-softworks/config-merge";
import {
  SchemaError,
  type InferOutput,
  type Schema,
} from "@lucid-softworks/schema-core";

export type LoadedConfig<TValue> = Readonly<{
  value: TValue;
  layer: ConfigLayer;
  layers: readonly ConfigLayer[];
}>;

export type ConfigLoaderOptions = Readonly<{
  interpolate?: boolean;
}>;

export class ConfigSourceLoadError extends Error {
  override readonly name = "ConfigSourceLoadError";
  override readonly cause: unknown;

  constructor(
    readonly source: string,
    cause: unknown,
  ) {
    super(`Failed to load configuration source "${source}"`);
    this.cause = cause;
  }
}

export class ConfigValidationError extends Error {
  override readonly name = "ConfigValidationError";
  override readonly cause: SchemaError;

  constructor(cause: SchemaError) {
    super("Merged configuration is invalid");
    this.cause = cause;
  }
}

/** Loads sources, applies their provided precedence order, then validates once. */
export async function loadConfig<TSchema extends Schema<unknown, unknown>>(
  schema: TSchema,
  sources: readonly ConfigSource[],
  options: ConfigLoaderOptions = {},
): Promise<LoadedConfig<InferOutput<TSchema>>> {
  const layers = await Promise.all(
    sources.map(async (source): Promise<ConfigLayer> => {
      try {
        return await source.load();
      } catch (cause) {
        throw new ConfigSourceLoadError(source.name, cause);
      }
    }),
  );
  const merged = mergeConfigLayers(layers);
  const values =
    options.interpolate === false
      ? merged.values
      : interpolateConfig(merged.values);
  const result = schema.safeParse(values);
  if (!result.ok) throw new ConfigValidationError(result.error);
  return {
    layer: { ...merged, values },
    layers,
    value: result.value as InferOutput<TSchema>,
  };
}

export function getLoadedConfigOrigin(
  loaded: LoadedConfig<unknown>,
  path: ConfigPath,
): ConfigOrigin | undefined {
  return loaded.layer.provenance.get(configPathKey(path));
}
