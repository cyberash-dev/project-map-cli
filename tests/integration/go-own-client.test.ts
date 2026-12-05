import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { operationsOf } from "../support/operations.js";
import {
	createWorkspace,
	runCli,
	type Workspace,
} from "../support/workspace.js";

describe("a Go sink declared on a type the unit itself declares", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace("go-own-client");
		await runCli(workspace.dir, ["build"]);
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-053 */
	it("claims the wrapper call of the declared type and reads the record a composite literal bound", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Client.CreateOrder"),
		).toMatchObject({ method: "POST", path: "/api/v1/orders" });
	});

	/* @covers project-map:DLT-053 */
	it("folds a net/http verb constant and a path rendered by fmt.Sprintf from a literal format", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Client.GetOrder"),
		).toMatchObject({ method: "GET", path: "/api/v1/merchants/{}/orders/{}" });
	});

	/* @covers project-map:DLT-053 */
	it("reads an escaped percent sign as itself and an indexed verb as a hole", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Client.GetDiscount"),
		).toMatchObject({ path: "/api/v1/orders/{}/discount/100%" });
	});

	/* @covers project-map:DLT-053 */
	it("keeps a format that is not a literal and a verb that is not a constant typed unknown", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Client.Dynamic"),
		).toMatchObject({
			method: "{unknown:dynamic}",
			path: "/{unknown:dynamic}",
		});
	});

	/* @covers project-map:DLT-053 */
	it("claims nothing on another type of the same package with a member of the same name", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(operations.map((entry) => entry.owner).sort()).toEqual([
			"Client.CreateOrder",
			"Client.Dynamic",
			"Client.GetDiscount",
			"Client.GetOrder",
		]);
	});
});
