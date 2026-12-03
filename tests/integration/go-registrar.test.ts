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

async function routeKeysOf(dir: string): Promise<string[]> {
	return (await routesOf(dir))
		.map((route) => `${route.method} ${route.path}`)
		.sort();
}

describe("the routes registered on a router a declared function is handed", () => {
	/* @covers project-map:BEH-023 */
	it("composes the mount, every group prefix and the path", async () => {
		const dir = await built("go-registrar");

		expect(await routeKeysOf(dir)).toEqual([
			"DELETE /admin/cache",
			"GET /svc/left/shared",
			"GET /svc/right/shared",
			"GET /svc/v1/orders/{}",
			"POST /svc/v1/events",
			"POST /svc/v1/orders",
			"POST /svc/v1/orders/operations",
			"PUT /svc/raw",
			"{unknown:dynamic} /svc/any",
		]);
	});

	/* @covers project-map:BEH-023 */
	/* @covers project-map:INV-004 */
	it("reads no registration off a same-named member of another value", async () => {
		const dir = await built("go-registrar");

		expect(await routeKeysOf(dir)).not.toContain("GET /svc/lookalike");
	});

	/* @covers project-map:BEH-023 */
	it("reads no registration out of a function literal nothing calls", async () => {
		const dir = await built("go-registrar");

		expect(await routeKeysOf(dir)).not.toContain("GET /svc/deferred");
	});

	/* @covers project-map:BEH-023 */
	it("grades a proven registration resolved", async () => {
		const dir = await built("go-registrar");

		expect(await routesOf(dir)).toContainEqual({
			method: "POST",
			path: "/svc/v1/orders",
			resolution: "resolved",
		});
	});
});

describe("a registrar whose parameter is not a router", () => {
	/* @covers project-map:BEH-023 */
	it("raises a mandatory diagnostic and yields no fact", async () => {
		const dir = await built("go-registrar-missing");

		expect(await routesOf(dir)).toEqual([]);
		expect(await diagnosticsOf(dir)).toContainEqual({
			code: "serve_root_unresolved",
			callee: "sample/internal/api.Register",
			count: 1,
		});
	});

	/* @covers project-map:BEH-023 */
	it("fails check mode on the code alone", async () => {
		const dir = await built("go-registrar-missing");

		expect(await runCli(dir, ["build", "--check"])).toBe(4);
	});
});
