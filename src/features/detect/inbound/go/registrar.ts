import type { Diagnostic } from "../../../../core/domain/facts/diagnostic.js";
import type { ValueIr } from "../../../../core/domain/facts/value-ir.js";
import type { AnalysisUnit } from "../../../../core/ports/analysis-unit.port.js";
import type { Registrar } from "../../../../core/ports/config.port.js";
import type {
	ISourceParser,
	ParsedFile,
} from "../../../../core/ports/parser.port.js";
import type { SyntaxNode } from "../../../../infrastructure/parser/ts-utils.js";
import { byteOffsetTable } from "../../index/anchors.js";
import {
	type GoPackage,
	type GoPackageIndex,
	goPackageIndex,
} from "../../index/go/packages.js";
import type { DraftEndpointFact } from "../../merge/merge-table.js";
import { canonicalPathIr } from "../../openapi/path-grammar.js";
import {
	anchorOf,
	endpointDraft,
	type Offsets,
	serveRootDiagnostic,
} from "./chi.js";
import {
	constantValue,
	enteredFrame,
	type Frame,
	symbolFrame,
} from "./route-table.js";

export type GoRegistrarRequest = {
	readonly unit: AnalysisUnit;
	readonly parser: ISourceParser;
	readonly registrars: readonly Registrar[];
};

export type GoRegistrarResult = {
	readonly facts: readonly DraftEndpointFact[];
	readonly diagnostics: readonly Diagnostic[];
};

const DYNAMIC: ValueIr = { kind: "unknown", reason: "dynamic" };

/** Echo's module path, with or without its major-version segment. */
const ECHO_ORIGIN = /(^|\/)github\.com\/labstack\/echo(\/v[0-9]+)?$/;

/** The types of the adapter a registration is written against. */
const ROUTER_TYPES: ReadonlySet<string> = new Set(["Echo", "Group"]);

const VERBS: ReadonlySet<string> = new Set([
	"CONNECT",
	"DELETE",
	"GET",
	"HEAD",
	"OPTIONS",
	"PATCH",
	"POST",
	"PUT",
	"TRACE",
]);

const GROUP = "Group";
const EXPLICIT_METHOD = "Add";
const EVERY_METHOD = "Any";

/** Where the router enters a body, and the prefix it already carries. */
type Entry = {
	readonly frame: Frame;
	readonly param: string;
	readonly field: string | null;
	readonly prefix: readonly ValueIr[];
};

type Walk = {
	readonly packages: GoPackageIndex;
	readonly offsets: Offsets;
	readonly visited: Set<string>;
	readonly drafts: DraftEndpointFact[];
};

/**
 * Routes registered on a router the unit never constructs: a framework builds
 * it and hands it to the declared function. The router is proven by the import
 * path its declared type resolves to, and a member is a registration only on a
 * value derived from it.
 */
