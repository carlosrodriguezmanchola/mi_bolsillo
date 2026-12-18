// jsdom trae `HTMLDialogElement` sin `showModal()` ni `close()`. Este stub mínimo imita lo que las
// pruebas de componentes necesitan: abrir pone el atributo `open` y cerrar lo quita. El foco, la
// tecla Escape y el fondo del navegador real se comprueban en Playwright.
export function installDialogStub(): void {
	HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
		this.setAttribute("open", "");
	};
	HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
		this.removeAttribute("open");
	};
}
