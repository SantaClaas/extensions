import { describe, expect, it } from "vitest";
import { create } from "./index.js";

describe("queue.create", () => {
  it("runs tasks one at a time in the order they were added", async () => {
    const run = create();
    const events: string[] = [];

    function createTask(name: string, delay: number): () => Promise<string> {
      return async () => {
        events.push(`start ${name}`);
        await new Promise((resolve) => {
          setTimeout(resolve, delay);
        });
        events.push(`end ${name}`);

        return name;
      };
    }

    const results = await Promise.all([
      run(createTask("sweep", 20)),
      run(createTask("restore", 0)),
      run(createTask("remove", 5)),
    ]);

    expect(results).toEqual(["sweep", "restore", "remove"]);
    expect(events).toEqual([
      "start sweep",
      "end sweep",
      "start restore",
      "end restore",
      "start remove",
      "end remove",
    ]);
  });

  it("keeps running later tasks after one fails", async () => {
    const run = create();
    const failed = run(() => Promise.reject(new Error("closed")));
    const next = run(() => Promise.resolve("next"));

    await expect(failed).rejects.toThrow("closed");
    await expect(next).resolves.toBe("next");
  });
});
