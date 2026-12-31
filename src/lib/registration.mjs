import { createHash } from "node:crypto";
import approvals from "../data/registration-policy.json" with { type: "json" };
// Display approval is independent of ownership verification. New destinations
// and disputed records stay offline until reviewed by the editor.
export function listed(id, url, registry = approvals) {
  const record = registry[id];
  return (
    !!record &&
    record.state === "listed" &&
    record.digest === createHash("sha256").update(url).digest("hex")
  );
}
