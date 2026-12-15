import { greet } from "./domain/index.ts";

console.log(greet(process.argv[2] ?? ""));
