type JsonObject = Record<string, unknown>;

/**
 * Strict structured output (OpenAI response_format strict) needs every property listed as required: the generated
 * SubQuestionsWithFilters JSON leaves `versions` and both bounds of its range optional, so the request makes them required
 * and nullable, and drops `propertyNames` (not permitted there; scope keys are checked against the tenant's vocabulary by
 * narrowFilters). parseProposedFilter (shared finisher) maps a null bound back to the contract.
 */
export function strictOutputSubQuestionsWithFiltersJson(json: JsonObject): JsonObject {
  const schema = withoutPropertyNames(structuredClone(json)) as { $defs?: Record<string, JsonObject> };
  const defs = schema.$defs ?? {};
  const range = defs.VersionRange as { properties?: Record<string, JsonObject>; required?: string[] } | undefined;
  if (range?.properties) {
    for (const bound of ['from', 'to']) {
      const property = range.properties[bound];
      if (property && !Array.isArray(property.anyOf)) {
        const { title, ...type } = property;
        range.properties[bound] = { anyOf: [type, { type: 'null' }], ...(title !== undefined ? { title } : {}) };
      }
    }
    range.required = ['from', 'to'];
  }
  const filter = defs.SubQuestionFilter as { required?: string[] } | undefined;
  if (filter && !(filter.required ?? []).includes('versions')) filter.required = [...(filter.required ?? []), 'versions'];
  return schema as JsonObject;
}

function withoutPropertyNames(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(withoutPropertyNames);
  if (node === null || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node as JsonObject)
      .filter(([key]) => key !== 'propertyNames')
      .map(([key, value]) => [key, withoutPropertyNames(value)]),
  );
}
