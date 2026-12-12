import "server-only";
import type { components } from "@api-client/schema";
import { cookies } from "next/headers";
import { cache } from "react";
import {
	ACCESS_COOKIE,
	REFRESH_COOKIE,
	accessCookieOptions,
	refreshCookieOptions,
} from "./cookie-options";

export { ACCESS_COOKIE, REFRESH_COOKIE };

type LoginResponse = components["schemas"]["LoginResponse"];

/** Escribe ambas cookies al iniciar sesión. */
export async function setSessionCookies(login: LoginResponse): Promise<void> {
	const jar = await cookies();
	jar.set(ACCESS_COOKIE, login.accessToken, accessCookieOptions(login.accessTokenExpiresIn));
	jar.set(REFRESH_COOKIE, login.refreshToken, refreshCookieOptions(login.refreshTokenExpiresIn));
}

/** Renovación: solo se reescribe el acceso; la cookie de renovación conserva su vigencia. */
export async function setAccessCookie(accessToken: string, accessTokenExpiresIn: number) {
	const jar = await cookies();
	jar.set(ACCESS_COOKIE, accessToken, accessCookieOptions(accessTokenExpiresIn));
}

export async function clearSessionCookies(): Promise<void> {
	const jar = await cookies();
	jar.delete(ACCESS_COOKIE);
	jar.delete(REFRESH_COOKIE);
}

/** Token de acceso de la petición actual (una lectura por petición). */
export const getAccessToken = cache(async (): Promise<string | undefined> => {
	const jar = await cookies();
	return jar.get(ACCESS_COOKIE)?.value;
});
