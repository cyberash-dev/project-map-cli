import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { operationsOf } from "../support/operations.js";
import {
	createWorkspace,
	runCli,
	type Workspace,
} from "../support/workspace.js";

describe("a path handed to a Python sink as a local name bound to the path helper", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace("python-path-helper-name");
		await runCli(workspace.dir, ["build"]);
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-054 */
	it("is the argument of the helper call that bound the name", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "CardsClient.list_cards"),
		).toMatchObject({ method: "GET", path: "/api/v1/cards" });
	});

	/* @covers project-map:DLT-054 */
	it("keeps the holes of a formatted helper argument", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "CardsClient.get_card"),
		).toMatchObject({ path: "/api/v1/cards/{}" });
	});

	/* @covers project-map:DLT-054 */
	it("stays unknown where the name was bound by another member", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find((entry) => entry.owner === "CardsClient.by_other_helper")
				?.path,
		).not.toBe("/api/v1/signed");
	});

	/* @covers project-map:DLT-054 */
	it("stays unknown where the helper was called on another instance", async () => {
		const operations = await operationsOf(workspace.dir);

		expect(
			operations.find(
				(entry) => entry.owner === "CardsClient.by_foreign_instance",
			)?.path,
		).not.toBe("/api/v1/foreign");
	});

	/* @covers project-map:DLT-054 */
	it.each([
		["CardsClient.rebound", "/api/v1/first"],
		["CardsClient.bound_after_the_call", "/api/v1/late"],
	])(
		"stays unknown for %s, whose name the helper call does not reach",
		async (owner, helperPath) => {
			const operations = await operationsOf(workspace.dir);

			expect(operations.find((entry) => entry.owner === owner)?.path).not.toBe(
				helperPath,
			);
		},
	);
});
