// A directory of public app origins and their existing role-specific URL shapes.
// Never put access keys or complete private links in this file or the repository.
export type LinkId =
  | "push-crew" | "push-manager"
  | "food-team" | "food-chef" | "temp-capture" | "temp-review";

export type LinkSpec = {
  id: LinkId;
  role: string;
  title: string;
  description: string;
  origin: string;
  format: string;
  validate: (url: URL) => boolean;
};

const pushOrigin = "https://suites-push-tracker.coops5087.chatgpt.site";
const foodOrigin = "https://suites-food-ready.coops5087.chatgpt.site";
const tempOrigin = "https://mbs-temperature-log-tracker.coops5087.chatgpt.site";
const key = /^[A-Za-z0-9_-]{32}$/;
const privateSegment = /^[A-Za-z0-9_-]{16,}$/;
const simple = (prefix: string, pattern: RegExp) => (url: URL) => {
  const parts = url.pathname.split("/").filter(Boolean);
  return parts.length === 2 && parts[0] === prefix && url.pathname === "/" + prefix + "/" + parts[1] && pattern.test(parts[1])
    && !url.search && !url.hash;
};
const fragment = (path: string, role: string) => (url: URL) => {
  if (url.pathname !== path || url.search) return false;
  const params = new URLSearchParams(url.hash.slice(1));
  return [...params.keys()].length === 1 && key.test(params.get(role) || "");
};

export const links: Record<LinkId, LinkSpec> = {
  "push-crew": {
    id: "push-crew", role: "Staff", title: "Open Hot Box Tracker",
    description: "Dispatch and receive hot boxes from your assigned crew QR.",
    origin: pushOrigin, format: "Paste your crew QR access or saved scan link.",
    validate: url => simple("scan", key)(url) || fragment("/scan","crew")(url),
  },
  "push-manager": {
    id: "push-manager", role: "Manager", title: "Live Tracker",
    description: "View hot-box departures, arrivals and trip history.",
    origin: pushOrigin, format: "Paste your view-only manager tracker link.",
    validate: url => simple("dashboard", key)(url) || fragment("/dashboard","view")(url) || fragment("/","view")(url),
  },
  "food-team": {
    id: "food-team", role: "Staff", title: "Open Game Day Builds",
    description: "See which menu items are ready and manage food-ready alerts.",
    origin: foodOrigin, format: "Paste your Food Ready team access link.",
    validate: simple("team", key),
  },
  "food-chef": {
    id: "food-chef", role: "Chef", title: "Chef Controls",
    description: "Mark menu items ready and trigger registered team alerts.",
    origin: foodOrigin, format: "Paste your Food Ready chef access link.",
    validate: simple("chef", key),
  },
  "temp-capture": {
    id: "temp-capture", role: "Staff", title: "Temperature Log Capture",
    description: "Photograph and submit temperature logs by location.",
    origin: tempOrigin, format: "Paste your assigned temperature capture link.",
    validate: simple("capture", privateSegment),
  },
  "temp-review": {
    id: "temp-review", role: "Manager", title: "Temperature Log Review",
    description: "Search, view and download archived temperature log photos.",
    origin: tempOrigin, format: "Paste your private manager temperature review link.",
    validate: simple("review", privateSegment),
  },
};

export const protectedLinkIds: readonly LinkId[] = ["push-manager", "food-chef", "temp-review"];
export const isProtectedLink = (id: LinkId) => protectedLinkIds.includes(id);
export function isLinkId(id: string): id is LinkId {
  return Object.prototype.hasOwnProperty.call(links,id);
}

// Check the intended app and role, not whether a private key is currently valid.
// The original app remains responsible for authorization and revocation.
export function validateLink(spec: LinkSpec, value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.origin !== spec.origin || url.username || url.password || !spec.validate(url)) return null;
    return url.href;
  } catch {
    return null;
  }
}
