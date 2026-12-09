/**
 * Starting a Fundraiser (src/pages/gift-a-smile/fundraise/index.astro): validates the form, takes a Turnstile token
 * and sends POST /fundraisers. pi-dash answers 202 and emails the organiser their link; the page then says to check
 * the inbox. Nothing is public until the organiser has opened that link and a coordinator has approved the page.
 */
import { createFundraiser } from "../../lib/gift-a-smile/api";
import type { CreateStrings } from "../../lib/gift-a-smile/page-state";
import { fillIn as fill } from "../../lib/gift-a-smile/text";
import { EMAIL, phone, setError, showErrors, value } from "./fields";
import { mountTurnstile, resetTurnstile, turnstileToken } from "./pay";

const slot = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-fc="${name}"]`);
const form = slot<HTMLFormElement>("form");
const FIELDS = ["name", "email", "phone", "title", "story", "goal"] as const;

function init() {
  const raw = document.getElementById("ga-fc-state")?.textContent;
  if (!form || !raw) return;
  const { strings: s, turnstileKey } = JSON.parse(raw) as {
    strings: CreateStrings;
    turnstileKey: string;
  };
  const get = (name: (typeof FIELDS)[number]) => value(form, name);
  const goal = () => (/^\d{1,3}$/.test(get("goal")) ? Number(get("goal")) : 0);
  const valid: Record<(typeof FIELDS)[number], () => boolean> = {
    name: () => get("name").length >= 2,
    email: () => EMAIL.test(get("email")),
    phone: () => phone(get("phone")) !== null,
    title: () => get("title").length >= 3,
    story: () => get("story").length >= 10,
    goal: () => goal() >= 1 && goal() <= 500,
  };
  let busy = false;
  const say = (line: string) => {
    const el = slot("busy");
    if (el) el.textContent = line;
    const button = slot<HTMLButtonElement>("submit");
    if (button) button.disabled = busy;
  };
  const stop = (message: string) => {
    busy = false;
    say("");
    const el = slot("problem");
    if (!el) return;
    el.textContent = message;
    el.hidden = !message;
    if (message) el.focus();
  };
  const count = () => {
    const left = slot("left");
    if (left) left.textContent = fill(s.left, { n: 500 - get("story").length });
  };
  count();
  const turnstile = slot("turnstile");
  // the check starts when the form is first touched, so the token is ready by the time it is filled in
  form.addEventListener(
    "focusin",
    () => {
      if (turnstile)
        mountTurnstile(turnstile, turnstileKey).catch(() => undefined);
    },
    { once: true }
  );
  form.addEventListener("input", (event) => {
    const { name } = event.target as HTMLInputElement;
    if (name) setError(form, name, "");
    count();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    for (const name of FIELDS) setError(form, name, "");
    stop("");
    const bad = FIELDS.filter((name) => !valid[name]());
    if (
      showErrors(
        form,
        Object.fromEntries(bad.map((name) => [name, ""])),
        s.errors
      )
    )
      return;
    busy = true;
    say(s.checking);
    if (turnstile)
      await mountTurnstile(turnstile, turnstileKey).catch(() => undefined);
    const token = await turnstileToken();
    if (!token) {
      resetTurnstile();
      return stop(s.robot);
    }
    say(s.sending);
    const email = get("email");
    let answer: Awaited<ReturnType<typeof createFundraiser>>;
    try {
      answer = await createFundraiser({
        name: get("name"),
        email,
        phone: phone(get("phone")) ?? "",
        title: get("title"),
        story: get("story"),
        goal: goal(),
        turnstileToken: token,
      });
    } catch {
      resetTurnstile();
      return stop(s.failed);
    }
    resetTurnstile();
    if (answer.kind === "invalid") {
      stop(s.invalid);
      showErrors(form, answer.fields, s.errors);
      return;
    }
    if (answer.kind !== "sent")
      return stop(answer.kind === "closed" ? s.closed : s.busy);
    busy = false;
    form.hidden = true;
    const line = slot("sent-line");
    if (line) line.textContent = fill(s.sent, { email });
    const sent = slot("sent");
    if (sent) {
      sent.hidden = false;
      sent.focus();
    }
  });
}

init();
