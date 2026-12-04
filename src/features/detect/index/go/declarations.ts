import type { ParsedFile } from "../../../../core/ports/parser.port.js";
import {
	findAll,
	rootOf,
	type SyntaxNode,
} from "../../../../infrastructure/parser/ts-utils.js";

export type GoTypeDeclaration = {
	readonly name: string;
	/** Types embedded without a field name, which is how Go composes behavior. */
	readonly embedded: readonly string[];
	/** Named fields with their declared type as written in this package. */
	readonly fields: ReadonlyMap<string, string>;
	/** The file that declares the type: its imports are what the fields name. */
	readonly file: string;
};

export type GoDeclarationIndex = {
	constOf(name: string): SyntaxNode | null;
	typeOf(name: string): GoTypeDeclaration | null;
	/** The declared result type of a package-level function, unqualified. */
	resultOf(name: string): string | null;
	/** The declaration of a package-level function, for a constructor summary. */
	functionOf(name: string): SyntaxNode | null;
	/** The declaration of a method, keyed on its receiver's unpointered type. */
	methodOf(receiverType: string, name: string): SyntaxNode | null;
	/**
	 * The file a declaration was read from, keyed the way it was stored: a
	 * syntax node is a fresh wrapper on every access, so it cannot be a key.
	 */
	fileOf(key: string): string | null;
};

export function goDeclarationIndex(
	files: readonly ParsedFile[],
): GoDeclarationIndex {
	const constants = new Map<string, SyntaxNode>();
	const types = new Map<string, GoTypeDeclaration>();
	const results = new Map<string, string>();
	const functions = new Map<string, SyntaxNode>();
	const methods = new Map<string, SyntaxNode>();
	const origins = new Map<string, string>();
	for (const file of files) {
		const root = rootOf(file.tree);
		readSpecs(root, "const_spec", constants);
		readSpecs(root, "var_spec", constants);
		readTypes(root, file.relPath, types);
		readFunctions(root, results, functions);
		readMethods(root, methods);
		for (const key of functions.keys()) {
			origins.set(`func:${key}`, origins.get(`func:${key}`) ?? file.relPath);
		}
		for (const key of methods.keys()) {
			origins.set(
				`method:${key}`,
				origins.get(`method:${key}`) ?? file.relPath,
			);
		}
	}
	return {
		constOf: (name) => constants.get(name) ?? null,
		typeOf: (name) => types.get(name) ?? null,
		resultOf: (name) => results.get(name) ?? null,
		functionOf: (name) => functions.get(name) ?? null,
		methodOf: (receiverType, name) =>
			methods.get(`${receiverType}.${name}`) ?? null,
		fileOf: (key) => origins.get(key) ?? null,
	};
}

function readMethods(root: SyntaxNode, into: Map<string, SyntaxNode>): void {
	for (const declaration of root.namedChildren) {
		if (declaration.type !== "method_declaration") {
			continue;
		}
		const name = declaration.childForFieldName("name");
		const receiver = declaration
			.childForFieldName("receiver")
			?.namedChildren[0]?.childForFieldName("type");
		if (name === null || receiver === null || receiver === undefined) {
			continue;
		}
		into.set(`${unpointer(receiver.text)}.${name.text}`, declaration);
	}
}

function readSpecs(
	root: SyntaxNode,
	type: string,
	into: Map<string, SyntaxNode>,
): void {
	for (const spec of findAll(root, (node) => node.type === type)) {
		const name = spec.childForFieldName("name");
		const value = spec.childForFieldName("value")?.namedChildren[0];
		if (name !== null && value !== undefined) {
			into.set(name.text, value);
		}
	}
}

function readTypes(
	root: SyntaxNode,
	file: string,
	into: Map<string, GoTypeDeclaration>,
): void {
	for (const spec of findAll(root, (node) => node.type === "type_spec")) {
		const name = spec.childForFieldName("name");
		const body = spec.childForFieldName("type");
		if (name === null || body === null) {
			continue;
		}
		into.set(name.text, {
			name: name.text,
			embedded: embeddedOf(body),
			fields: fieldsOf(body),
			file,
		});
	}
}

function fieldsOf(body: SyntaxNode): ReadonlyMap<string, string> {
	const found = new Map<string, string>();
	for (const field of findAll(
		body,
		(node) => node.type === "field_declaration",
	)) {
		const name = field.childForFieldName("name");
		const type = field.childForFieldName("type");
		if (name !== null && type !== null) {
			found.set(name.text, type.text);
		}
	}
	return found;
}

/**
 * An embedded member is a field or a method spec that carries a type and no
 * name of its own. Reading only named fields would miss every composition.
 */
function embeddedOf(body: SyntaxNode): readonly string[] {
	const found: string[] = [];
	for (const field of findAll(
		body,
		(node) => node.type === "field_declaration" || node.type === "method_elem",
	)) {
		if (field.childForFieldName("name") !== null) {
			continue;
		}
		const type = field.childForFieldName("type") ?? field.namedChildren[0];
		if (type !== undefined && type !== null) {
			found.push(unpointer(type.text));
		}
	}
	return found;
}

function unpointer(text: string): string {
	return text.startsWith("*") ? text.slice(1) : text;
}

function readFunctions(
	root: SyntaxNode,
	results: Map<string, string>,
	functions: Map<string, SyntaxNode>,
): void {
	for (const declaration of root.namedChildren) {
		if (declaration.type !== "function_declaration") {
			continue;
		}
		const name = declaration.childForFieldName("name");
		const result = declaration.childForFieldName("result");
		if (name === null) {
			continue;
		}
		functions.set(name.text, declaration);
		if (result !== null) {
			results.set(name.text, unpointer(firstResultType(result)));
		}
	}
}

/**
 * Go returns a tuple; the value a factory hands back is the first member, and
 * the rest is the error convention.
 */
function firstResultType(result: SyntaxNode): string {
	if (result.type !== "parameter_list") {
		return result.text;
	}
	const first = result.namedChildren[0];
	if (first === undefined) {
		return "";
	}
	return first.childForFieldName("type")?.text ?? first.text;
}
