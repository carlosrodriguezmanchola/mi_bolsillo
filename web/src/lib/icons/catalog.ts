/*
 * Catálogo de íconos para el logo de las categorías y subcategorías.
 * Íconos de Font Awesome Free (solid), licencia CC BY 4.0: https://fontawesome.com/license/free
 * Cada ícono se importa por archivo para no cargar el paquete completo (bundle-barrel-imports).
 * El `id` (nombre en kebab-case) es lo que se guarda en la API y debe existir también en
 * `FontAwesome6` de `@expo/vector-icons` para que la app móvil pueda mostrarlo.
 */
import { faUtensils } from "@fortawesome/free-solid-svg-icons/faUtensils";
import { faBurger } from "@fortawesome/free-solid-svg-icons/faBurger";
import { faPizzaSlice } from "@fortawesome/free-solid-svg-icons/faPizzaSlice";
import { faMugHot } from "@fortawesome/free-solid-svg-icons/faMugHot";
import { faCartShopping } from "@fortawesome/free-solid-svg-icons/faCartShopping";
import { faBasketShopping } from "@fortawesome/free-solid-svg-icons/faBasketShopping";
import { faBus } from "@fortawesome/free-solid-svg-icons/faBus";
import { faCar } from "@fortawesome/free-solid-svg-icons/faCar";
import { faTaxi } from "@fortawesome/free-solid-svg-icons/faTaxi";
import { faMotorcycle } from "@fortawesome/free-solid-svg-icons/faMotorcycle";
import { faPlane } from "@fortawesome/free-solid-svg-icons/faPlane";
import { faGasPump } from "@fortawesome/free-solid-svg-icons/faGasPump";
import { faHouse } from "@fortawesome/free-solid-svg-icons/faHouse";
import { faBolt } from "@fortawesome/free-solid-svg-icons/faBolt";
import { faDroplet } from "@fortawesome/free-solid-svg-icons/faDroplet";
import { faWifi } from "@fortawesome/free-solid-svg-icons/faWifi";
import { faMobileScreen } from "@fortawesome/free-solid-svg-icons/faMobileScreen";
import { faTv } from "@fortawesome/free-solid-svg-icons/faTv";
import { faShirt } from "@fortawesome/free-solid-svg-icons/faShirt";
import { faHeartPulse } from "@fortawesome/free-solid-svg-icons/faHeartPulse";
import { faPills } from "@fortawesome/free-solid-svg-icons/faPills";
import { faStethoscope } from "@fortawesome/free-solid-svg-icons/faStethoscope";
import { faTooth } from "@fortawesome/free-solid-svg-icons/faTooth";
import { faDumbbell } from "@fortawesome/free-solid-svg-icons/faDumbbell";
import { faGraduationCap } from "@fortawesome/free-solid-svg-icons/faGraduationCap";
import { faBook } from "@fortawesome/free-solid-svg-icons/faBook";
import { faSchool } from "@fortawesome/free-solid-svg-icons/faSchool";
import { faGamepad } from "@fortawesome/free-solid-svg-icons/faGamepad";
import { faFilm } from "@fortawesome/free-solid-svg-icons/faFilm";
import { faMusic } from "@fortawesome/free-solid-svg-icons/faMusic";
import { faTicket } from "@fortawesome/free-solid-svg-icons/faTicket";
import { faGift } from "@fortawesome/free-solid-svg-icons/faGift";
import { faCakeCandles } from "@fortawesome/free-solid-svg-icons/faCakeCandles";
import { faPaw } from "@fortawesome/free-solid-svg-icons/faPaw";
import { faBaby } from "@fortawesome/free-solid-svg-icons/faBaby";
import { faBriefcase } from "@fortawesome/free-solid-svg-icons/faBriefcase";
import { faBuildingColumns } from "@fortawesome/free-solid-svg-icons/faBuildingColumns";
import { faMoneyBillWave } from "@fortawesome/free-solid-svg-icons/faMoneyBillWave";
import { faCoins } from "@fortawesome/free-solid-svg-icons/faCoins";
import { faPiggyBank } from "@fortawesome/free-solid-svg-icons/faPiggyBank";
import { faWallet } from "@fortawesome/free-solid-svg-icons/faWallet";
import { faCreditCard } from "@fortawesome/free-solid-svg-icons/faCreditCard";
import { faChartLine } from "@fortawesome/free-solid-svg-icons/faChartLine";
import { faHandHoldingDollar } from "@fortawesome/free-solid-svg-icons/faHandHoldingDollar";
import { faSackDollar } from "@fortawesome/free-solid-svg-icons/faSackDollar";
import { faReceipt } from "@fortawesome/free-solid-svg-icons/faReceipt";
import { faFileInvoiceDollar } from "@fortawesome/free-solid-svg-icons/faFileInvoiceDollar";
import { faScrewdriverWrench } from "@fortawesome/free-solid-svg-icons/faScrewdriverWrench";
import { faBroom } from "@fortawesome/free-solid-svg-icons/faBroom";
import { faSpa } from "@fortawesome/free-solid-svg-icons/faSpa";
import { faScissors } from "@fortawesome/free-solid-svg-icons/faScissors";
import { faUmbrellaBeach } from "@fortawesome/free-solid-svg-icons/faUmbrellaBeach";
import { faSuitcase } from "@fortawesome/free-solid-svg-icons/faSuitcase";
import { faLaptop } from "@fortawesome/free-solid-svg-icons/faLaptop";
import { faHandshake } from "@fortawesome/free-solid-svg-icons/faHandshake";
import { faTruck } from "@fortawesome/free-solid-svg-icons/faTruck";
import { faTree } from "@fortawesome/free-solid-svg-icons/faTree";
import { faCircleQuestion } from "@fortawesome/free-solid-svg-icons/faCircleQuestion";

