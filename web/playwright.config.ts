import { defineConfig, devices } from "@playwright/test";

// Los escenarios corren contra la web y el backend ya levantados (ver quickstart.md);
// no se arranca ningún servidor desde aquí.
export default defineConfig({
	testDir: "tests/e2e",
	testMatch: "**/*.spec.ts",
	fullyParallel: false,
	retries: 0,
	reporter: "list",
	use: {
		baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
		trace: "retain-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