export function detectGoRegistrars(
	request: GoRegistrarRequest,
): GoRegistrarResult {
	if (request.registrars.length === 0) {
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
	for (const declared of request.registrars) {
		const walk: Walk = { packages, offsets, visited: new Set(), drafts: [] };
		const entry = declaredEntry(declared, packages);
		if (entry !== null) {
			registrationsOf(entry, walk);
		}
		if (walk.drafts.length === 0) {
			diagnostics.push(serveRootDiagnostic(declared.function));
		}
		facts.push(...walk.drafts);
	}
	return { facts, diagnostics };
}

function declaredEntry(
	declared: Registrar,
	packages: GoPackageIndex,
): Entry | null {
	const frame = symbolFrame(declared.function, packages);
	const parameter =
		frame === null
			? undefined
			: parametersOf(frame.declaration)[declared.param];
	if (frame === null || parameter === undefined) {
		return null;
	}
	const type =
		declared.field === null
			? { text: parameter.type, pkg: frame.pkg }
			: fieldType(parameter.type, declared.field, frame.pkg, packages);
	if (type === null || !isRouterType(type.text, type.pkg)) {
		return null;
	}
	return {
		frame,
		param: parameter.name,
		field: declared.field,
		prefix: [{ kind: "literal", value: declared.mount }],
	};
}

type Parameter = { readonly name: string; readonly type: string };

/** Go lets several names share one declared type; each is its own position. */
function parametersOf(declaration: SyntaxNode): readonly Parameter[] {
	const list = declaration.childForFieldName("parameters");
	return (list?.namedChildren ?? []).flatMap((parameter) => {
		const type = parameter.childForFieldName("type")?.text ?? "";
		const names = parameter.namedChildren.filter(
			(child) => child.type === "identifier",
		);
		return names.map((name) => ({ name: name.text, type }));
	});
}

function unpointered(text: string): string {
	return text.startsWith("*") ? text.slice(1) : text;
}

/** The declared type of a field, with the package whose imports spell it. */
function fieldType(
	owner: string,
	field: string,
	pkg: GoPackage,
	packages: GoPackageIndex,
): { readonly text: string; readonly pkg: GoPackage } | null {
	const name = unpointered(owner);
	const cut = name.indexOf(".");
	const importPath = cut < 0 ? null : pkg.imports.pathOf(name.slice(0, cut));
	const declaring =
		cut < 0 ? pkg : importPath === null ? null : packages.forImport(importPath);
	const text = declaring?.declarations
		.typeOf(cut < 0 ? name : name.slice(cut + 1))
		?.fields.get(field);
	return declaring === null || declaring === undefined || text === undefined
		? null
		: { text, pkg: declaring };
}

function isRouterType(text: string, pkg: GoPackage): boolean {
	const name = unpointered(text);
	const cut = name.indexOf(".");
	const importPath = cut < 0 ? null : pkg.imports.pathOf(name.slice(0, cut));
	return (
		importPath !== null &&
		ECHO_ORIGIN.test(importPath) &&
		ROUTER_TYPES.has(name.slice(cut + 1))
	);
}

function registrationsOf(entry: Entry, walk: Walk): void {
	const body = entry.frame.declaration.childForFieldName("body");
	/* The prefix is part of the state: one helper handed two groups is two
	 * route sets, and the call-edge budget is what ends a recursion. */
	const key = [
		entry.frame.relPath,
		entry.frame.declaration.startIndex,
		entry.param,
		JSON.stringify(entry.prefix),
	].join("#");
	if (body === null || walk.visited.has(key)) {
		return;
	}
	walk.visited.add(key);
	const groups = new Map<string, readonly ValueIr[]>();
	const nodes: SyntaxNode[] = [];
	collectStatements(body, nodes);
	for (const node of nodes) {
		if (node.type === "call_expression") {
			readCall(node, entry, groups, walk);
		} else {
			bindGroups(node, entry, groups, walk);
		}
	}
}

const WALKED: ReadonlySet<string> = new Set([
	"call_expression",
	"short_var_declaration",
	"assignment_statement",
]);

/**
 * Calls and bindings in source order. A function literal is not entered: its
 * body runs only where something calls it, which this walk does not prove.
 */
function collectStatements(node: SyntaxNode, into: SyntaxNode[]): void {
	if (node.type === "func_literal") {
		return;
	}
	if (WALKED.has(node.type)) {
		into.push(node);
	}
	for (const child of node.namedChildren) {
		collectStatements(child, into);
	}
}

/** A name is the group its nearest preceding binding gave it. */
function bindGroups(
	statement: SyntaxNode,
	entry: Entry,
	groups: Map<string, readonly ValueIr[]>,
	walk: Walk,
): void {
	const left = statement.childForFieldName("left");
	const right = statement.childForFieldName("right");
	left?.namedChildren.forEach((target, index) => {
		const value = right?.namedChildren[index];
		const prefix =
			value === undefined ? null : prefixOf(value, entry, groups, walk);
		if (prefix === null) {
			groups.delete(target.text);
		} else {
			groups.set(target.text, prefix);
		}
	});
}

/** The prefix an expression carries where it is an anchored router. */
function prefixOf(
	node: SyntaxNode,
	entry: Entry,
	groups: ReadonlyMap<string, readonly ValueIr[]>,
	walk: Walk,
): readonly ValueIr[] | null {
	if (node.type === "identifier") {
		const isRoot = entry.field === null && node.text === entry.param;
		return isRoot ? entry.prefix : (groups.get(node.text) ?? null);
	}
	const operand = node.childForFieldName("operand");
	const field = node.childForFieldName("field");
	if (node.type === "selector_expression") {
		const isRoot =
			entry.field !== null &&
			operand?.text === entry.param &&
			field?.text === entry.field;
		return isRoot ? entry.prefix : null;
	}
	if (node.type !== "call_expression") {
		return null;
	}
	const member = memberCall(node);
	const parent =
		member === null || member.name !== GROUP
			? null
			: prefixOf(member.receiver, entry, groups, walk);
	return parent === null
		? null
		: [...parent, folded(member?.args[0], entry, walk)];
}

type MemberCall = {
	readonly receiver: SyntaxNode;
	readonly name: string;
	readonly args: readonly SyntaxNode[];
};

function memberCall(call: SyntaxNode): MemberCall | null {
	const callee = call.childForFieldName("function");
	const receiver = callee?.childForFieldName("operand");
	const name = callee?.childForFieldName("field");
	if (
		callee?.type !== "selector_expression" ||
		receiver === null ||
		receiver === undefined ||
		name === null ||
		name === undefined
	) {
		return null;
	}
	return {
		receiver,
		name: name.text,
		args: call.childForFieldName("arguments")?.namedChildren ?? [],
	};
}

function folded(
	node: SyntaxNode | undefined,
	entry: Entry,
	walk: Walk,
): ValueIr {
	return node === undefined
		? DYNAMIC
		: constantValue(node, entry.frame.pkg, walk.packages, new Set());
}

function readCall(
	call: SyntaxNode,
	entry: Entry,
	groups: ReadonlyMap<string, readonly ValueIr[]>,
	walk: Walk,
): void {
	const member = memberCall(call);
	const prefix =
		member === null ? null : prefixOf(member.receiver, entry, groups, walk);
	if (member === null || prefix === null) {
		enterCallee(call, entry, groups, walk);
		return;
	}
	const route = routeOf(member, entry, walk);
	if (route === null) {
		return;
	}
	walk.drafts.push(
		endpointDraft(
			canonicalPathIr([...prefix, route.path]),
			route.method,
			anchorOf(call, entry.frame.relPath, walk.offsets),
		),
	);
}

function routeOf(
	member: MemberCall,
	entry: Entry,
	walk: Walk,
): { readonly method: ValueIr; readonly path: ValueIr } | null {
	const [first, second] = member.args;
	if (VERBS.has(member.name)) {
		return {
			method: { kind: "literal", value: member.name },
			path: folded(first, entry, walk),
		};
	}
	if (member.name === EVERY_METHOD) {
		return { method: DYNAMIC, path: folded(first, entry, walk) };
	}
	return member.name === EXPLICIT_METHOD
		? {
				method: folded(first, entry, walk),
				path: folded(second, entry, walk),
			}
		: null;
}

/**
 * A call the unit resolves is entered where it is handed the declared
 * parameter or a router derived from it, under the prefix that argument held.
 */
function enterCallee(
	call: SyntaxNode,
	entry: Entry,
	groups: ReadonlyMap<string, readonly ValueIr[]>,
	walk: Walk,
): void {
	const callee = call.childForFieldName("function");
	const frame =
		callee === null ? null : enteredFrame(callee, entry.frame, walk);
	if (frame === null) {
		return;
	}
	const parameters = parametersOf(frame.declaration);
	const args = call.childForFieldName("arguments")?.namedChildren ?? [];
	args.forEach((arg, index) => {
		const parameter = parameters[index];
		if (parameter === undefined) {
			return;
		}
		const isCarrier =
			entry.field !== null &&
			arg.type === "identifier" &&
			arg.text === entry.param;
		const prefix = isCarrier
			? entry.prefix
			: prefixOf(arg, entry, groups, walk);
		if (prefix !== null) {
			registrationsOf(
				{
					frame,
					param: parameter.name,
					field: isCarrier ? entry.field : null,
					prefix,
				},
				walk,
			);
		}
	});
}
