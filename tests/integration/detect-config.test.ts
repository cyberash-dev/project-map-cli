import { writeFile } from "node:fs/promises";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ResolvedConfig } from "../../src/core/ports/config.port.js";
import { CosmiconfigLoader } from "../../src/infrastructure/config/loader.js";
import { createWorkspace, type Workspace } from "../support/workspace.js";

const MINIMAL = "project:\n  name: one\n  language: python\n";

async function loadYaml(dir: string, yaml: string): Promise<ResolvedConfig> {
	await writeFile(path.join(dir, ".project-map.yaml"), yaml, "utf8");
	const config = await new CosmiconfigLoader().load(dir, null);
	if (!config) {
		throw new Error("config did not load");
	}
	return config;
}

describe("detection configuration", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace();
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:CTR-002 */
	/* @covers project-map:DLT-004 */
	it("defaults the analysis unit and the facts path on a minimal document", async () => {
		const config = await loadYaml(workspace.dir, MINIMAL);

		expect(config.analysisUnit.sources.include).toEqual([]);
		expect(config.analysisUnit.sources.exclude).toEqual([]);
		expect(config.analysisUnit.configDeclarations).toEqual([]);
		expect(config.output.facts).toBeNull();
		expect(config.repositoryIdentity).toBeNull();
	});

	/* @covers project-map:CTR-004 */
	/* @covers project-map:DLT-004 */
	it("resolves a declared analysis unit independently of the top-level exclude", async () => {
		const config = await loadYaml(
			workspace.dir,
			`${MINIMAL}repository_identity: orders-api\nexclude:\n  - "**/base.py"\nanalysis_unit:\n  sources:\n    include:\n      - "**/*.py"\n    exclude:\n      - "**/vendor/**"\n  config_declarations:\n    - "settings/**"\noutput:\n  facts: .project-map/facts.json\n`,
		);

		expect(config.exclude).toContain("**/base.py");
		expect(config.analysisUnit.sources.exclude).toEqual(["**/vendor/**"]);
		expect(config.analysisUnit.configDeclarations).toEqual(["settings/**"]);
	});

	/* @covers project-map:ASM-002 */
	/* @covers project-map:DLT-004 */
	it("rejects a document that emits facts without a repository identity", async () => {
		await expect(
			loadYaml(
				workspace.dir,
				`${MINIMAL}output:\n  facts: .project-map/facts.json\n`,
			),
		).rejects.toThrow(/repository_identity/);
	});

	/* @covers project-map:ASM-002 */
	it("accepts a detection section without a repository identity when no facts are emitted", async () => {
		const config = await loadYaml(
			workspace.dir,
			`${MINIMAL}sections:\n  - endpoints\n`,
		);

		expect(config.repositoryIdentity).toBeNull();
	});

	/* @covers project-map:ASM-002 */
	it("rejects a detector without a repository identity", async () => {
		await expect(
			loadYaml(
				workspace.dir,
				`${MINIMAL}detect:\n  inbound:\n    routers:\n      - dsl: router\n        path_arg: { kind: arg, selector: 0 }\n`,
			),
		).rejects.toThrow(/repository_identity/);
	});

	/* @covers project-map:ASM-002 */
	/* @covers project-map:DLT-004 */
	it("accepts a document that emits no facts and declares no identity", async () => {
		const config = await loadYaml(workspace.dir, MINIMAL);

		expect(config.output.facts).toBeNull();
	});

	/* @covers project-map:CTR-002 */
	it("still rejects an unrecognized top-level key", async () => {
		await expect(
			loadYaml(workspace.dir, `${MINIMAL}analysis_units: {}\n`),
		).rejects.toThrow();
	});
});