export interface IconEntry {
	/** Valor que se guarda en `icon`; cumple `^[a-z0-9-]{1,64}$` y es único. */
	id: string;
	/** Nombre en español para el selector y su búsqueda. */
	label: string;
	definition: { width: number; height: number; path: string };
}

type FaIcon = { icon: readonly [number, number, unknown, unknown, string | readonly string[]] };

function glyph(icon: FaIcon): Pick<IconEntry, "definition"> {
	const [width, height, , , path] = icon.icon;
	return { definition: { width, height, path: typeof path === "string" ? path : path.join("") } };
}

/** Id del ícono que se muestra cuando el guardado no está en el catálogo. */
export const FALLBACK_ICON_ID = "circle-question";

export const iconCatalog: readonly IconEntry[] = [
	{ id: "utensils", label: "Comida", ...glyph(faUtensils) },
	{ id: "burger", label: "Hamburguesa", ...glyph(faBurger) },
	{ id: "pizza-slice", label: "Pizza", ...glyph(faPizzaSlice) },
	{ id: "mug-hot", label: "Café", ...glyph(faMugHot) },
	{ id: "cart-shopping", label: "Compras", ...glyph(faCartShopping) },
	{ id: "basket-shopping", label: "Mercado", ...glyph(faBasketShopping) },
	{ id: "bus", label: "Bus", ...glyph(faBus) },
	{ id: "car", label: "Carro", ...glyph(faCar) },
	{ id: "taxi", label: "Taxi", ...glyph(faTaxi) },
	{ id: "motorcycle", label: "Moto", ...glyph(faMotorcycle) },
	{ id: "plane", label: "Avión", ...glyph(faPlane) },
	{ id: "gas-pump", label: "Gasolina", ...glyph(faGasPump) },
	{ id: "house", label: "Casa", ...glyph(faHouse) },
	{ id: "bolt", label: "Luz", ...glyph(faBolt) },
	{ id: "droplet", label: "Agua", ...glyph(faDroplet) },
	{ id: "wifi", label: "Internet", ...glyph(faWifi) },
	{ id: "mobile-screen", label: "Celular", ...glyph(faMobileScreen) },
	{ id: "tv", label: "Televisión", ...glyph(faTv) },
	{ id: "shirt", label: "Ropa", ...glyph(faShirt) },
	{ id: "heart-pulse", label: "Salud", ...glyph(faHeartPulse) },
	{ id: "pills", label: "Medicinas", ...glyph(faPills) },
	{ id: "stethoscope", label: "Médico", ...glyph(faStethoscope) },
	{ id: "tooth", label: "Dentista", ...glyph(faTooth) },
	{ id: "dumbbell", label: "Gimnasio", ...glyph(faDumbbell) },
	{ id: "graduation-cap", label: "Estudios", ...glyph(faGraduationCap) },
	{ id: "book", label: "Libros", ...glyph(faBook) },
	{ id: "school", label: "Colegio", ...glyph(faSchool) },
	{ id: "gamepad", label: "Videojuegos", ...glyph(faGamepad) },
	{ id: "film", label: "Cine", ...glyph(faFilm) },
	{ id: "music", label: "Música", ...glyph(faMusic) },
	{ id: "ticket", label: "Entradas", ...glyph(faTicket) },
	{ id: "gift", label: "Regalos", ...glyph(faGift) },
	{ id: "cake-candles", label: "Cumpleaños", ...glyph(faCakeCandles) },
	{ id: "paw", label: "Mascotas", ...glyph(faPaw) },
	{ id: "baby", label: "Bebé", ...glyph(faBaby) },
	{ id: "briefcase", label: "Trabajo", ...glyph(faBriefcase) },
	{ id: "building-columns", label: "Banco", ...glyph(faBuildingColumns) },
	{ id: "money-bill-wave", label: "Dinero", ...glyph(faMoneyBillWave) },
	{ id: "coins", label: "Monedas", ...glyph(faCoins) },
	{ id: "piggy-bank", label: "Ahorros", ...glyph(faPiggyBank) },
	{ id: "wallet", label: "Billetera", ...glyph(faWallet) },
	{ id: "credit-card", label: "Tarjeta", ...glyph(faCreditCard) },
	{ id: "chart-line", label: "Inversiones", ...glyph(faChartLine) },
	{ id: "hand-holding-dollar", label: "Ingresos", ...glyph(faHandHoldingDollar) },
	{ id: "sack-dollar", label: "Bolsa de dinero", ...glyph(faSackDollar) },
	{ id: "receipt", label: "Recibo", ...glyph(faReceipt) },
	{ id: "file-invoice-dollar", label: "Facturas", ...glyph(faFileInvoiceDollar) },
	{ id: "screwdriver-wrench", label: "Reparaciones", ...glyph(faScrewdriverWrench) },
	{ id: "broom", label: "Aseo", ...glyph(faBroom) },
	{ id: "spa", label: "Bienestar", ...glyph(faSpa) },
	{ id: "scissors", label: "Peluquería", ...glyph(faScissors) },
	{ id: "umbrella-beach", label: "Vacaciones", ...glyph(faUmbrellaBeach) },
	{ id: "suitcase", label: "Viajes", ...glyph(faSuitcase) },
	{ id: "laptop", label: "Computador", ...glyph(faLaptop) },
	{ id: "handshake", label: "Negocios", ...glyph(faHandshake) },
	{ id: "truck", label: "Transporte de carga", ...glyph(faTruck) },
	{ id: "tree", label: "Jardín", ...glyph(faTree) },
	{ id: "circle-question", label: "Otro", ...glyph(faCircleQuestion) },
];

const byId = new Map(iconCatalog.map((entry) => [entry.id, entry]));

export function hasIcon(id: string): boolean {
	return byId.has(id);
}

/** Ícono por id; si no existe devuelve el de reemplazo, sin lanzar. */
export function getIcon(id: string | null | undefined): IconEntry {
	return (id ? byId.get(id) : undefined) ?? (byId.get(FALLBACK_ICON_ID) as IconEntry);
}
