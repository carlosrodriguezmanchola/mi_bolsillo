import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Los íconos se importan uno por uno (bundle-barrel-imports): la raíz del paquete
      // carga miles de módulos.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@fortawesome/free-solid-svg-icons",
              message:
                "Importa cada ícono por archivo, por ejemplo '@fortawesome/free-solid-svg-icons/faUtensils' (bundle-barrel-imports).",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
