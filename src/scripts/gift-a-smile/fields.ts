/**
 * What the Gift a Smile forms share (the checkout, starting a Fundraiser, managing one): reading a field by its name,
 * which is its path in the request to pi-dash ("donor.email"), and showing an error under it. A field's error element
 * is #ga-f-<name with dashes>-err.
 */
type Field = HTMLInputElement | HTMLTextAreaElement;

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE = /^[6-9]\d{9}$/;
/** "+91 98450 12345", "098450 12345" and "9845012345" are the same mobile number; null when it isn't one */
export function phone(raw: string) {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return MOBILE.test(digits) ? `+91${digits}` : null;
}

export const field = (form: HTMLFormElement | null, name: string) =>
  form?.querySelector<Field>(`[name="${name}"]`) ?? null;
export const value = (form: HTMLFormElement | null, name: string) =>
  field(form, name)?.value.trim() ?? "";

export function setError(
  form: HTMLFormElement | null,
  name: string,
  message: string
) {
  const input = field(form, name);
  const error = document.getElementById(
    `ga-f-${name.replaceAll(".", "-")}-err`
  );
  if (message) input?.setAttribute("aria-invalid", "true");
  else input?.removeAttribute("aria-invalid");
  if (error) {
    error.textContent = message;
    error.hidden = !message;
  }
}

/** Marks the fields (ours by name, or what pi-dash said about one we have no words for), moves to the first one, and
 *  says whether there were any. */
export function showErrors(
  form: HTMLFormElement | null,
  fields: Record<string, string>,
  messages: Record<string, string>
) {
  const names = Object.keys(fields);
  for (const name of names)
    setError(form, name, messages[name] ?? fields[name] ?? "");
  names
    .map((name) => field(form, name))
    .find((el) => el !== null)
    ?.focus();
  return names.length > 0;
}
