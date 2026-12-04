import { describe, expect, it } from "vite-plus/test";
import { runRule } from "../../../test-utils/run-rule.js";
import { effectNeedsCleanup } from "./effect-needs-cleanup.js";

const example = (
  guard = "if (active) schedule();",
  setup = "schedule();",
  cleanup = "active = false; clearTimeout(timer);",
) => `
import { useEffect } from "react";
export const Status = ({ reload }) => {
  useEffect(() => {
    let active = true;
    let timer;
    function schedule() {
      timer = setTimeout(async () => {
        await reload();
        ${guard}
      }, 5000);
    }
    ${setup}
    return () => { ${cleanup} };
  }, [reload]);
  return null;
};`;

describe("effect-needs-cleanup guarded recursive polling", () => {
  it("accepts one recursive timer whose continuation is guarded after await", () => {
    const result = runRule(effectNeedsCleanup, example());
    expect(result.parseErrors).toEqual([]);
    expect(result.diagnostics).toHaveLength(0);
  });

  it("accepts a gated polling effect with an owned async timer callback", () => {
    const result = runRule(
      effectNeedsCleanup,
      `
      import { useEffect } from "react";
      export function Delivery({ shouldPoll, reload }) {
        useEffect(() => {
          if (!shouldPoll) return;
          let active = true;
          let timer: ReturnType<typeof setTimeout>;
          function scheduleNextRead() {
            timer = setTimeout(async () => {
              await reload().catch(() => undefined);
              if (active) scheduleNextRead();
            }, 5000);
          }
          scheduleNextRead();
          return () => { active = false; clearTimeout(timer); };
        }, [reload, shouldPoll]);
        return null;
      }
    `,
    );
    expect(result.parseErrors).toEqual([]);
    expect(result.diagnostics).toHaveLength(0);
  });

  it.each([
    example("schedule();"),
    example("if (active) schedule();", "schedule(); schedule();"),
    example("if (active) schedule();", "schedule();", "clearTimeout(timer);"),
    example("if (active) { await reload(); schedule(); }"),
    example("if (active) { mayUnmount(); schedule(); }"),
    example("if (active) { schedule(); schedule(); }"),
    example("active = true; if (active) schedule();"),
    example(
      "if (active) schedule();",
      "schedule();",
      "active = false; clearTimeout(timer); active = true;",
    ),
    example().replace("setTimeout(", "setInterval(").replace("clearTimeout(", "clearInterval("),
    example().replace(
      "let active = true;",
      "let active = true; globalThis.setTimeout = arbitrary;",
    ),
    example().replace(
      "let active = true;",
      "let active = true; globalThis.clearTimeout = arbitrary;",
    ),
  ])("retains a warning for a potentially leaked timer", (code) => {
    const result = runRule(effectNeedsCleanup, code);
    expect(result.parseErrors).toEqual([]);
    expect(result.diagnostics.length, code).toBeGreaterThan(0);
  });
});
