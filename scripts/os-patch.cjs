/**
 * Workaround for sandboxed environments where uv_interface_addresses is denied.
 * uni-app's update checker calls os.networkInterfaces() unguarded.
 */
const os = require("os");

const original = os.networkInterfaces;
os.networkInterfaces = function patchedNetworkInterfaces() {
  try {
    return original.call(this);
  } catch {
    return {};
  }
};
