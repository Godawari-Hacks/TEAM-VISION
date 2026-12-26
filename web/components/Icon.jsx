/** One picture from public/assets/icons.svg. */
export function Icon({ name }) {
  return (
    <svg aria-hidden="true">
      <use href={`/assets/icons.svg#${name}`} />
    </svg>
  );
}

export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 256 256" aria-hidden="true">
      <use href="/assets/icons.svg#scamshield-mark" />
    </svg>
  );
}
