/* eslint-disable @typescript-eslint/no-require-imports -- loaded with node --require, outside the app build */
// Preloaded into the app server by the e2e run: notes every request it makes to Supabase.
const fs = require("node:fs");
const path = require("node:path");

const file = process.env.METER_FILE;
const base = process.env.NEXT_PUBLIC_SUPABASE_URL;

if (file && base) {
    const real = globalThis.fetch;
    globalThis.fetch = async function (input, init) {
        const response = await real.call(this, input, init);
        const url = String(input?.url ?? input);
        if (url.startsWith(base)) {
            response.clone().arrayBuffer().then((body) => {
                // The folder may be missing: a run can put its results elsewhere.
                fs.mkdirSync(path.dirname(file), { recursive: true });
                fs.appendFileSync(file, `${JSON.stringify({ path: new URL(url).pathname, bytes: body.byteLength })}\n`);
            }).catch(() => undefined);
        }
        return response;
    };
}
