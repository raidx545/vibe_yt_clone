import { hash } from "bcryptjs";
import { db } from "@/lib/db";
import { api, HttpError } from "@/lib/http";
import { signupInput } from "@/lib/validation";
import { allowAttempt, clientAddress } from "@/lib/throttle";

export const POST = api(async (request) => {
  const data = signupInput.parse(await request.json());
  if (!await allowAttempt("signup-ip", clientAddress(request.headers), 25)) {
    throw new HttpError(429, "Too many attempts. Try again later.");
  }
  const passwordHash = await hash(data.password, 12);
  await db.user.create({ data: { name: data.name, email: data.email, passwordHash } });
  return Response.json({ created: true }, { status: 201 });
});
