import { z } from "zod";

const FailureSchema = z.object({ data: z.null(), error: z.object({ code: z.string(), message: z.string() }) });
const SuccessSchema = z.object({ data: z.json(), error: z.null() });

export class ApiFailure extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ApiFailure";
    this.code = code;
  }
}

export const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

const unreadable = () => new ApiFailure("UNREADABLE", "The server answered something this app cannot read");

export const apiClient =
  (send: typeof fetch) =>
  async <Schema extends z.ZodType>(schema: Schema, path: string, init: RequestInit = {}): Promise<z.infer<Schema>> => {
    const response = await send(`/api${path}`, init).catch(() => {
      throw new ApiFailure("OFFLINE", "No connection. Check the network and try again.");
    });
    // -----
    // The web app's Worker answering for an API that is down, or the API failing
    // on its own, is no answer to the question asked.
    // -----
    if (response.status >= 500) throw new ApiFailure("UNAVAILABLE", "The server is not answering. Try again.");
    const body = await response.json().catch(() => null);
    const failure = FailureSchema.safeParse(body);
    if (failure.success) throw new ApiFailure(failure.data.error.code, failure.data.error.message);
    const success = SuccessSchema.safeParse(body);
    const data = success.success ? schema.safeParse(success.data.data) : null;
    if (!data?.success) throw unreadable();
    return data.data;
  };
