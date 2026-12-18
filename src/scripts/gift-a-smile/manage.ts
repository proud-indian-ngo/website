/**
 * The organiser's page (src/pages/gift-a-smile/fundraise/manage/index.astro). The management token comes from the
 * address's fragment (#t=...), is only ever sent to pi-dash, and is the organiser's only key: there is no account.
 * It is read once, kept in memory, and taken out of the address before anything else can read the address; the page
 * also runs no analytics (src/scripts/analytics.ts). A reload therefore needs the emailed link again.
 * Opening the link is what confirms the organiser's email address (pi-dash does that when it is first asked).
 */
import {
  type ManagedFundraiser,
  getManaged,
  updateManaged,
} from "../../lib/gift-a-smile/api";
import type { ManageStrings } from "../../lib/gift-a-smile/page-state";
import {
  type Plural,
  fillIn as fill,
  plural,
} from "../../lib/gift-a-smile/text";
import { setError, showErrors, value } from "./fields";
import { whoHtml } from "./who";

const slot = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-fm="${name}"]`);
const show = (name: string, visible: boolean) => {
  const el = slot(name);
  if (el) el.hidden = !visible;
};
const text = (name: string, line: string) => {
  const el = slot(name);
  if (el) el.textContent = line;
};
const form = slot<HTMLFormElement>("form");

/** the token, and an address without it: this runs with the module, long before the load event */
function takeToken() {
  const token = new URLSearchParams(location.hash.slice(1)).get("t") ?? "";
  if (location.hash) history.replaceState(null, "", location.pathname);
  return token;
}
const token = takeToken();

function init() {
  const raw = document.getElementById("ga-fm-state")?.textContent;
  if (!raw) return;
  const state = JSON.parse(raw) as {
    strings: ManageStrings;
    progress: Plural;
    contributor: Plural;
    email: string;
  };
  const s = state.strings;
  let busy = false;

  const render = (f: ManagedFundraiser) => {
    text("title", f.title);
    text("line", s[f.status]);
    show("found", true);
    const live = f.status === "live";
    show("share", live);
    const link = slot<HTMLAnchorElement>("link");
    if (link) {
      link.href = `${location.origin}/gift-a-smile/f/${f.slug}/`;
      link.textContent = link.href.replace(/^https?:\/\//, "");
    }
    text(
      "progress",
      plural(f.goal, state.progress, { n: f.funded, goal: f.goal })
    );
    const bar = slot("bar");
    if (bar) bar.style.width = `${Math.min(100, (f.funded / f.goal) * 100)}%`;
    const who = slot("who");
    if (who) who.innerHTML = whoHtml(f.contributors, state.contributor);
    show("nobody", f.contributors.length === 0);
    // a closed Fundraiser can't be edited or closed again
    show("panel", f.status !== "closed");
    show("pending-edit", f.pendingEdit !== null);
    const fill_ = (name: string, to: string) => {
      const el = form?.querySelector<HTMLInputElement>(`[name="${name}"]`);
      if (el) el.value = to;
    };
    fill_("title", f.pendingEdit?.title ?? f.title);
    fill_("story", f.pendingEdit?.story ?? f.story);
  };
  const fail = (title: string, line: string) => {
    text("title", title);
    text("line", line);
    show("found", false);
    show("panel", false);
  };
  const problem = (message: string) => {
    const el = slot("problem");
    if (!el) return;
    el.textContent = message;
    el.hidden = !message;
    if (message) el.focus();
  };
  /** PATCH, then the page as pi-dash now has it; says whether it was saved */
  const change = async (body: Parameters<typeof updateManaged>[1]) => {
    if (busy) return false;
    busy = true;
    problem("");
    text("saved", "");
    let answer: Awaited<ReturnType<typeof updateManaged>> | null = null;
    try {
      answer = await updateManaged(token, body);
    } catch {
      problem(s.failed);
    }
    busy = false;
    if (!answer) return false;
    if (answer.kind === "saved") {
      render(answer.fundraiser);
      return true;
    }
    if (answer.kind === "ended") {
      // closed since this page was loaded: show it as pi-dash now has it, which says so and takes the form away
      await getManaged(token).then(
        (f) => f && render(f),
        () => undefined
      );
      return false;
    }
    if (answer.kind === "invalid") {
      problem(s.invalid);
      showErrors(form, answer.fields, s.errors);
    } else problem(answer.kind === "closed" ? s.wishlistClosed : s.busy);
    return false;
  };

  form?.addEventListener("input", (event) => {
    const { name } = event.target as HTMLInputElement;
    if (name) setError(form, name, "");
  });
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = value(form, "title");
    const story = value(form, "story");
    const bad = {
      ...(title.length < 3 ? { title: "" } : {}),
      ...(story.length < 10 ? { story: "" } : {}),
    };
    for (const name of ["title", "story"]) setError(form, name, "");
    if (showErrors(form, bad, s.errors)) return;
    if (await change({ title, story })) text("saved", s.saved);
  });
  document.addEventListener("click", async (event) => {
    const what = (event.target as HTMLElement).closest<HTMLElement>("[data-fm]")
      ?.dataset.fm;
    if (what === "close") {
      show("close-ask", true);
      slot("close-q")?.focus();
    } else if (what === "close-no") {
      show("close-ask", false);
      slot("close")?.focus();
    } else if (what === "close-yes") {
      if (await change({ close: true })) slot("title")?.focus();
    } else if (what === "copy") {
      const href = slot<HTMLAnchorElement>("link")?.href;
      if (!href) return;
      await navigator.clipboard.writeText(href).then(
        () => text("copied", s.copied),
        () => undefined
      );
    }
  });

  const missing = () =>
    fail(s.missingTitle, fill(s.missing, { email: state.email }));
  if (!token) return missing();
  getManaged(token).then(
    (f) => (f ? render(f) : missing()),
    () => fail(s.downTitle, s.down)
  );
}

init();
