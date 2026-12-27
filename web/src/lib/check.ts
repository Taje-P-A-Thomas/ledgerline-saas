import { HttpError } from "./auth";

/** Throws an HttpError with the given status and message unless `ok` is truthy. */
export const need = (ok: unknown, status: number, msg: string) => {
  if (!ok) throw new HttpError(status, msg);
};
