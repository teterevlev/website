import { ok, options } from "./_shared.js";

export function onRequestOptions() {
  return options();
}

export async function onRequestPost() {
  console.log("← POST /clear");
  return ok();
}
