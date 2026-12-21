import { execSync } from "node:child_process";

/**
 * A short label identifying this build, baked in at build time: the commit it
 * came from, plus when it was built. It ends up in two places — the server's
 * `/api/board` payload and the client bundle each screen loaded — and the gap
 * between those two is the thing worth seeing. See lib/build.ts.
 */
function buildStamp() {
  const git = (args) =>
    execSync(`git ${args}`, { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();

  let commit = "los"; // "loose": no commit behind this build.
  try {
    // A dirty tree is the normal state on a laptop and a warning sign on the
    // host, where a build should only ever follow a clean `git pull`.
    commit = git("rev-parse --short HEAD") + (git("status --porcelain") ? "*" : "");
  } catch {
    // Not a git checkout: a copied tree, a tarball, or the container build,
    // whose context leaves .git out on purpose. The cloud deploy passes the
    // commit in as GIT_SHA instead; without even that, the timestamp below
    // still tells one build from the next, which is most of the value.
    const sha = (process.env.GIT_SHA ?? "").trim();
    if (sha) commit = sha.slice(0, 7);
  }

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const when =
    `${pad(now.getDate())}-${pad(now.getMonth() + 1)} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return `${commit} · ${when}`;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Cloud Run: ship a minimal server bundle instead of the whole node_modules tree.
  output: "standalone",
  // Pin the workspace root. Left to infer it, Next picks the directory of the
  // first package-lock.json it finds walking up — so a checkout that sits
  // inside another project (a git worktree, say) builds its standalone server
  // into a nested path, and both scripts/build-standalone.sh and the
  // Dockerfile then copy a directory that holds nothing.
  turbopack: { root: import.meta.dirname },
  // The dev badge sits exactly where the message zone is — hide it so what you
  // see locally is what the kiosk shows.
  devIndicators: false,
  env: {
    // Inlined into the server *and* the client bundle at build time, so the two
    // can be compared later.
    NEXT_PUBLIC_BUILD: buildStamp(),
    // The screens' copy of the school's zone and language (see lib/timezone.ts):
    // a browser has no runtime environment to read TIMEZONE from.
    NEXT_PUBLIC_TIMEZONE: process.env.TIMEZONE || "Europe/Brussels",
    NEXT_PUBLIC_LOCALE: process.env.LOCALE || "nl-BE",
  },
};

export default nextConfig;
