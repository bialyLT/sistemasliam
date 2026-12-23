import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  sessionCookie,
  verifySessionToken,
} from "@/features/admin/services/session";
import { getClientIp, rateLimitKey } from "@/lib/client-ip";

// Defensa en profundidad (edge): frena floods de POSTs contra /admin/login
// antes de que lleguen a las Server Actions. Es complementario al bloqueo
// persistente en BD de actions/auth.ts, que sigue siendo la proteccion real
// (5 fallos por IP o navegador conocido y 30 en total -> bloqueo 15 min).
// Umbral alto a proposito: un humano jamas hace 30 logins en 60 segundos,
// pero un script de fuerza bruta si.
//
// NOTA serverless: este contador es un Map en memoria por instancia. En Vercel
// cada request puede ir a otra instancia, por lo que este freno es fragil por
// diseño y NO sustituye al lockout en BD. Se mantiene así a propósito porque
// el proyecto no tiene dependencia de Redis/KV (@upstash/redis o similar no
// está en package.json) y el edge runtime no puede usar `pg` de forma fiable.
// Migración futura opcional: si se agrega @upstash/redis (+ UPSTASH_REDIS_REST_URL
// y UPSTASH_REDIS_REST_TOKEN en Vercel), mover postHits a Redis con INCR +
// EXPIRE por IP. Hasta entonces, no endurecer este umbral pensando que es la
// protección real: la protección real es login_attempts en Postgres.
const WINDOW_MS = 60 * 1000;
const MAX_POSTS_PER_WINDOW = 30;

const postHits = new Map<string, number[]>();

function isFlooding(ip: string): boolean {
  const now = Date.now();
  const hits = (postHits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  postHits.set(ip, hits);
  if (postHits.size > 5000) postHits.clear();
  return hits.length > MAX_POSTS_PER_WINDOW;
}

export function proxy(request: NextRequest) {
  const token = request.cookies.get(sessionCookie.name)?.value;
  const authed = verifySessionToken(token);
  const { pathname } = request.nextUrl;

  if (pathname === "/admin/login") {
    if (request.method === "POST" && isFlooding(rateLimitKey(getClientIp(request.headers)))) {
      return new NextResponse("Demasiadas solicitudes. Intentá de nuevo en un minuto.", {
        status: 429,
        headers: { "Retry-After": "60" },
      });
    }
    if (authed) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  if (!authed) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
