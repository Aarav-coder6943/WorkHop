import config from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

for (const [name, value] of [
  ["core-web-vitals", config],
  ["typescript", typescript],
]) {
  console.log(`${name}: isArray=${Array.isArray(value)} len=${value?.length}`);
  console.log(`  entries: ${JSON.stringify(value?.map((e) => Object.keys(e)))}`);
}
