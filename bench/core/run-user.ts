// The one macOS account that may measure, change system state or write pins (METHODOLOGY.md §5). It is `ademark` on the
// bench Mac. A cloud Mac whose desktop belongs to another account (a Revyl computer logs in as `computer`, and its
// pre-granted screen permissions and exec agent need that session) sets ADEMARK_RUN_USER to that name. Nothing else
// changes, so an account that did not set it still refuses every real run.
export const RUN_USER: string = process.env.ADEMARK_RUN_USER?.trim() || "ademark";
