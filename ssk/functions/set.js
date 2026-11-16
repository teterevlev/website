import { ok, options } from "./_shared.js";

export function onRequestOptions() {
  return options();
}

export async function onRequestPost({ request }) {
  let body;
  try {
    body = await request.json();
  } catch {
    body = await request.text();
  }
  console.log("← POST /set", body);
  return ok();
}
