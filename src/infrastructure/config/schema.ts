import { z } from "zod";
import {
	ALL_LANGUAGES,
	FRAMEWORKS_BY_LANGUAGE,
} from "../../core/domain/language.js";
import { SECTION_IDS } from "../../core/domain/project-map.js";
import { RELEASE_PATTERN } from "../../core/domain/tool-version.js";
import { SelectorSchema } from "./selector-schema.js";

const FRAMEWORK_VALUES = Array.from(
	new Set(Object.values(FRAMEWORKS_BY_LANGUAGE).flat()),
);

const LANGUAGE_VALUES = [...ALL_LANGUAGES];

const SECTION_VALUES = [...SECTION_IDS];

/**
 * `from: arg` without an index names no argument, so it would silently preserve
 * nothing. Refusing it at configuration time keeps the failure visible.
 */
const IdentityPreservingSchema = z
	.object({
		member: z.string().min(1),
		from: z.enum(["receiver", "arg"]),
		index: z.number().int().min(0).nullable().default(null),
		binds: z.literal("closure_arg0_param0").nullable().default(null),
	})
	.refine((entry) => entry.from !== "arg" || entry.index !== null, {
		message: "an identity_preserving entry with `from: arg` requires `index`",
	});

/**
 * The declaration a router reaches the outside through. A glob would name a set
 * and the anchor has to name one position, so glob syntax is refused here
 * rather than resolved to whichever declaration happened to match.
 */
const ServeRootSchema = z.object({
	function: z
		.string()
		.min(1)
		.refine((symbol) => !/[*?[\]]/.test(symbol), {
			message: "a serve_roots `function` names one symbol and carries no glob",
		}),
	result: z.number().int().min(0),
	mount: z.string().startsWith("/", {
		message: "a serve_roots `mount` is an absolute prefix and starts with `/`",
	}),
});

type ServeRootEntry = z.infer<typeof ServeRootSchema>;

const NO_GLOB = "names one symbol and carries no glob";

function hasNoGlob(symbol: string): boolean {
	return !/[*?[\]]/.test(symbol);
}

/**
 * A function returning the records a framework outside the unit registers.
 * The anchor keys carry the validation of a serve root; the rest names the
 * record type and the fields a route is read from.
 */
const RouteTableSchema = ServeRootSchema.extend({
	record: z
		.string()
		.min(1)
		.refine(hasNoGlob, { message: `a route_tables \`record\` ${NO_GLOB}` }),
	path_field: z
		.string()
		.min(1)
		.refine(hasNoGlob, { message: `a route_tables \`path_field\` ${NO_GLOB}` }),
	method_fields: z
		.array(
			z
				.string()
				.min(1)
				.refine(hasNoGlob, {
					message: `a route_tables \`method_fields\` member ${NO_GLOB}`,
				}),
		)
		.min(1, {
			message: "route_tables `method_fields` names at least one field",
		}),
});

function duplicateServeRoot(
	entries: readonly ServeRootEntry[],
	ctx: z.RefinementCtx,
): void {
	const seen = new Set<string>();
	entries.forEach((entry, index) => {
		const key = `${entry.function}#${entry.result}#${entry.mount}`;
		if (seen.has(key)) {
			ctx.addIssue({
				code: "custom",
				path: [index],
				message: `${entry.function} is declared at ${entry.mount} twice`,
			});
		}
		seen.add(key);
	});
}

/** A bare string names a member and inherits every sink-level binding. */
const SinkCallSchema = z
	.union([
		z.string().min(1),
		z.object({
			member: z.string().min(1),
			path_arg: SelectorSchema.nullable().default(null),
			method: SelectorSchema.nullable().default(null),
			target: SelectorSchema.nullable().default(null),
		}),
	])
	.transform((entry) =>
		typeof entry === "string"
			? { member: entry, path_arg: null, method: null, target: null }
			: entry,
	);

const SinkSchema = z.object({
	base_type: z.string().min(1),
	call: z.array(SinkCallSchema).default([]),
	path_arg: SelectorSchema.nullable().default(null),
	method: SelectorSchema.nullable().default(null),
	target: SelectorSchema.nullable().default(null),
	path_via: z
		.object({
			member: z.string().min(1),
			arg: z.number().int().min(0),
		})
		.nullable()
		.default(null),
});

