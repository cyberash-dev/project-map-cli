import type { Diagnostic } from "../../core/domain/facts/diagnostic.js";
import type { DetectionFact } from "../../core/domain/facts/fact.js";
import type { AnalysisUnit } from "../../core/ports/analysis-unit.port.js";
import type { OpenApiConfig } from "../../core/ports/config.port.js";
import type { IOpenApiReader } from "../../core/ports/openapi.port.js";
import type { ISourceParser } from "../../core/ports/parser.port.js";
import type { DetectConfig } from "../../core/ports/config.port.js";
import { detectGoRouterRoutes } from "./inbound/go/chi.js";
import { detectGoRegistrars } from "./inbound/go/registrar.js";
import { detectGoRouteTables } from "./inbound/go/route-table.js";
import { detectPythonDslRoutes } from "./inbound/python-dsl.js";
import {
	type DraftEndpointFact,
	finalizeEndpointFacts,
	finalizeOutboundFacts,
} from "./merge/merge-table.js";
import { ingestServedContracts } from "./openapi/ingest.js";
import { detectGoOutbound } from "./outbound/go.js";
import { detectPythonOutbound } from "./outbound/python.js";
import { coverageOf } from "./merge/coverage.js";
import { crossCheckDiagnostics } from "./merge/cross-check.js";
import { FACTS_SCHEMA_VERSION } from "./render/artifact.js";

export type FactSet = {
	readonly facts: readonly DetectionFact[];
	readonly diagnostics: readonly Diagnostic[];
	readonly coverage: Readonly<Record<string, string | number>>;
};

export type DetectRequest = {
	readonly unit: AnalysisUnit;
	readonly openapi: OpenApiConfig;
	readonly detect: DetectConfig;
};

/**
 * Pure over the analysis unit: no filesystem, no clock, no environment. The
 * composition root materializes the unit and this use case never widens it.
 */
export class DetectFactsUseCase {
	constructor(
		private readonly reader: IOpenApiReader,
		private readonly parser: ISourceParser,
	) {}

	/** The routes each code-side inbound detector proves, Python first. */
	private codeRegistrations(request: DetectRequest): {
		readonly facts: readonly DraftEndpointFact[];
		readonly diagnostics: readonly Diagnostic[];
	} {
		const scope = { unit: request.unit, parser: this.parser };
		const inbound = request.detect.inbound;
		const routers = {
			...scope,
			routers: inbound.routers,
			serveRoots: inbound.serveRoots,
		};
		const results = [
			detectPythonDslRoutes(routers),
			detectGoRouterRoutes(routers),
			detectGoRouteTables({ ...scope, routeTables: inbound.routeTables }),
			detectGoRegistrars({ ...scope, registrars: inbound.registrars }),
		];
		return {
			facts: results.flatMap((result) => result.facts),
			diagnostics: results.flatMap((result) => result.diagnostics),
		};
	}

	execute(request: DetectRequest): FactSet {
		const inventory = ingestServedContracts({
			unit: request.unit,
			serves: request.openapi.serves,
			reader: this.reader,
			schemaVersion: FACTS_SCHEMA_VERSION,
		});

		const routed = this.codeRegistrations(request);
		/*
		 * Stage three: the inventory and the code registrations are reconciled
		 * by semantic core rather than raced, so a route declared in both
		 * carries one fact with both provenances.
		 */
		const endpoints = finalizeEndpointFacts({
			drafts: [...inventory.drafts, ...routed.facts],
			schemaVersion: FACTS_SCHEMA_VERSION,
			repositoryIdentity: request.unit.repositoryIdentity,
		});

		const outbound = detectPythonOutbound({
			unit: request.unit,
			parser: this.parser,
			sinks: request.detect.outbound.sinks,
			registry: request.detect.outbound.registry,
			moduleIds: request.detect.outbound.moduleIds,
			consumes: request.openapi.consumes,
		});
		const goOutbound = detectGoOutbound({
			unit: request.unit,
			parser: this.parser,
			sinks: request.detect.outbound.sinks,
			moduleIds: request.detect.outbound.moduleIds,
		});
		const operations = finalizeOutboundFacts({
			drafts: [...outbound.facts, ...goOutbound.facts],
			schemaVersion: FACTS_SCHEMA_VERSION,
			repositoryIdentity: request.unit.repositoryIdentity,
		});

		return {
			facts: [...endpoints, ...operations],
			diagnostics: [
				...inventory.diagnostics,
				...routed.diagnostics,
				...outbound.diagnostics,
				...goOutbound.diagnostics,
				...crossCheckDiagnostics({
					endpoints,
					hasInventory: request.openapi.serves.length > 0,
				}),
			],
			coverage: coverageOf({
				endpoints,
				operations,
				hasInventory: request.openapi.serves.length > 0,
				hasOutboundShape:
					request.detect.outbound.sinks.length > 0 ||
					request.openapi.consumes.length > 0,
			}),
		};
	}
}
