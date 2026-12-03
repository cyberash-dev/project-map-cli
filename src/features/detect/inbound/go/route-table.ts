import type { Diagnostic } from "../../../../core/domain/facts/diagnostic.js";
import type { ValueIr } from "../../../../core/domain/facts/value-ir.js";
import type { AnalysisUnit } from "../../../../core/ports/analysis-unit.port.js";
import type { RouteTable } from "../../../../core/ports/config.port.js";
import type {
	ISourceParser,
	ParsedFile,
} from "../../../../core/ports/parser.port.js";
import type { SyntaxNode } from "../../../../infrastructure/parser/ts-utils.js";
import { byteOffsetTable } from "../../index/anchors.js";
import { goOriginMatches } from "../../index/go/imports.js";
import {
	type GoPackage,
	type GoPackageIndex,
	goPackageIndex,
} from "../../index/go/packages.js";
import type { DraftEndpointFact } from "../../merge/merge-table.js";
import { canonicalPathIr } from "../../openapi/path-grammar.js";
import { foldGoValue } from "../../value/go-value.js";
import {
	anchorOf,
	endpointDraft,
	type Offsets,
	serveRootDiagnostic,
} from "./chi.js";
import { carriesResult, returnOperands } from "./serve-root.js";

export type GoRouteTableRequest = {
	readonly unit: AnalysisUnit;
	readonly parser: ISourceParser;
	readonly routeTables: readonly RouteTable[];
};

export type GoRouteTableResult = {
	readonly facts: readonly DraftEndpointFact[];
	readonly diagnostics: readonly Diagnostic[];
};

/** The bound project-map:CTR-007 fixes for one proof path. */
const CALL_EDGE_BUDGET = 3;

const DYNAMIC: ValueIr = { kind: "unknown", reason: "dynamic" };

const STANDARD_HTTP = "net/http";

/** The method constants `net/http` declares, which no analysis unit holds. */
const STANDARD_METHODS: ReadonlyMap<string, string> = new Map([
	["MethodGet", "GET"],
	["MethodHead", "HEAD"],
	["MethodPost", "POST"],
	["MethodPut", "PUT"],
	["MethodPatch", "PATCH"],
	["MethodDelete", "DELETE"],
	["MethodConnect", "CONNECT"],
	["MethodOptions", "OPTIONS"],
	["MethodTrace", "TRACE"],
]);

type RecordType = {
	readonly importPath: string;
	readonly name: string;
};

/** The declaration a value is being folded inside. */
export type Frame = {
	readonly pkg: GoPackage;
	readonly relPath: string;
	readonly declaration: SyntaxNode;
	readonly receiver: { readonly name: string; readonly type: string } | null;
	readonly edges: number;
};

type RecordSite = {
	readonly literal: SyntaxNode;
	readonly frame: Frame;
};

type Fold = {
	readonly packages: GoPackageIndex;
	readonly record: RecordType;
	readonly visited: Set<string>;
};

/**
 * Routes a framework outside the unit registers from a table one declared
 * function returns. The records are proven at the declared position; nothing is
 * read off the spelling of a type or of a field.
 */
export function detectGoRouteTables(
	request: GoRouteTableRequest,
): GoRouteTableResult {
	if (request.routeTables.length === 0) {
		return { facts: [], diagnostics: [] };
	}
	const files: ParsedFile[] = [];
	const offsets = new Map<string, ReturnType<typeof byteOffsetTable>>();
	for (const source of request.unit.sources) {
		if (!source.path.endsWith(".go")) {
			continue;
		}
		const file = request.parser.parse("go", source.text, source.path);
		if (file !== null) {
			files.push(file);
			offsets.set(source.path, byteOffsetTable(source.text));
		}
	}
	const packages = goPackageIndex(files);
	const facts: DraftEndpointFact[] = [];
	const diagnostics: Diagnostic[] = [];
	for (const entry of request.routeTables) {
		const drafts = draftsOf(entry, packages, offsets);
		if (drafts.length === 0) {
			diagnostics.push(serveRootDiagnostic(entry.function));
		}
		facts.push(...drafts);
	}
	return { facts, diagnostics };
}

