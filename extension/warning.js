// The red page. The blocked address arrives in ?u= and is only shown as text until the person chooses to open it.

const api = globalThis.browser ?? globalThis.chrome;
const get = (id) => document.getElementById(id);
const url = parseLink(new URLSearchParams(location.search).get("u") || "");

async function closePage() {
  const tab = await api.tabs.getCurrent();
  await api.tabs.create({}); // A new tab first, so closing the last tab does not close the browser.
  await api.tabs.remove(tab.id);
}

get("close").addEventListener("click", closePage);

if (url) {
  const found = checkLink(url, 0);
  const brand = found.find((item) => item.brand)?.brand;
  if (brand) get("title").textContent = `Stop. This looks like a fake ${brand.name} website.`;
  get("address").textContent = url.hostname;
  get("reasons").append(
    ...found.map((item) => {
      const line = document.createElement("li");
      line.textContent = item.text;
      return line;
    }),
  );

  if (brand?.official) {
    get("real").href = `https://${brand.official[0]}/`;
    get("real").textContent = `Go to the real ${brand.name}`;
    get("real").hidden = false;
  }

  get("open").addEventListener("click", async () => {
    const { allowed } = await api.storage.session.get({ allowed: [] });
    await api.storage.session.set({ allowed: [...new Set([...allowed, url.hostname])] });
    location.replace(url.href);
  });
} else {
  document.querySelector("details").hidden = true;
}

get("title").focus();
