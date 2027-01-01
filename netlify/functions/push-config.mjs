import { getVapidConfig, jsonResponse } from './_pushStore.mjs';

export default async function handler() {
  const { configured, publicKey } = getVapidConfig();
  return jsonResponse({
    configured,
    publicKey,
    storage: 'netlify-blobs',
  });
}
