// Sin "server-only": también lo usa el proxy.

export const ACCESS_COOKIE = "mb_access";
export const REFRESH_COOKIE = "mb_refresh";

/** Segundos que se restan a la vigencia del acceso para renovarlo antes de que venza. */
const ACCESS_MARGIN_SECONDS = 60;

function baseOptions() {
	return {
		httpOnly: true,
		sameSite: "lax" as const,
		path: "/",
		// Secure solo en producción: en desarrollo se usa http://localhost.
		secure: process.env.NODE_ENV === "production",
	};
}

export function accessCookieOptions(accessTokenExpiresIn: number) {
	return { ...baseOptions(), maxAge: Math.max(1, accessTokenExpiresIn - ACCESS_MARGIN_SECONDS) };
}

export function refreshCookieOptions(refreshTokenExpiresIn: number) {
	return { ...baseOptions(), maxAge: Math.max(1, refreshTokenExpiresIn) };
}
