import { readFileSync } from "node:fs";
import { Window } from "happy-dom";
import { expect, it } from "vite-plus/test";

it("Host override", async () => {
  const window = new Window();

  try {
    const document = window.document;
    // Put the host first, so source order cannot mask a specificity regression.
    document.head.innerHTML = "<style>.host-number { color: rgb(1, 2, 3); }</style>";
    const style = document.createElement("style");
    style.textContent = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    document.head.append(style);

    document.body.innerHTML =
      '<a class="bible-verse-number">1</a><a class="bible-verse-number host-number">2</a>';

    const [defaultNumber, hostNumber] = document.querySelectorAll("a");
    expect(window.getComputedStyle(defaultNumber).color).toBe("#666");
    expect(window.getComputedStyle(hostNumber).color).toBe("rgb(1, 2, 3)");
    for (const rule of style.sheet!.cssRules) expect(rule.cssText).toMatch(/^:where\(/);
  } finally {
    await window.happyDOM.close();
  }
});