const RegistrarSchema = z.object({
	function: ServeRootSchema.shape.function,
	mount: ServeRootSchema.shape.mount,
	param: z.number().int().min(0),
	field: z
		.string()
		.min(1)
		.refine(hasNoGlob, { message: `a registrars \`field\` ${NO_GLOB}` })
		.nullable()
		.default(null),
});

function duplicateRegistrar(
	entries: readonly z.infer<typeof RegistrarSchema>[],
	ctx: z.RefinementCtx,
): void {
	const seen = new Set<string>();
	entries.forEach((entry, index) => {
		const key = `${entry.function}#${entry.param}#${entry.field ?? ""}#${entry.mount}`;
		if (seen.has(key)) {
			ctx.addIssue({
				code: "custom",
				path: [index],
				message: `${entry.function} is declared at ${entry.mount} twice`,
			});
		}
		seen.add(key);
	});
}

export const ConfigFileSchema = z
	.object({
		project: z.object({
			name: z.string().min(1),
			language: z.enum(LANGUAGE_VALUES),
			frameworks: z.array(z.enum(FRAMEWORK_VALUES)).default([]),
		}),
		min_tool_version: z
			.string({
				error:
					'min_tool_version must be a quoted release such as "2.0.0"; unquoted, YAML reads it as a number',
			})
			.regex(
				RELEASE_PATTERN,
				"min_tool_version must be three dot-separated components, each 0 or a digit sequence with no leading zero, and no prerelease suffix",
			)
			.nullable()
			.default(null),
		root: z.string().default("."),
		respect_gitignore: z.boolean().default(false),
		exclude: z.array(z.string()).default([]),
		sections: z.array(z.enum(SECTION_VALUES)).default([...SECTION_IDS]),
		overview: z
			.object({
				path: z.string().nullable().default(null),
			})
			.default({ path: null }),
		contexts: z
			.object({
				custom: z
					.array(z.object({ path: z.string(), role: z.string() }))
					.default([]),
				auto: z
					.object({
						min_files: z.number().int().positive().default(10),
						depth: z.number().int().min(1).max(10).default(2),
						known_roles: z.record(z.string(), z.string()).default({}),
					})
					.default({ min_files: 10, depth: 2, known_roles: {} }),
			})
			.default({
				custom: [],
				auto: { min_files: 10, depth: 2, known_roles: {} },
			}),
		entities: z
			.object({
				top_n: z.number().int().positive().default(30),
				include_fields: z.boolean().default(true),
				include_private_methods: z.boolean().default(false),
				importance: z
					.object({
						method_count: z.number().default(0.5),
						field_count: z.number().default(0.3),
						inbound_references: z.number().default(1.0),
					})
					.default({
						method_count: 0.5,
						field_count: 0.3,
						inbound_references: 1.0,
					}),
			})
			.default({
				top_n: 30,
				include_fields: true,
				include_private_methods: false,
				importance: {
					method_count: 0.5,
					field_count: 0.3,
					inbound_references: 1.0,
				},
			}),
		enums: z
			.object({
				base_classes: z
					.array(z.string())
					.default(["enum.Enum", "Enum", "IntEnum", "StrEnum"]),
			})
			.default({ base_classes: ["enum.Enum", "Enum", "IntEnum", "StrEnum"] }),
		endpoints: z
			.object({
				framework: z.enum(FRAMEWORK_VALUES).nullable().default(null),
				routes_module: z.string().nullable().default(null),
				app_var: z.string().nullable().default(null),
			})
			.default({ framework: null, routes_module: null, app_var: null }),
		storage: z
			.object({
				base_class: z.string().default("Base"),
				migrations_dir: z.string().nullable().default(null),
				last_n: z.number().int().positive().default(10),
			})
			.default({ base_class: "Base", migrations_dir: null, last_n: 10 }),
		interactions: z
			.object({
				dir: z.string().nullable().default(null),
			})
			.default({ dir: null }),
		workers: z
			.object({
				patterns: z
					.array(z.string())
					.default(["class *Worker", "@celery.task", "@dramatiq.actor"]),
			})
			.default({
				patterns: ["class *Worker", "@celery.task", "@dramatiq.actor"],
			}),
		output: z
			.object({
				markdown: z.string().default("PROJECT_MAP.md"),
				json: z.string().nullable().default(null),
				facts: z.string().nullable().default(null),
			})
			.default({ markdown: "PROJECT_MAP.md", json: null, facts: null }),
		repository_identity: z.string().min(1).nullable().default(null),
		openapi: z
			.object({
				serves: z
					.array(
						z.object({
							spec: z.string().min(1),
							contract_id: z.string().min(1),
							mount: z.string().nullable().default(null),
						}),
					)
					.default([]),
				consumes: z
					.array(
						z.object({
							generated_module: z.string().min(1),
							spec: z.string().min(1),
							contract_id: z.string().min(1),
						}),
					)
					.default([]),
			})
			.default({ serves: [], consumes: [] }),
		detect: z
			.object({
				unclassified_baseline: z.string().min(1).nullable().default(null),
				inbound: z
					.object({
						serve_roots: z
							.array(ServeRootSchema)
							.default([])
							.superRefine(duplicateServeRoot),
						route_tables: z
							.array(RouteTableSchema)
							.default([])
							.superRefine(duplicateServeRoot),
						registrars: z
							.array(RegistrarSchema)
							.default([])
							.superRefine(duplicateRegistrar),
						routers: z
							.array(
								z.object({
									dsl: z.string().min(1),
									path_arg: SelectorSchema,
									prefix_from: SelectorSchema.nullable().default(null),
									verb_from: z
										.object({
											kind: z.literal("handler_methods"),
											handler: SelectorSchema,
										})
										.nullable()
										.default(null),
									identity_preserving: z
										.array(IdentityPreservingSchema)
										.default([]),
								}),
							)
							.default([]),
					})
					.default({
						routers: [],
						serve_roots: [],
						route_tables: [],
						registrars: [],
					}),
				outbound: z
					.object({
						sinks: z.array(SinkSchema).default([]),
						registry: z
							.array(
								z.object({
									container_type: z.string().min(1),
									access: z.string().min(1),
								}),
							)
							.default([]),
						module_ids: z
							.array(
								z.object({
									type: z.string().min(1),
									module_id: z.string().min(1),
								}),
							)
							.default([]),
					})
					.default({ sinks: [], registry: [], module_ids: [] }),
			})
			.default({
				unclassified_baseline: null,
				inbound: {
					routers: [],
					serve_roots: [],
					route_tables: [],
					registrars: [],
				},
				outbound: { sinks: [], registry: [], module_ids: [] },
			}),
		analysis_unit: z
			.object({
				sources: z
					.object({
						include: z.array(z.string()).default([]),
						exclude: z.array(z.string()).default([]),
					})
					.default({ include: [], exclude: [] }),
				config_declarations: z.array(z.string()).default([]),
			})
			.default({
				sources: { include: [], exclude: [] },
				config_declarations: [],
			}),
	})
	.strict()
	.superRefine(requireIdentityWhereFactsAreEmitted);

