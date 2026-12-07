/** The first line of the Salesforce use-case text, cut at a word boundary to about 40 characters (D65). The user can still edit it. */
export function shortUseCaseName(text: string, max = 40): string {
  const first = (text.split(/\n|;/)[0] ?? "").replace(/\s+/g, " ").trim();
  if (!first) return "Use case 1";
  if (first.length <= max) return first;
  const cut = first.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return (at >= Math.floor(max / 2) ? cut.slice(0, at) : cut).replace(/[\s,.:\-]+$/, "");
}
