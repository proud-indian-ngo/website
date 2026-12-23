# PR evidence for the website

Every PR carries evidence from `boat-kit verify --pr <n>` in its description (boat-kit's README, in the agent-config repository, covers the tool). Push first: the sandboxes check the commit out from origin.

A PR that changes only Markdown or `.github/` needs none.

## Checks

The QA checks from CI's `checks` job run on the head, one result each.

- **Picked from the change.** `behaviour` and `doodles` run for anything the browser checks look at. `markdown` runs when the change touches the Pages Function or the Markdown pages, and `gift-a-smile` when it touches Gift a Smile.
- **Named.** Pass the checks as arguments to run others: `boat-kit verify --pr 12 behaviour gift-a-smile`.

## Screens

For a visible change, pass `--scenario <file>`: the screens the change affects, captured in two sandboxes at once, one on the merge base and one on the head.

Both sides build the site the way CI's `lighthouse` job does. Gift a Smile comes from the mock API with an open wishlist, and sessions come from the public events feed.

### The scenario

A TypeScript module that default-exports the screens. Keep it out of the repository.

```ts
export default [
  { name: "home", path: "/", viewports: ["desktop", "phone"] },
  { name: "volunteer-guide", path: "/volunteer/", fullPage: true },
  {
    name: "phone-menu",
    path: "/",
    viewports: ["phone"],
    prepare: async (page) => {
      await page.click("[data-menu-open]");
      await page.locator("#menu").waitFor();
    },
  },
  { name: "fundraise", path: "/gift-a-smile/fundraise/", before: false },
];
```

- `viewports` is `desktop` (1440 by 900), the default, `phone` (iPhone 13) or both. Add `phone` when the change affects the phone layout.
- `fullPage: true` captures the whole page. A pair of different heights won't line up, so use it when the change is below the first screen.
- `prepare` reaches the state to show after the page settles: opens the menu or a drawer, fills a form.
- `before: false` marks a screen the branch adds, so the merge base skips it.

Captures run with reduced motion and the fast-device drawing mode, so reveals and loops show their resting state and both sides draw alike. A screen that fails shows its error in the evidence; on the merge base that usually means the screen is new.