function draftsOf(
	entry: RouteTable,
	packages: GoPackageIndex,
	offsets: Offsets,
): readonly DraftEndpointFact[] {
	const frame = declaredFrame(entry, packages);
	const record = recordTypeOf(entry.record);
	if (frame === null || record === null) {
		return [];
	}
	const fold: Fold = { packages, record, visited: new Set() };
	return returnOperands(frame.declaration, entry.result)
		.flatMap((operand) => recordsOf(operand, frame, fold))
		.flatMap((site) => recordDrafts(site, entry, packages, offsets));
}

function recordTypeOf(symbol: string): RecordType | null {
	const cut = symbol.lastIndexOf(".");
	if (cut <= symbol.lastIndexOf("/") || cut === symbol.length - 1) {
		return null;
	}
	return { importPath: symbol.slice(0, cut), name: symbol.slice(cut + 1) };
}

/**
 * Resolves the declared symbol to the one declaration it names. An import path
 * carries dots of its own, so the package ends at the first dot after the last
 * slash, and what follows is a function or a receiver type and its method.
 */
function declaredFrame(
	entry: RouteTable,
	packages: GoPackageIndex,
): Frame | null {
	const frame = symbolFrame(entry.function, packages);
	return frame !== null && carriesResult(frame.declaration, entry.result)
		? frame
		: null;
}

/** The one declaration an import-qualified function or method symbol names. */
export function symbolFrame(
	symbol: string,
	packages: GoPackageIndex,
): Frame | null {
	const slash = symbol.lastIndexOf("/");
	const [last, ...names] = symbol.slice(slash + 1).split(".");
	if (last === undefined || names.length === 0 || names.length > 2) {
		return null;
	}
	const [found, ...rest] = packages.matchesFor(
		`${symbol.slice(0, slash + 1)}${last}`,
	);
	if (found === undefined || rest.length > 0) {
		return null;
	}
	const [first, second] = names;
	return second === undefined
		? functionFrame(found, first ?? "", 0)
		: methodFrame(found, first ?? "", second, 0);
}

function functionFrame(
	pkg: GoPackage,
	name: string,
	edges: number,
): Frame | null {
	const declaration = pkg.declarations.functionOf(name);
	const relPath = pkg.declarations.fileOf(`func:${name}`);
	if (declaration === null || relPath === null) {
		return null;
	}
	return { pkg, relPath, declaration, receiver: null, edges };
}

function methodFrame(
	pkg: GoPackage,
	type: string,
	name: string,
	edges: number,
): Frame | null {
	const declaration = pkg.declarations.methodOf(type, name);
	const relPath = pkg.declarations.fileOf(`method:${type}.${name}`);
	if (declaration === null || relPath === null) {
		return null;
	}
	const bound = declaration
		.childForFieldName("receiver")
		?.namedChildren[0]?.childForFieldName("name");
	return {
		pkg,
		relPath,
		declaration,
		receiver: { name: bound?.text ?? "", type },
		edges,
	};
}

/** The record literals an expression holds, in source order. */
function recordsOf(
	node: SyntaxNode,
	frame: Frame,
	fold: Fold,
): readonly RecordSite[] {
	switch (node.type) {
		case "parenthesized_expression":
		case "variadic_argument":
		case "literal_element":
			return node.namedChildren.flatMap((inner) =>
				recordsOf(inner, frame, fold),
			);
		case "composite_literal":
			return literalRecords(node, frame, fold);
		case "identifier":
			return boundRecords(node, frame, fold);
		case "call_expression":
			return calledRecords(node, frame, fold);
		default:
			return [];
	}
}

function literalRecords(
	literal: SyntaxNode,
	frame: Frame,
	fold: Fold,
): readonly RecordSite[] {
	const type = literal.childForFieldName("type");
	if (type === null) {
		return [];
	}
	if (isRecordType(type, frame, fold)) {
		return [{ literal, frame }];
	}
	const element = type.childForFieldName("element");
	if (element === null || !isRecordType(element, frame, fold)) {
		return [];
	}
	const body = literal.childForFieldName("body");
	return (body?.namedChildren ?? []).flatMap((child) => {
		const inner =
			child.type === "literal_element" ? child.namedChildren[0] : child;
		if (inner === undefined) {
			return [];
		}
		return inner.type === "literal_value"
			? [{ literal: inner, frame }]
			: recordsOf(inner, frame, fold);
	});
}

