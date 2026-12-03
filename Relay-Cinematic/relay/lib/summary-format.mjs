export const headings = [
  "Executive Overview & Completion Rate",
  "Current Momentum",
  "Bottlenecks & Risks",
  "Top 3 Recommended Next Actions",
];

/** Validate the four Markdown sections before inserting the verified metrics.
 * @param {string} markdown
 * @returns {string[] | null}
 */
export function summarySections(markdown) {
  const parts = markdown.trim().split(/^## /m);
  const sections = parts.slice(1);
  if (sections.length !== headings.length) return null;
  for (const [i, section] of sections.entries()) {
    const [heading, ...body] = section.split("\n");
    if (heading.trim() !== headings[i] || !body.join("\n").trim()) return null;
  }
  const actions = sections[3].match(/^\s*\d+[.)]\s+\S/gm) ?? [];
  return actions.length === 3 ? sections : null;
}