describe("openapi configuration", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace();
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:CTR-005 */
	/* @covers project-map:DLT-005 */
	it("resolves a served specification with its contract id and mount", async () => {
		const config = await loadYaml(
			workspace.dir,
			`${MINIMAL}repository_identity: orders-api\nopenapi:\n  serves:\n    - spec: repo:openapi/openapi.yaml\n      contract_id: orders-api.public.v2\n      mount: /v2\n`,
		);

		expect(config.openapi.serves).toEqual([
			{
				spec: "repo:openapi/openapi.yaml",
				contractId: "orders-api.public.v2",
				mount: "/v2",
			},
		]);
	});

	/* @covers project-map:CTR-005 */
	it("defaults the mount to null when the specification paths are absolute", async () => {
		const config = await loadYaml(
			workspace.dir,
			`${MINIMAL}repository_identity: orders-api\nopenapi:\n  serves:\n    - spec: repo:openapi/openapi.yaml\n      contract_id: orders-api.public.v2\n`,
		);

		expect(config.openapi.serves[0]?.mount).toBeNull();
	});

	/* @covers project-map:CTR-005 */
	it("rejects a served specification with no contract id", async () => {
		await expect(
			loadYaml(
				workspace.dir,
				`${MINIMAL}repository_identity: orders-api\nopenapi:\n  serves:\n    - spec: repo:openapi/openapi.yaml\n`,
			),
		).rejects.toThrow(/contract_id/);
	});

	/* @covers project-map:ASM-002 */
	/* @covers project-map:DLT-005 */
	it("rejects a declared section with no repository identity", async () => {
		await expect(
			loadYaml(
				workspace.dir,
				`${MINIMAL}openapi:\n  serves:\n    - spec: repo:openapi/openapi.yaml\n      contract_id: orders-api.public.v2\n`,
			),
		).rejects.toThrow(/repository_identity/);
	});

	/* @covers project-map:CTR-005 */
	it("defaults both sections to empty on a document that declares neither", async () => {
		const config = await loadYaml(workspace.dir, MINIMAL);

		expect(config.openapi.serves).toEqual([]);
		expect(config.openapi.consumes).toEqual([]);
	});
});

describe("declared entry points", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace();
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-039 */
	it("defaults the declared entry points to none", async () => {
		const config = await loadYaml(workspace.dir, MINIMAL);

		expect(config.detect.inbound.serveRoots).toEqual([]);
	});

	/* @covers project-map:DLT-039 */
	it("resolves a declared entry point", async () => {
		const config = await loadYaml(workspace.dir, serveRootYaml());

		expect(config.detect.inbound.serveRoots).toEqual([
			{ function: "internal/api.NewRouter", result: 0, mount: "/api" },
		]);
	});

	/* @covers project-map:DLT-039 */
	it.each([
		["a mount that is not absolute", serveRootYaml({ mount: "api" })],
		["a negative result index", serveRootYaml({ result: "-1" })],
		["a fractional result index", serveRootYaml({ result: "0.5" })],
		[
			"a function carrying glob syntax",
			serveRootYaml({ fn: "internal/*.New" }),
		],
	])("rejects %s at configuration time", async (_name, yaml) => {
		await expect(loadYaml(workspace.dir, yaml)).rejects.toThrow();
	});

	/* @covers project-map:DLT-039 */
	it("rejects two entries declaring one exposure twice", async () => {
		await expect(
			loadYaml(workspace.dir, `${serveRootYaml()}${serveRootEntry()}`),
		).rejects.toThrow(/twice/);
	});
});

describe("a declared route table", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace();
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-047 */
	it("defaults to no route table", async () => {
		const config = await loadYaml(workspace.dir, serveRootYaml());

		expect(config.detect.inbound.routeTables).toEqual([]);
	});

	/* @covers project-map:DLT-047 */
	it("resolves a well-formed entry", async () => {
		const config = await loadYaml(workspace.dir, routeTableYaml());

		expect(config.detect.inbound.routeTables).toEqual([
			{
				function: "internal/api.app.GetRoutes",
				result: 0,
				mount: "/api",
				record: "example.org/framework/webapp.Route",
				pathField: "Path",
				methodFields: ["Method", "Methods"],
			},
		]);
	});

	/* @covers project-map:DLT-047 */
	it.each([
		["a relative mount", { mount: "api" }, /absolute prefix/],
		["a function carrying a glob", { fn: "internal/api.*" }, /no glob/],
		["a record carrying a glob", { record: "webapp.Rou*" }, /no glob/],
		["an empty method field list", { methodFields: "[]" }, /method_fields/],
	])("rejects %s", async (_case, overrides, message) => {
		await expect(
			loadYaml(workspace.dir, routeTableYaml(overrides)),
		).rejects.toThrow(message);
	});

	/* @covers project-map:DLT-047 */
	it("rejects two entries declaring one exposure twice", async () => {
		await expect(
			loadYaml(workspace.dir, `${routeTableYaml()}${routeTableEntry()}`),
		).rejects.toThrow(/twice/);
	});
});

