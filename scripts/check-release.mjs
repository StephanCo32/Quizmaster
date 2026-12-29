// Is a deployment working? `node scripts/check-release.mjs https://the-production-url`
// Asks the health route and the start page, a few times before it gives up.
const base = process.argv[2]?.replace(/\/$/, "");
if (!base) {
    console.error("Usage: node scripts/check-release.mjs <url>");
    process.exit(2);
}

async function check() {
    const health = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(20_000) });
    const body = await health.json().catch(() => ({}));
    if (body.status !== "ok") throw new Error(`/api/health: ${health.status} ${JSON.stringify(body)}`);
    const start = await fetch(base, { signal: AbortSignal.timeout(20_000) });
    if (!start.ok || !(await start.text()).includes("Mitspielen")) throw new Error(`start page: ${start.status}`);
}

for (let attempt = 1; ; attempt++) {
    try {
        await check();
        console.log(`${base} is working.`);
        break;
    } catch (error) {
        console.error(`Attempt ${attempt}: ${error.message}`);
        if (attempt === 5) process.exit(1);
        await new Promise((resolve) => setTimeout(resolve, 10_000));
    }
}