/** Whether a type node names the declared record by the path it resolves to. */
function isRecordType(type: SyntaxNode, frame: Frame, fold: Fold): boolean {
	if (type.type === "type_identifier") {
		return (
			type.text === fold.record.name &&
			fold.packages
				.matchesFor(fold.record.importPath)
				.some((pkg) => pkg.directory === frame.pkg.directory)
		);
	}
	if (type.type !== "qualified_type") {
		return false;
	}
	const qualifier = type.childForFieldName("package");
	const name = type.childForFieldName("name");
	const importPath =
		qualifier === null ? null : frame.pkg.imports.pathOf(qualifier.text);
	return (
		importPath !== null &&
		name?.text === fold.record.name &&
		goOriginMatches(fold.record.importPath, importPath)
	);
}

/**
 * Every value the enclosing body binds the name to. A table extended in a
 * branch holds the records of every branch, so no binding wins over another.
 */
function boundRecords(
	name: SyntaxNode,
	frame: Frame,
	fold: Fold,
): readonly RecordSite[] {
	const key = `${frame.relPath}#${frame.declaration.startIndex}#${name.text}`;
	const body = frame.declaration.childForFieldName("body");
	if (fold.visited.has(key) || body === null) {
		return [];
	}
	fold.visited.add(key);
	const found: RecordSite[] = [];
	collectBindings(body, name.text, (value) => {
		found.push(...recordsOf(value, frame, fold));
	});
	return found;
}

function collectBindings(
	node: SyntaxNode,
	name: string,
	visit: (value: SyntaxNode) => void,
): void {
	if (node.type === "func_literal") {
		return;
	}
	const bindsNames =
		node.type === "short_var_declaration" ||
		node.type === "assignment_statement";
	const left = bindsNames ? node.childForFieldName("left") : null;
	const right = bindsNames ? node.childForFieldName("right") : null;
	if (left !== null && right !== null) {
		left.namedChildren.forEach((target, index) => {
			const value = right.namedChildren[index];
			if (target.text === name && value !== undefined) {
				visit(value);
			}
		});
	}
	if (
		node.type === "var_spec" &&
		node.childForFieldName("name")?.text === name
	) {
		const value = node.childForFieldName("value")?.namedChildren[0];
		if (value !== undefined) {
			visit(value);
		}
	}
	for (const child of node.namedChildren) {
		collectBindings(child, name, visit);
	}
}

function calledRecords(
	call: SyntaxNode,
	frame: Frame,
	fold: Fold,
): readonly RecordSite[] {
	const callee = call.childForFieldName("function");
	const args = call.childForFieldName("arguments")?.namedChildren ?? [];
	if (callee === null) {
		return [];
	}
	if (callee.type === "identifier" && callee.text === "append") {
		return args.flatMap((arg) => recordsOf(arg, frame, fold));
	}
	const entered = enteredFrame(callee, frame, fold);
	if (entered === null) {
		return [];
	}
	const key = `${entered.relPath}#${entered.declaration.startIndex}`;
	if (fold.visited.has(key)) {
		return [];
	}
	fold.visited.add(key);
	return returnOperands(entered.declaration, 0).flatMap((operand) =>
		recordsOf(operand, entered, fold),
	);
}

/** The declaration a callee names, where the unit resolves it within budget. */
export function enteredFrame(
	callee: SyntaxNode,
	frame: Frame,
	fold: { readonly packages: GoPackageIndex },
): Frame | null {
	const edges = frame.edges + 1;
	if (edges > CALL_EDGE_BUDGET) {
		return null;
	}
	if (callee.type === "identifier") {
		return functionFrame(frame.pkg, callee.text, edges);
	}
	if (callee.type !== "selector_expression") {
		return null;
	}
	const operand = callee.childForFieldName("operand");
	const field = callee.childForFieldName("field");
	if (operand === null || field === null || operand.type !== "identifier") {
		return null;
	}
	if (frame.receiver !== null && operand.text === frame.receiver.name) {
		return methodFrame(frame.pkg, frame.receiver.type, field.text, edges);
	}
	const importPath = frame.pkg.imports.pathOf(operand.text);
	const imported =
		importPath === null ? null : fold.packages.forImport(importPath);
	return imported === null ? null : functionFrame(imported, field.text, edges);
}

