import { postHandlers } from "./post";
import { delay, http } from "msw";

export const delayHandler = http.all("*", async () => {
  await delay();
});

export const handlers = [
  delayHandler,
  ...postHandlers,
];
