// Comprueba que src/schema.d.ts coincide con lo que genera contracts/openapi.yaml.
// Es un script de Node (y no diff/mktemp) para que funcione igual en Windows.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const contrato = resolve(raiz, "../../contracts/openapi.yaml");
const versionado = resolve(raiz, "src/schema.d.ts");
const cli = resolve(raiz, "node_modules/openapi-typescript/bin/cli.js");

const carpeta = mkdtempSync(join(tmpdir(), "mb-api-client-"));
const temporal = join(carpeta, "schema.d.ts");

try {
	const resultado = spawnSync(process.execPath, [cli, contrato, "-o", temporal], {
		encoding: "utf8",
	});
	if (resultado.status !== 0) {
		console.error(resultado.stderr || resultado.stdout);
		console.error("No se pudo regenerar el esquema desde el contrato.");
		process.exit(2);
	}

	const normalizar = (texto) => texto.replace(/\r\n/g, "\n");
	const generado = normalizar(readFileSync(temporal, "utf8"));
	const actual = normalizar(readFileSync(versionado, "utf8"));

	if (generado !== actual) {
		console.error("El contrato cambió: ejecuta npm run generate");
		process.exit(1);
	}
	console.log("El esquema generado coincide con contracts/openapi.yaml.");
} finally {
	rmSync(carpeta, { recursive: true, force: true });
}
