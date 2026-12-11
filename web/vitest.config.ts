import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: {
			"@api-client": path.resolve(__dirname, "../packages/api-client/src"),
			"server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
			"@": path.resolve(__dirname, "src"),
		},
	},
	test: {
		// Entorno node por defecto; las pruebas de componentes declaran
		// "// @vitest-environment jsdom" en su primera línea.
		environment: "node",
		include: ["tests/**/*.test.{ts,tsx}"],
		setupFiles: ["tests/setup.ts"],
	},
});
