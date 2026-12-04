import type { RootContent } from "mdast";
import type {
	DetectionFact,
	EndpointFact,
	OutboundOperationFact,
} from "../../../core/domain/facts/fact.js";
import { isEndpointFact } from "../../../core/domain/facts/fact.js";
import type { ValueIr } from "../../../core/domain/facts/value-ir.js";
import type { DetectionSectionId } from "../../../core/domain/project-map.js";
import type { FactSet } from "../../detect/detect.use-case.js";
import { codeCell, heading, table } from "./mdast-helpers.js";

/**
 * The reworked detection rendered under its own section ids. A dependency keeps
 * the reason of its hole in the document; an endpoint whose route stayed a hole
 * names no route, so it lives in the facts artifact alone.
 */
export function renderDetectionSection(
	id: DetectionSectionId,
	facts: FactSet | null,
): RootContent[] {
	if (facts === null) {
		return [];
	}
	if (id === "endpoints") {
		return renderInbound(
			facts.facts.filter(isEndpointFact).filter(carriesRoute),
		);
	}
	return renderOutbound(facts.facts.filter(isOutbound));
}

/* templateOf collapses an all-literal template, so a path that is not a
 * literal carries at least one typed hole. */
function carriesRoute(fact: EndpointFact): boolean {
	return pathOf(fact)?.kind === "literal";
}

function isOutbound(fact: DetectionFact): fact is OutboundOperationFact {
	return fact.kind === "outbound_operation";
}

function renderInbound(facts: readonly EndpointFact[]): RootContent[] {
	if (facts.length === 0) {
		return [];
	}
	return [
		heading(2, "HTTP endpoints"),
		table(
			["Method", "Route", "Provenance", "Contracts"],
			facts.map((fact) => [
				codeCell(render(methodOf(fact))),
				codeCell(render(pathOf(fact))),
				codeCell([...fact.provenance].join(", ")),
				codeCell(fact.contract_refs.map((ref) => ref.contract_id).join(", ")),
			]),
		),
	];
}

function renderOutbound(
	facts: readonly OutboundOperationFact[],
): RootContent[] {
	if (facts.length === 0) {
		return [];
	}
	return [
		heading(2, "External dependencies"),
		table(
			["Owner", "Method", "Route", "Destination"],
			facts.map((fact) => [
				codeCell(fact.owner_operation),
				codeCell(render(methodOf(fact))),
				codeCell(routeOf(fact)),
				codeCell(destinationOf(fact)),
			]),
		),
	];
}

function methodOf(fact: DetectionFact): ValueIr | null {
	const variant = fact.operation.variants[0];
	return variant !== undefined && "http" in variant
		? variant.http.method
		: null;
}

function pathOf(fact: DetectionFact): ValueIr | null {
	const variant = fact.operation.variants[0];
	return variant !== undefined && "http" in variant ? variant.http.path : null;
}

function destinationOf(fact: OutboundOperationFact): string {
	const variant = fact.operation.variants[0];
	if (variant === undefined || !("http" in variant)) {
		return "";
	}
	const destination = variant.http.destination;
	if (destination === undefined) {
		return "";
	}
	if (destination.kind !== "unknown") {
		return render(destination.ref);
	}
	return fact.module_id === null
		? `unknown(${destination.reason})`
		: `module(${fact.module_id})`;
}

/**
 * A consumer half of project-map:BEH-012 holds no route of its own: what it
 * proves is the library operation it calls, so that is what the cell names.
 */
function routeOf(fact: OutboundOperationFact): string {
	const path = pathOf(fact);
	const callee = fact.callee_operation;
	const isInLibrary =
		path?.kind === "unknown" && path.reason === "operation_in_library";
	return fact.module_id !== null && isInLibrary && callee?.kind === "symbol"
		? `operation(${callee.display_name})`
		: render(path);
}

function render(value: ValueIr | null): string {
	if (value === null) {
		return "";
	}
	if (value.kind === "literal") {
		return value.value;
	}
	if (value.kind === "unknown") {
		return `unknown(${value.reason})`;
	}
	if (value.kind === "config_ref") {
		return `config(${value.ref.declaration}:${value.ref.path_segments.join(".")})`;
	}
	if (value.kind === "template") {
		return value.parts
			.map((part) => (typeof part === "string" ? part : render(part)))
			.join("");
	}
	return `(${value.kind})`;
}
