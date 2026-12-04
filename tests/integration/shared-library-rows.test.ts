import { readFile, writeFile } from "node:fs/promises";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	createWorkspace,
	runCli,
	type Workspace,
} from "../support/workspace.js";

async function dependencyRows(fixture: string): Promise<{
	readonly workspace: Workspace;
	readonly rows: readonly string[];
}> {
	const workspace = await createWorkspace(fixture);
	const configPath = path.join(workspace.dir, ".project-map.yaml");
	const config = await readFile(configPath, "utf8");
	await writeFile(
		configPath,
		config.replace("sections: []", "sections:\n  - interactions"),
	);
	await runCli(workspace.dir, ["build"]);
	const document = await readFile(
		path.join(workspace.dir, "PROJECT_MAP.md"),
		"utf8",
	);
	return { workspace, rows: document.split("\n") };
}

describe("a shared-library row of the external dependencies table", () => {
	let workspace: Workspace;

	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-051 */
	it("names the operation and the module of a consumer half", async () => {
		const built = await dependencyRows("go-shared-library");
		workspace = built.workspace;

		const row = built.rows.find((line) => line.includes("`Orders.Pay`"));

		expect(row).toContain("`operation(Charge)`");
		expect(row).toContain("`module(lib.billing)`");
	});

	/* @covers project-map:DLT-051 */
	it("keeps the proven route of a library half beside its module", async () => {
		const built = await dependencyRows("python-shared-library");
		workspace = built.workspace;

		const row = built.rows.find((line) =>
			line.includes("`AbstractSplitClient.get_order`"),
		);

		expect(row).toContain("`/orders/{}`");
		expect(row).toContain("`module(lib.split)`");
	});

	/* @covers project-map:DLT-051 */
	it("leaves an unresolved row carrying no module id as it was", async () => {
		const built = await dependencyRows("python-outbound-unresolved");
		workspace = built.workspace;

		const unresolved = built.rows.filter((line) => line.includes("unknown("));

		expect(unresolved.length).toBeGreaterThan(0);
		expect(built.rows.join("\n")).not.toContain("module(");
		expect(built.rows.join("\n")).not.toContain("operation(");
	});
});
