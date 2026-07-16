import { FastifyRequest } from "fastify";

function getHeaderValue(
  value: string | string[] | undefined,
): string | undefined {
  if (!value) return undefined;

  const header = Array.isArray(value) ? value[0] : value;

  return header.split(",")[0].trim();
}

export function getClientIp(req: FastifyRequest): string {
  return (
    getHeaderValue(req.headers["cf-connecting-ip"]) ||
    getHeaderValue(req.headers["x-real-ip"]) ||
    getHeaderValue(req.headers["x-forwarded-for"]) ||
    req.socket.remoteAddress ||
    ""
  );
}

export function isPrivateIp(ip: string): boolean{
    return (

    ip === "::1" ||

    ip === "127.0.0.1" ||

    ip.startsWith("10.") ||

    ip.startsWith("192.168.") ||

    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)

  );

}
