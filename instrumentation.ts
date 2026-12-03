export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const isHarmlessAbort = (err: unknown) => {
      if (!err || typeof err !== "object") return false;
      const e = err as { message?: unknown; code?: unknown; name?: unknown };
      return e.message === "aborted" && (e.code === "ECONNRESET" || e.code === "ECANCELED");
    };

    process.on("uncaughtException", (err) => {
      if (isHarmlessAbort(err)) return;
      console.error("[uncaughtException]", err);
    });

    process.on("unhandledRejection", (reason) => {
      if (isHarmlessAbort(reason)) return;
      console.error("[unhandledRejection]", reason);
    });
  }
}