describe("a declared registrar", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace();
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-049 */
	it("defaults to no registrar", async () => {
		const config = await loadYaml(workspace.dir, serveRootYaml());

		expect(config.detect.inbound.registrars).toEqual([]);
	});

	/* @covers project-map:DLT-049 */
	it("resolves a well-formed entry and defaults the field to null", async () => {
		const config = await loadYaml(workspace.dir, registrarYaml());

		expect(config.detect.inbound.registrars).toEqual([
			{
				function: "internal/api.Register",
				param: 0,
				field: null,
				mount: "/api",
			},
		]);
	});

	/* @covers project-map:DLT-049 */
	it.each([
		["a relative mount", { mount: "api" }, /absolute prefix/],
		["a negative parameter index", { param: "-1" }, /param/],
		["a field carrying a glob", { field: "Ech*" }, /no glob/],
	])("rejects %s", async (_case, overrides, message) => {
		await expect(
			loadYaml(workspace.dir, registrarYaml(overrides)),
		).rejects.toThrow(message);
	});

	/* @covers project-map:DLT-049 */
	it("rejects two entries agreeing on every key", async () => {
		await expect(
			loadYaml(workspace.dir, `${registrarYaml()}${registrarEntry()}`),
		).rejects.toThrow(/twice/);
	});
});

type RegistrarOverrides = {
	readonly mount?: string;
	readonly param?: string;
	readonly field?: string;
};

function registrarEntry(overrides: RegistrarOverrides = {}): string {
	return [
		'      - function: "internal/api.Register"',
		`        param: ${overrides.param ?? "0"}`,
		`        mount: "${overrides.mount ?? "/api"}"`,
		...(overrides.field === undefined
			? []
			: [`        field: "${overrides.field}"`]),
		"",
	].join("\n");
}

function registrarYaml(overrides: RegistrarOverrides = {}): string {
	return [
		MINIMAL,
		"repository_identity: sample/one\n",
		"detect:\n  inbound:\n    registrars:\n",
		registrarEntry(overrides),
	].join("");
}

type RouteTableOverrides = {
	readonly fn?: string;
	readonly mount?: string;
	readonly record?: string;
	readonly methodFields?: string;
};

function routeTableEntry(overrides: RouteTableOverrides = {}): string {
	return [
		`      - function: "${overrides.fn ?? "internal/api.app.GetRoutes"}"`,
		"        result: 0",
		`        mount: "${overrides.mount ?? "/api"}"`,
		`        record: "${overrides.record ?? "example.org/framework/webapp.Route"}"`,
		"        path_field: Path",
		`        method_fields: ${overrides.methodFields ?? "[Method, Methods]"}`,
		"",
	].join("\n");
}

function routeTableYaml(overrides: RouteTableOverrides = {}): string {
	return [
		MINIMAL,
		"repository_identity: sample/one\n",
		"detect:\n  inbound:\n    route_tables:\n",
		routeTableEntry(overrides),
	].join("");
}

type ServeRootOverrides = {
	readonly fn?: string;
	readonly result?: string;
	readonly mount?: string;
};

function serveRootEntry(overrides: ServeRootOverrides = {}): string {
	return [
		`      - function: "${overrides.fn ?? "internal/api.NewRouter"}"`,
		`        result: ${overrides.result ?? "0"}`,
		`        mount: "${overrides.mount ?? "/api"}"`,
		"",
	].join("\n");
}

function serveRootYaml(overrides: ServeRootOverrides = {}): string {
	return [
		MINIMAL,
		"repository_identity: sample/one\n",
		"detect:\n  inbound:\n    serve_roots:\n",
		serveRootEntry(overrides),
	].join("");
}
