import { describe, it, expect, vi } from "vitest";
import { page } from "vitest/browser";

import { LinkAsButton } from "./button";

describe("LinkAsButton", () => {
  it("communicates disabled state through aria-disabled", async () => {
    const screen = await page.render(
      <LinkAsButton href="/library/" disabled>
        Library
      </LinkAsButton>,
    );
    await expect
      .element(screen.getByRole("link", { name: "Library" }))
      .toHaveAttribute("aria-disabled", "true");
  });

  it("prevents activation when disabled", async () => {
    const onClick = vi.fn<() => void>();
    const screen = await page.render(
      <LinkAsButton href="/library/" disabled onClick={onClick}>
        Library
      </LinkAsButton>,
    );

    const clickEvent = new MouseEvent("click", { bubbles: true, cancelable: true });
    screen.getByRole("link", { name: "Library" }).element().dispatchEvent(clickEvent);

    expect(clickEvent.defaultPrevented).toBe(true);
    await expect(onClick).not.toHaveBeenCalled();
  });
});
