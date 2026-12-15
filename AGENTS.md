## Before you push

Run `bun run verify` and paste its last lines into the pull request. There is no hosted CI: this command, the pre-push hook that runs it, and the deploy build are the only gates. Run `git config core.hooksPath .githooks` once per clone if `bun install` did not already turn the hook on.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
