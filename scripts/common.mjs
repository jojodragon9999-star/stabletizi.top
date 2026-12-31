import fs from "node:fs";
export const read = f => fs.readFileSync(f, "utf8");
export const write = (f, text) => fs.writeFileSync(f, text);
export const site = JSON.parse(read("src/data/site.json"));
export const domain = site.domain;
export const keys = ['/', '/stable-airports/', '/research/peak-hours/', '/research/stability/', '/guides/choose-plan/', '/brands/kexinyun/', '/research/cost/'];
