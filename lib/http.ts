import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { auth } from "@/auth";

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function viewer() {
  return (await auth())?.user?.id || undefined;
}

export async function requireViewer() {
  const userId = await viewer();
  if (!userId) throw new HttpError(401, "Sign in to continue.");
  return userId;
}

export function api<T extends unknown[]>(handler: (request: Request, ...rest: T) => Promise<Response>) {
  return async (request: Request, ...rest: T) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        const origin = request.headers.get("origin");
        const expected = process.env.AUTH_URL ?? request.url;
        const isSameOrigin = origin && URL.parse(origin)?.origin === new URL(expected).origin;
        if (!isSameOrigin || request.headers.get("sec-fetch-site") === "cross-site") {
          throw new HttpError(403, "This request did not come from StreamTube.");
        }
      }
      return await handler(request, ...rest);
    } catch (error) {
      if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({ error: "Check the submitted fields and try again." }, { status: 400 });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return Response.json({ error: "That value is already in use." }, { status: 409 });
      }
      console.error(error);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}
