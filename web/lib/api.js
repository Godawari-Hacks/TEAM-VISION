// Talking to server.py.

/** Sends an action such as "login". Throws an Error with words for the visitor and, for a wrong answer, its field. */
export async function send(action, body = {}) {
  let response;
  try {
    response = await fetch(`/api/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not connect. Check your internet and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { field: data.field });
}

/** Reads something such as "me". Gives null when the server does not answer. */
export async function get(name) {
  try {
    const response = await fetch(`/api/${name}`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
