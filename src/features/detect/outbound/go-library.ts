import type { ValueIr } from "../../../core/domain/facts/value-ir.js";
import type { ModuleIdMapping } from "../../../core/ports/config.port.js";
import {
	findAll,
	rootOf,
	type SyntaxNode,
} from "../../../infrastructure/parser/ts-utils.js";
import { byteOffsetTable } from "../index/anchors.js";
import type { GoImportIndex } from "../index/go/imports.js";
import type { GoPackageIndex } from "../index/go/packages.js";
import type { GoModule } from "./go-scope.js";
import { type DraftOutboundFact, outboundDraft } from "./ladder.js";
import { symbolOf } from "./library.js";

export type GoConsumerRequest = {
	readonly modules: readonly GoModule[];
	readonly packages: GoPackageIndex;
	readonly moduleIds: readonly ModuleIdMapping[];
};

type Resolution = GoConsumerRequest & {
	readonly importsOf: ReadonlyMap<string, GoImportIndex>;
};

/** A type as written, with the file imports its qualifier resolves through. */
type TypeRef = {
	readonly text: string;
	readonly directory: string;
	readonly imports: GoImportIndex;
};

const IN_LIBRARY: ValueIr = { kind: "unknown", reason: "operation_in_library" };

/**
 * The consumer half of project-map:BEH-012 for Go, as project-map:DLT-050
 * extends it: a call through fields of the receiver or of a parameter whose
 * last declared type is a client the configuration maps to a module.
 */
export function goConsumerHalves(
	request: GoConsumerRequest,
): readonly DraftOutboundFact[] {
	if (request.moduleIds.length === 0) {
		return [];
	}
	const importsOf = new Map(
		request.modules.map((module) => [module.file.relPath, module.imports]),
	);
	return request.modules.flatMap((module) =>
		declarationsOf(module).flatMap((declaration) =>
			halvesOfDeclaration(declaration, module, { ...request, importsOf }),
		),
	);
}

function declarationsOf(module: GoModule): readonly SyntaxNode[] {
	return rootOf(module.file.tree).namedChildren.filter(
		(node) =>
			node.type === "function_declaration" ||
			node.type === "method_declaration",
	);
}

function halvesOfDeclaration(
	declaration: SyntaxNode,
	module: GoModule,
	request: Resolution,
): readonly DraftOutboundFact[] {
	const body = declaration.childForFieldName("body");
	if (body === null) {
		return [];
	}
	const roots = rootsOf(declaration, body);
	const owner = ownerOf(declaration);
	const offsets = byteOffsetTable(module.file.content);
	const anchorOf = (node: SyntaxNode) => ({
		path: module.file.relPath,
		start_byte: offsets.byteOffsetAt(node.startIndex),
		end_byte: offsets.byteOffsetAt(node.endIndex),
	});
	const facts: DraftOutboundFact[] = [];
	for (const call of findAll(body, (node) => node.type === "call_expression")) {
		const callee = call.childForFieldName("function");
		const reached = callee === null ? null : reachedMember(callee);
		const moduleId =
			reached === null ? null : moduleIdOf(reached, roots, module, request);
		if (callee === null || reached === null || moduleId === null) {
			continue;
		}
		facts.push(
			outboundDraft({
				provenance: "declared",
				method: IN_LIBRARY,
				path: IN_LIBRARY,
				destinations: [
					{ kind: "unknown", reason: "operation_in_library_root" },
				],
				ownerOperation: owner,
				anchor: anchorOf(call),
				join: {
					moduleId,
					calleeOperation: symbolOf(anchorOf(callee), reached.member),
				},
			}),
		);
	}
	return facts;
}

/**
 * The receiver and the parameters, by name. A name the body binds again no
 * longer carries its declared type, so it roots no chain.
 */
function rootsOf(
	declaration: SyntaxNode,
	body: SyntaxNode,
): ReadonlyMap<string, string> {
	const roots = new Map<string, string>();
	const lists = [
		declaration.childForFieldName("receiver"),
		declaration.childForFieldName("parameters"),
	];
	for (const list of lists) {
		for (const parameter of list?.namedChildren ?? []) {
			const type = parameter.childForFieldName("type");
			if (parameter.type !== "parameter_declaration" || type === null) {
				continue;
			}
			for (const name of identifiersOf(parameter)) {
				roots.set(name, type.text);
			}
		}
	}
	for (const rebound of reboundNames(body)) {
		roots.delete(rebound);
	}
	return roots;
}

