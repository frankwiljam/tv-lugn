export const liveTvAppId = "com.webos.app.livetv";
export const foregroundUri = "ssap://com.webos.applicationManager/getForegroundAppInfo";
export function normalizeInputs(devices) {
  if (!Array.isArray(devices)) {
    return [];
  }
  const inputs = new Map();
  for (const device of devices) {
    if (!device || typeof device.id !== "string" || typeof device.appId !== "string") {
      continue;
    }
    inputs.set(device.id, {
      id: device.id,
      name:
        typeof device.label === "string" && device.label.trim()
          ? device.label
          : device.id,
      appId: device.appId,
      connected: device.connected === true,
    });
  }
  return [...inputs.values()];
}
