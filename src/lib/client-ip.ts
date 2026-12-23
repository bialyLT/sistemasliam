type HeaderReader = { get(name: string): string | null };

/** IP del visitante según la cabecera que fija Vercel (el cliente no la controla). */
export function getClientIp(headers: HeaderReader): string {
  return (
    headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

/**
 * Clave para contar intentos. En IPv6 un mismo usuario dispone de una red /64
 * completa, así que se agrupa por los primeros cuatro bloques.
 */
export function rateLimitKey(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;

  const [head, tail = ""] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = ip.includes("::")
    ? Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0")
    : [];
  const network = [...left, ...zeros, ...right]
    .slice(0, 4)
    .map((block) => block.replace(/^0+(?=.)/, ""));
  return `${network.join(":")}::/64`;
}
