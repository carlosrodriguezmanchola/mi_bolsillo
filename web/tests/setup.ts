import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Limpia el DOM entre pruebas de componentes (no hace nada en las de entorno node).
afterEach(() => {
	cleanup();
});
