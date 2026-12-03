import type { Framework, Language } from "../domain/language.js";
import type { SectionId } from "../domain/project-map.js";

export type EntitiesConfig = {
	readonly topN: number;
	readonly includeFields: boolean;
	readonly includePrivateMethods: boolean;
	readonly importance: {
		readonly methodCount: number;
		readonly fieldCount: number;
		readonly inboundReferences: number;
	};
};

export type ContextsConfig = {
	readonly custom: ReadonlyArray<{
		readonly path: string;
		readonly role: string;
	}>;
	readonly minFiles: number;
	readonly depth: number;
	readonly knownRoles: Readonly<Record<string, string>>;
};

export type EnumsConfig = {
	readonly baseClasses: readonly string[];
};

export type EndpointsConfig = {
	readonly framework: Framework | null;
	readonly routesModule: string | null;
	readonly appVar: string | null;
};

export type StorageConfig = {
	readonly baseClass: string;
	readonly migrationsDir: string | null;
	readonly lastN: number;
};

export type InteractionsConfig = {
	readonly dir: string | null;
};

export type WorkersConfig = {
	readonly patterns: readonly string[];
};

export type OverviewConfig = {
	readonly path: string | null;
};

export type OutputConfig = {
	readonly markdown: string;
	readonly json: string | null;
	readonly facts: string | null;
};

/**
 * Bounds the content whose digest fixes detection output. Deliberately
 * decoupled from the top-level `exclude`, which is tuned for the map document
 * and routinely hides the declarations detection needs to prove a type.
 */
export type AnalysisUnitConfig = {
	readonly sources: {
		readonly include: readonly string[];
		readonly exclude: readonly string[];
	};
	readonly configDeclarations: readonly string[];
};

/** One hand-declared specification this repository serves. */
export type ServedContract = {
	readonly spec: string;
	readonly contractId: string;
	readonly mount: string | null;
};

export type ConsumedContract = {
	readonly generatedModule: string;
	readonly spec: string;
	readonly contractId: string;
};

export type OpenApiConfig = {
	readonly serves: readonly ServedContract[];
	readonly consumes: readonly ConsumedContract[];
};

export type SelectorStep =
	| { readonly kind: "arg"; readonly selector: number | string }
	| { readonly kind: "field"; readonly selector: string }
	| { readonly kind: "class_const"; readonly selector: string }
	| { readonly kind: "receiver" }
	| { readonly kind: "property-path"; readonly selector: string };

/** An ordered chain; step i+1 applies to the normalized value of step i. */
export type Selector = readonly SelectorStep[];

/**
 * The verb of a route registered through a declaration DSL comes from the
 * handler's own members. The handler itself is addressed by a selector, so the
 * adapter never has to assume which argument carries it.
 */
export type VerbSource = {
	readonly kind: "handler_methods";
	readonly handler: Selector;
};

/**
 * A member that hands its router identity on. `binds` additionally carries the
 * identity into the first parameter of the function literal passed as argument
 * zero, which is how a grouping closure keeps registering against its outer
 * router even where it shadows the name.
 */
export type IdentityPreserving = {
	readonly member: string;
	readonly from: "receiver" | "arg";
	readonly index: number | null;
	readonly binds: "closure_arg0_param0" | null;
};

/**
 * A declaration returning the route records a framework outside the analysis
 * unit registers. `function` names a package-level function or a method.
 */
export type RouteTable = {
	readonly function: string;
	readonly result: number;
	readonly mount: string;
	readonly record: string;
	readonly pathField: string;
	readonly methodFields: readonly string[];
};

/**
 * A declaration handed a router the analysis unit never constructs. `field`
 * is null where the parameter is the router itself.
 */
export type Registrar = {
	readonly function: string;
	readonly param: number;
	readonly field: string | null;
	readonly mount: string;
};

export type DeclaredRouter = {
	readonly dsl: string;
	readonly pathArg: Selector;
	readonly prefixFrom: Selector | null;
	readonly verbFrom: VerbSource | null;
	readonly identityPreserving: readonly IdentityPreserving[];
};

/**
 * A member of the sink's base type that joins the path onto the target. The
 * ordinary hand-written client owns both, so without this the path argument
 * resolves to a call the analysis unit cannot see through.
 */
export type PathVia = {
	readonly member: string;
	readonly arg: number;
};

/** One sending member of a sink, with the bindings that override the sink's. */
export type SinkCall = {
	readonly member: string;
	readonly pathArg: Selector | null;
	readonly method: Selector | null;
	readonly target: Selector | null;
};

export type DeclaredSink = {
	readonly baseType: string;
	readonly call: readonly SinkCall[];
	readonly pathArg: Selector | null;
	readonly method: Selector | null;
	readonly target: Selector | null;
	readonly pathVia: PathVia | null;
};

/**
 * The canonical identity of a shared client library, keyed on the type the
 * library publishes. Both halves of an operation carry it, and the linker
 * joins them on it together with the callee's name.
 */
export type ModuleIdMapping = {
	readonly type: string;
	readonly moduleId: string;
};

/**
 * A container that hands business code its clients. The access path proves the
 * receiver's type without following a value: the container's declaration binds
 * the attribute to a type, and that binding is what detection reads.
 */
export type ClientRegistry = {
	readonly containerType: string;
	readonly access: string;
};

/**
 * Where a router reaches the outside. The analysis proves the value at the
 * declared position; the declaration names the position and nothing else, so it
 * is a trust input of the same class as `identity_preserving`.
 */
export type ServeRoot = {
	/** The exact import-qualified symbol of a declaration inside the unit. */
	readonly function: string;
	/** Index of the returned value that holds the router. */
	readonly result: number;
	/** Absolute prefix that router is exposed under. */
	readonly mount: string;
};

export type DetectConfig = {
	readonly inbound: {
		readonly routers: readonly DeclaredRouter[];
		readonly serveRoots: readonly ServeRoot[];
		readonly routeTables: readonly RouteTable[];
		readonly registrars: readonly Registrar[];
	};
	readonly outbound: {
		readonly sinks: readonly DeclaredSink[];
		readonly registry: readonly ClientRegistry[];
		readonly moduleIds: readonly ModuleIdMapping[];
	};
	/** Path of the baseline of project-map:CTR-010; null when none is set. */
	readonly unclassifiedBaseline: string | null;
};

export type ResolvedConfig = {
	readonly project: {
		readonly name: string;
		readonly language: Language;
		readonly frameworks: readonly Framework[];
	};
	readonly root: string;
	readonly respectGitignore: boolean;
	readonly exclude: readonly string[];
	readonly sections: readonly SectionId[];
	readonly overview: OverviewConfig;
	readonly contexts: ContextsConfig;
	readonly entities: EntitiesConfig;
	readonly enums: EnumsConfig;
	readonly endpoints: EndpointsConfig;
	readonly storage: StorageConfig;
	readonly interactions: InteractionsConfig;
	readonly workers: WorkersConfig;
	readonly output: OutputConfig;
	readonly repositoryIdentity: string | null;
	readonly analysisUnit: AnalysisUnitConfig;
	readonly openapi: OpenApiConfig;
	readonly detect: DetectConfig;
	readonly configHash: string;
	readonly unitConfigHash: string;
	readonly minToolVersion: string | null;
	readonly sourcePath: string | null;
};

export interface IConfigLoader {
	load(
		cwd: string,
		explicitPath: string | null,
	): Promise<ResolvedConfig | null>;
	writeDefault(
		targetPath: string,
		language: Language,
		framework: Framework | null,
	): Promise<void>;
}
