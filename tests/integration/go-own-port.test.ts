import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { operationsOf } from "../support/operations.js";
import {
	createWorkspace,
	runCli,
	type Workspace,
} from "../support/workspace.js";

describe("a module id given to a client type the Go unit itself declares", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace("go-own-port");
		await runCli(workspace.dir, ["build"]);
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-055 */
	it("claims a call through a field typed by a port of the same package", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Bindings.Admit"),
		).toMatchObject({ moduleId: "svc.descriptors", callee: "IssueDescriptor" });
	});

	/* @covers project-map:DLT-055 */
	it("leaves a namesake declared in another package unclaimed", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(operations.map((entry) => entry.owner)).toEqual(["Bindings.Admit"]);
	});
});