/**
 * The identity is meaningless for a configuration that emits no facts: only
 * the artifact and the linker read it. Requiring it unconditionally would
 * invalidate every configuration written before detection existed.
 */
function requireIdentityWhereFactsAreEmitted(
	document: {
		output: { facts: string | null };
		repository_identity: string | null;
		openapi: { serves: readonly unknown[]; consumes: readonly unknown[] };
		detect: {
			inbound: {
				routers: readonly unknown[];
				serve_roots: readonly unknown[];
				route_tables: readonly unknown[];
				registrars: readonly unknown[];
			};
			outbound: {
				sinks: readonly unknown[];
				registry: readonly unknown[];
				module_ids: readonly unknown[];
			};
		};
	},
	ctx: z.RefinementCtx,
): void {
	if (document.repository_identity !== null) {
		return;
	}
	const hasDetectionInput =
		document.openapi.serves.length > 0 ||
		document.openapi.consumes.length > 0 ||
		document.detect.inbound.routers.length > 0 ||
		document.detect.inbound.serve_roots.length > 0 ||
		document.detect.inbound.route_tables.length > 0 ||
		document.detect.inbound.registrars.length > 0 ||
		document.detect.outbound.sinks.length > 0 ||
		document.detect.outbound.registry.length > 0 ||
		document.detect.outbound.module_ids.length > 0;
	if (document.output.facts === null && !hasDetectionInput) {
		return;
	}
	ctx.addIssue({
		code: "custom",
		path: ["repository_identity"],
		message:
			"repository_identity is required when a facts artifact is emitted or detection is configured, because each carries it into the join",
	});
}

export type ConfigFile = z.infer<typeof ConfigFileSchema>;
