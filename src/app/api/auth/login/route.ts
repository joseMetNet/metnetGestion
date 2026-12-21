import { getDictionary } from "@/i18n/server";
import { ApiError, respondPublic } from "@/lib/server/api";
import { createSession } from "@/lib/server/session";
import { authenticateUser } from "@/lib/server/users";

const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 128;

export function POST(request: Request) {
  return respondPublic(async () => {
    const t = await getDictionary();
    const body: { email?: unknown; password?: unknown } | null = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || !password) throw new ApiError(400, t.api.credentialsRequired);

    const isTooLong = email.length > MAX_EMAIL_LENGTH || password.length > MAX_PASSWORD_LENGTH;
    const user = isTooLong ? null : await authenticateUser(email, password);
    if (!user) throw new ApiError(401, t.api.incorrectCredentials);

    await createSession(user.userId);
    return { userId: user.userId, fullName: user.fullName, email: user.email };
  });
}
