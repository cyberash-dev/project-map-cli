import { readFile } from "node:fs/promises";
import * as path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { routesOf } from "../support/facts.js";
import { diagnosticsOf } from "../support/operations.js";
import { createWorkspace, runCli } from "../support/workspace.js";

async function built(fixture: string): Promise<string> {
	const workspace = await createWorkspace(fixture);
	onTestFinished(() => workspace.dispose());
	await runCli(workspace.dir, ["build"]);
	return workspace.dir;
}

async function pathsOf(dir: string): Promise<string[]> {
	return (await routesOf(dir)).map((route) => route.path);
}

describe("the records a declared route table returns", () => {
	/* @covers project-map:BEH-022 */
	it("composes the declared mount with a literal path", async () => {
		const dir = await built("go-route-table");

		expect(await routesOf(dir)).toContainEqual({
			method: "GET",
			path: "/api/ping",
			resolution: "resolved",
		});
	});

	/* @covers project-map:BEH-022 */
	it("folds a path constant of another package and a standard-library method", async () => {
		const dir = await built("go-route-table");

		expect(await routesOf(dir)).toContainEqual({
			method: "POST",
			path: "/api/inbox",
			resolution: "resolved",
		});
	});

	/* @covers project-map:BEH-022 */
	it("yields one route per member of a method list", async () => {
		const dir = await built("go-route-table");

		const methods = (await routesOf(dir))
			.filter((route) => route.path === "/api/any/{}")
			.map((route) => route.method)
			.sort();

		expect(methods).toEqual(["GET", "PUT"]);
	});

	/* @covers project-map:BEH-022 */
	it("types the method of a record that declares none", async () => {
		const dir = await built("go-route-table");

		expect(await routesOf(dir)).toContainEqual(
			expect.objectContaining({
				method: "{unknown:dynamic}",
				path: "/api/bare",
			}),
		);
	});

	/* @covers project-map:BEH-022 */
	it("holds a record appended in a branch", async () => {
		const dir = await built("go-route-table");

		expect(await pathsOf(dir)).toContain("/api/bank");
	});

	/* @covers project-map:BEH-022 */
	it("holds a table spliced in from a method one call edge away", async () => {
		const dir = await built("go-route-table");

		expect(await routesOf(dir)).toContainEqual({
			method: "DELETE",
			path: "/api/rules/{}",
			resolution: "resolved",
		});
	});

	/* @covers project-map:BEH-022 */
	/* @covers project-map:INV-005 */
	it("types a path the normalizer cannot fold", async () => {
		const dir = await built("go-route-table");

		expect(await pathsOf(dir)).toContain("/api{unknown:dynamic}");
		expect(await pathsOf(dir)).not.toContain("/api/runtime");
	});

	/* @covers project-map:BEH-022 */
	it("yields nothing for a table no declared function returns", async () => {
		const dir = await built("go-route-table");

		expect(await routesOf(dir)).toHaveLength(8);
		expect(await pathsOf(dir)).not.toContain("/api/orphan");
	});
});

describe("a document built from a declared route table", () => {
	/* @covers project-map:BEH-022 */
	it("renders the proven routes where no other detector is configured", async () => {
		const dir = await built("go-route-table");

		const document = await readFile(path.join(dir, "PROJECT_MAP.md"), "utf8");

		expect(document).toContain("`/api/ping`");
	});
});

describe("a route table the analysis cannot prove", () => {
	/* @covers project-map:BEH-022 */
	it("raises a mandatory diagnostic for a symbol the unit does not hold", async () => {
		const dir = await built("go-route-table-missing");

		expect(await diagnosticsOf(dir)).toContainEqual({
			code: "serve_root_unresolved",
			callee: "sample/internal/api.app.NoSuchRoutes",
			count: 1,
		});
	});

	/* @covers project-map:BEH-022 */
	/* @covers project-map:INV-004 */
	it("refuses a same-spelled record of another import path", async () => {
		const dir = await built("go-route-table-missing");

		expect(await routesOf(dir)).toEqual([]);
		expect(await diagnosticsOf(dir)).toContainEqual({
			code: "serve_root_unresolved",
			callee: "sample/internal/api.ForeignRoutes",
			count: 1,
		});
	});

	/* @covers project-map:BEH-022 */
	it("fails check mode on the code alone", async () => {
		const dir = await built("go-route-table-missing");

		expect(await runCli(dir, ["build", "--check"])).toBe(4);
	});
});