function reboundNames(body: SyntaxNode): readonly string[] {
	const names: string[] = [];
	for (const binding of findAll(
		body,
		(node) =>
			node.type === "short_var_declaration" ||
			node.type === "var_spec" ||
			node.type === "range_clause",
	)) {
		names.push(
			...identifiersOf(
				binding.type === "var_spec"
					? binding
					: binding.childForFieldName("left"),
			),
		);
	}
	return names;
}

/** The names a declaration binds: its direct identifier children. */
function identifiersOf(node: SyntaxNode | null): readonly string[] {
	return (node?.namedChildren ?? [])
		.filter((child) => child.type === "identifier")
		.map((child) => child.text);
}

function ownerOf(declaration: SyntaxNode): string {
	const name = declaration.childForFieldName("name")?.text ?? "";
	const receiver = declaration
		.childForFieldName("receiver")
		?.namedChildren[0]?.childForFieldName("type");
	return receiver === null || receiver === undefined
		? name
		: `${unpointer(receiver.text)}.${name}`;
}

type ReachedMember = {
	readonly root: string;
	readonly fields: readonly string[];
	readonly member: string;
};

/** `<name>.<field>....<member>`, or null where the chain holds anything else. */
function reachedMember(callee: SyntaxNode): ReachedMember | null {
	if (callee.type !== "selector_expression") {
		return null;
	}
	const member = callee.childForFieldName("field");
	const fields: string[] = [];
	let cursor = callee.childForFieldName("operand");
	while (cursor !== null && cursor.type === "selector_expression") {
		const field = cursor.childForFieldName("field");
		if (field === null) {
			return null;
		}
		fields.unshift(field.text);
		cursor = cursor.childForFieldName("operand");
	}
	if (member === null || cursor === null || cursor.type !== "identifier") {
		return null;
	}
	return { root: cursor.text, fields, member: member.text };
}

function moduleIdOf(
	reached: ReachedMember,
	roots: ReadonlyMap<string, string>,
	module: GoModule,
	request: Resolution,
): string | null {
	const declared = roots.get(reached.root);
	if (declared === undefined) {
		return null;
	}
	let type: TypeRef | null = {
		text: declared,
		directory: module.directory,
		imports: module.imports,
	};
	for (const field of reached.fields) {
		type = type === null ? null : fieldType(type, field, request);
	}
	if (type === null) {
		return null;
	}
	const identity = identityOf(type);
	const local = localIdentityOf(type);
	return (
		request.moduleIds.find(
			(mapping) =>
				mapping.type === identity ||
				(local !== null &&
					(mapping.type === local || mapping.type.endsWith(`/${local}`))),
		)?.moduleId ?? null
	);
}

/** The declared type of a field, read from the struct the unit declares. */
function fieldType(
	owner: TypeRef,
	field: string,
	{ packages, importsOf }: Resolution,
): TypeRef | null {
	const { qualifier, bare } = splitType(owner.text);
	const importPath =
		qualifier === null ? null : owner.imports.pathOf(qualifier);
	const target =
		qualifier === null
			? packages.at(owner.directory)
			: importPath === null
				? null
				: packages.forImport(importPath);
	const declared = target?.declarations.typeOf(bare);
	const text = declared?.fields.get(field);
	const imports =
		declared === null || declared === undefined
			? undefined
			: importsOf.get(declared.file);
	if (target === null || target === undefined) {
		return null;
	}
	return text === undefined || imports === undefined
		? null
		: { text, directory: target.directory, imports };
}

/** Import path and name; a type the unit itself declares has no such identity. */
function identityOf(type: TypeRef): string | null {
	const { qualifier, bare } = splitType(type.text);
	const importPath = qualifier === null ? null : type.imports.pathOf(qualifier);
	return importPath === null ? null : `${importPath}.${bare}`;
}

/**
 * `<directory>.<Type>` of a type the unit itself declares: it has no import
 * path of its own, so a configured type names it by the end of its path.
 */
function localIdentityOf(type: TypeRef): string | null {
	const { qualifier, bare } = splitType(type.text);
	return qualifier === null ? `${type.directory}.${bare}` : null;
}

function splitType(text: string): {
	readonly qualifier: string | null;
	readonly bare: string;
} {
	const plain = unpointer(text);
	const cut = plain.indexOf(".");
	return cut < 0
		? { qualifier: null, bare: plain }
		: { qualifier: plain.slice(0, cut), bare: plain.slice(cut + 1) };
}

function unpointer(text: string): string {
	return text.startsWith("*") ? text.slice(1) : text;
}
