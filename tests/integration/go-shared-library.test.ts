import { readFile, writeFile } from "node:fs/promises";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { operationsOf } from "../support/operations.js";
import {
	createWorkspace,
	runCli,
	type Workspace,
} from "../support/workspace.js";

describe("the consumer half of a shared-library operation in a Go unit", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace("go-shared-library");
		await runCli(workspace.dir, ["build"]);
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-050 */
	it("claims a call through a field of the method receiver", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Orders.Pay"),
		).toMatchObject({
			moduleId: "lib.billing",
			callee: "Charge",
			method: "{unknown:operation_in_library}",
			path: "{unknown:operation_in_library}",
			destinations: ["{unknown:operation_in_library_root}"],
		});
	});

	/* @covers project-map:DLT-050 */
	it("claims a call through a chain of fields rooted at a parameter", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(operations.find((entry) => entry.owner === "Refund")).toMatchObject({
			moduleId: "lib.billing",
			callee: "Refund",
		});
	});

	/* @covers project-map:DLT-050 */
	it("gives a field of pointer type the identity of the type it points to", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "Orders.Close"),
		).toMatchObject({ moduleId: "lib.billing", callee: "Seal" });
	});

	/* @covers project-map:DLT-050 */
	it("emits nothing for a local variable, a foreign struct, a local interface and an alias another file binds elsewhere", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(operations.map((entry) => entry.owner).sort()).toEqual([
			"Orders.Close",
			"Orders.Pay",
			"Refund",
		]);
	});
});

describe("a Go unit declaring no module id", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace("go-shared-library");
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-050 */
	it("emits no consumer half", async () => {
		const configPath = path.join(workspace.dir, ".project-map.yaml");
		const declared = await readFile(configPath, "utf8");
		await writeFile(
			configPath,
			declared.replace(/detect:[\s\S]*?\n\noutput:/, "output:"),
		);

		await runCli(workspace.dir, ["build"]);

		expect(await operationsOf(workspace.dir)).toEqual([]);
	});
});