function recordDrafts(
	site: RecordSite,
	entry: RouteTable,
	packages: GoPackageIndex,
	offsets: Offsets,
): readonly DraftEndpointFact[] {
	const fields = keyedFields(site.literal);
	const pathNode = fields.get(entry.pathField);
	const path = canonicalPathIr([
		{ kind: "literal", value: entry.mount },
		pathNode === undefined
			? { kind: "literal", value: "" }
			: constantValue(pathNode, site.frame.pkg, packages, new Set()),
	]);
	const anchor = anchorOf(site.literal, site.frame.relPath, offsets);
	return methodsOf(fields, entry, site.frame.pkg, packages).map((method) =>
		endpointDraft(path, method, anchor),
	);
}

function keyedFields(literal: SyntaxNode): ReadonlyMap<string, SyntaxNode> {
	const body =
		literal.type === "literal_value"
			? literal
			: literal.childForFieldName("body");
	const fields = new Map<string, SyntaxNode>();
	for (const element of body?.namedChildren ?? []) {
		if (element.type !== "keyed_element") {
			continue;
		}
		const key = element.childForFieldName("key") ?? element.namedChildren[0];
		const value =
			element.childForFieldName("value") ?? element.namedChildren[1];
		if (
			key !== undefined &&
			key !== null &&
			value !== undefined &&
			value !== null
		) {
			fields.set(key.text, unwrapped(value));
		}
	}
	return fields;
}

function unwrapped(node: SyntaxNode): SyntaxNode {
	return node.type === "literal_element"
		? (node.namedChildren[0] ?? node)
		: node;
}

/**
 * Folds an expression through the constants the unit declares: one of the
 * enclosing package, or one of a package the unit holds under an import.
 */
export function constantValue(
	node: SyntaxNode,
	pkg: GoPackage,
	packages: GoPackageIndex,
	seen: Set<string>,
): ValueIr {
	return foldGoValue(node, (name) => {
		const target = constantTarget(name, pkg, packages);
		if (target === null) {
			return standardMethod(name, pkg);
		}
		const key = `${target.pkg.directory}#${target.name}`;
		const declared = target.pkg.declarations.constOf(target.name);
		if (declared === null || seen.has(key)) {
			return null;
		}
		return constantValue(
			declared,
			target.pkg,
			packages,
			new Set([...seen, key]),
		);
	});
}

function constantTarget(
	node: SyntaxNode,
	pkg: GoPackage,
	packages: GoPackageIndex,
): { readonly pkg: GoPackage; readonly name: string } | null {
	if (node.type === "identifier") {
		return { pkg, name: node.text };
	}
	const selected = qualifiedName(node, pkg);
	const imported =
		selected === null ? null : packages.forImport(selected.importPath);
	return selected === null || imported === null
		? null
		: { pkg: imported, name: selected.name };
}

function qualifiedName(
	node: SyntaxNode,
	pkg: GoPackage,
): { readonly importPath: string; readonly name: string } | null {
	if (node.type !== "selector_expression") {
		return null;
	}
	const operand = node.childForFieldName("operand");
	const field = node.childForFieldName("field");
	const importPath =
		operand === null || operand.type !== "identifier"
			? null
			: pkg.imports.pathOf(operand.text);
	return importPath === null || field === null
		? null
		: { importPath, name: field.text };
}

function standardMethod(node: SyntaxNode, pkg: GoPackage): ValueIr | null {
	const selected = qualifiedName(node, pkg);
	const method =
		selected !== null && selected.importPath === STANDARD_HTTP
			? STANDARD_METHODS.get(selected.name)
			: undefined;
	return method === undefined ? null : { kind: "literal", value: method };
}

/** The methods a record declares, read from the first declared field it assigns. */
function methodsOf(
	fields: ReadonlyMap<string, SyntaxNode>,
	entry: RouteTable,
	pkg: GoPackage,
	packages: GoPackageIndex,
): readonly ValueIr[] {
	const assigned = entry.methodFields
		.map((name) => fields.get(name))
		.find((node) => node !== undefined);
	if (assigned === undefined) {
		return [DYNAMIC];
	}
	if (assigned.type !== "composite_literal") {
		return [constantValue(assigned, pkg, packages, new Set())];
	}
	const members = (assigned.childForFieldName("body")?.namedChildren ?? []).map(
		(member) => constantValue(unwrapped(member), pkg, packages, new Set()),
	);
	return members.length === 0 ? [DYNAMIC] : members;
}
