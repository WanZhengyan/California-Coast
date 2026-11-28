import { handleRoom, wakeRoomCountdown } from "./room-service.js";
import { PROJECT_ORIGIN, serveProjectAPI } from "./project-http.js";

export { PROJECT_ORIGIN };
// A committed deadline also lives in D1. A later request can finish the start
// if the runtime restarts before this short background task fires.
async function waitForStart(db, code, deadline) {
  await new Promise(resolve => setTimeout(resolve, Math.max(0, deadline - Date.now())));
  await wakeRoomCountdown(db, code, deadline);
}

export function handleRoomHTTP(request, db, projectOrigin = PROJECT_ORIGIN, waitUntil) {
  const onCountdown = waitUntil && ((code, deadline) => waitUntil(waitForStart(db, code, deadline)));
  return serveProjectAPI(request, projectOrigin, () => handleRoom(request, db, onCountdown), true);
}
