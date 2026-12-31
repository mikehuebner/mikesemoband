// Which versions of the mixer app /app offers. Whatever uploads an app also writes its version to
// the same bucket: the release workflows in the mixery-business repo.
import { createServerFn } from '@tanstack/react-start';
import { env } from 'cloudflare:workers';

async function versionOf(platform: 'android' | 'ios') {
  const file = await env.APPS.get(`version-${platform}.txt`);
  return file === null ? null : (await file.text()).trim();
}

// The downloads work without this, so a failed read only hides the versions.
export const appVersionsFn = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const [android, ios] = await Promise.all([versionOf('android'), versionOf('ios')]);
    return { android, ios };
  } catch (error) {
    console.error('App versions failed to load', error);
    return { android: null, ios: null };
  }
});
