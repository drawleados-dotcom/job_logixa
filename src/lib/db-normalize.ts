import { Prisma } from "@prisma/client";

/**
 * MongoDB stores a field that Prisma wasn't given as *missing*, and Prisma's `{ field: null }`
 * filter matches only stored nulls — not missing fields. The app filters on null in many places
 * (`driveId: null`, `readAt: null`, `usedAt: null`, …), so every write fills in explicit `null`
 * for optional scalar fields (and `[]` for scalar lists) that weren't provided. Documents then
 * always have every field, exactly like rows in a relational table.
 *
 * Applies to top-level creates and to nested `create` / `createMany` / `connectOrCreate` / `upsert`
 * inside creates and updates. Foreign keys owned by a nested write's parent are left to Prisma.
 */
type Model = (typeof Prisma.dmmf.datamodel.models)[number];
type Field = Model["fields"][number];
type Data = Record<string, unknown>;

const MODELS = new Map<string, Model>(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));

const isObj = (v: unknown): v is Data => !!v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date);
const each = <T>(v: T | T[], fn: (x: T) => T) => (Array.isArray(v) ? v.map(fn) : fn(v));

/** Fills defaults on create data. `skip` = FK fields supplied implicitly by a parent nested write. */
export function fillCreate(modelName: string, data: unknown, skip: ReadonlySet<string> = new Set()): unknown {
  const model = MODELS.get(modelName);
  if (!model || !isObj(data)) return data;
  const out: Data = { ...data };
  // "Checked" input (relation objects used instead of FK scalars): Prisma rejects FK scalars then.
  const checked = model.fields.some((f) => f.kind === "object" && (f.relationFromFields?.length ?? 0) > 0 && out[f.name] !== undefined);
  const fks = new Set<string>(model.fields.flatMap((f) => (f.kind === "object" ? f.relationFromFields ?? [] : [])));
  for (const f of model.fields) {
    if (f.kind === "object") {
      // Relations: fill nested creates. Embedded (composite) types have no relationName and are left as given.
      if (f.relationName && isObj(out[f.name])) out[f.name] = fillNested(f, out[f.name] as Data);
      continue;
    }
    if (out[f.name] !== undefined || f.isId || f.isUpdatedAt || f.type === "Json" || skip.has(f.name)) continue;
    if (fks.has(f.name) && checked) continue;
    if (f.isList) out[f.name] = [];
    else if (!f.isRequired) out[f.name] = null;
  }
  return out;
}

/** Update data: scalars are left alone; nested creates are filled. */
export function fillUpdate(modelName: string, data: unknown): unknown {
  const model = MODELS.get(modelName);
  if (!model || !isObj(data)) return data;
  const out: Data = { ...data };
  for (const f of model.fields) if (f.kind === "object" && f.relationName && isObj(out[f.name])) out[f.name] = fillNested(f, out[f.name] as Data);
  return out;
}

function fillNested(field: Field, op: Data): Data {
  const child = field.type;
  // The child's FK back to the parent is implicit in a nested write and must not be set.
  const back = MODELS.get(child)?.fields.find((x) => x.kind === "object" && x.relationName === field.relationName && x.name !== field.name);
  const skip = new Set(back?.relationFromFields ?? []);
  const r: Data = { ...op };
  if (r.create) r.create = each(r.create as Data | Data[], (d) => fillCreate(child, d, skip) as Data);
  if (isObj(r.createMany) && r.createMany.data) r.createMany = { ...r.createMany, data: each(r.createMany.data as Data | Data[], (d) => fillCreate(child, d, skip) as Data) };
  if (r.connectOrCreate) r.connectOrCreate = each(r.connectOrCreate as Data | Data[], (c) => ({ ...c, create: fillCreate(child, c.create, skip) }));
  if (r.upsert) r.upsert = each(r.upsert as Data | Data[], (u) => ({ ...u, create: fillCreate(child, u.create, skip), update: fillUpdate(child, u.update) }));
  if (r.update) r.update = each(r.update as Data | Data[], (u) => ("data" in u ? { ...u, data: fillUpdate(child, u.data) } : (fillUpdate(child, u) as Data)));
  return r;
}

/** Prisma client extension wiring the above into every write. */
export const normalizeNulls = Prisma.defineExtension({
  name: "mongo-explicit-nulls",
  query: {
    $allModels: {
      create({ model, args, query }) {
        return query({ ...args, data: fillCreate(model, args.data) } as typeof args);
      },
      createMany({ model, args, query }) {
        // MongoDB rejects insert_many with no documents ("No documents provided to insert_many").
        if (Array.isArray(args.data) && args.data.length === 0) return Promise.resolve({ count: 0 }) as ReturnType<typeof query>;
        return query({ ...args, data: each(args.data as Data | Data[], (d) => fillCreate(model, d) as Data) } as typeof args);
      },
      upsert({ model, args, query }) {
        return query({ ...args, create: fillCreate(model, args.create), update: fillUpdate(model, args.update) } as typeof args);
      },
      update({ model, args, query }) {
        return query({ ...args, data: fillUpdate(model, args.data) } as typeof args);
      },
    },
  },
});
