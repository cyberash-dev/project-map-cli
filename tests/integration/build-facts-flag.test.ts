import { access, readFile, writeFile } from "node:fs/promises";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	createWorkspace,
	runCli,
	type Workspace,
} from "../support/workspace.js";

async function exists(file: string): Promise<boolean> {
	return access(file).then(
		() => true,
		() => false,
	);
}

describe("build over a configuration declaring no facts path", () => {
	let workspace: Workspace;

	beforeEach(async () => {
		workspace = await createWorkspace("go-shared-library");
		const configPath = path.join(workspace.dir, ".project-map.yaml");
		const declared = await readFile(configPath, "utf8");
		await writeFile(
			configPath,
			declared.replace("  facts: .project-map/facts.json\n", ""),
		);
	});
	afterEach(async () => {
		await workspace.dispose();
	});

	/* @covers project-map:DLT-052 */
	it("writes no facts artifact without the flag", async () => {
		await runCli(workspace.dir, ["build"]);

		expect(
			await exists(path.join(workspace.dir, ".project-map/facts.json")),
		).toBe(false);
	});

	/* @covers project-map:DLT-052 */
	it("writes the artifact and its sidecar at the path the flag names", async () => {
		await runCli(workspace.dir, ["build", "--facts", "out/svc.facts.json"]);

		expect(
			await readFile(path.join(workspace.dir, "out/svc.facts.json"), "utf8"),
		).toContain('"outbound_operation"');
		expect(
			await exists(path.join(workspace.dir, "out/svc.facts.meta.json")),
		).toBe(true);
		expect(
			await exists(path.join(workspace.dir, ".project-map/facts.json")),
		).toBe(false);
	});
});
