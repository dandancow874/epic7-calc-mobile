import domesticRepo from '../../gitee-repository.txt?raw';

const RELEASES_URL = 'https://api.github.com/repos/dandancow874/epic7-calc-mobile/releases/latest';

export type AndroidUpdate = {
  channels: { name: string; url: string; size: number }[];
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
  downloadSize: number;
  fileName: string;
  releaseName: string;
  releaseNotes: string;
};

type GitHubRelease = {
  tag_name?: string;
  name?: string;
  body?: string;
  assets?: Array<{ name?: string; browser_download_url?: string; size?: number }>;
};

declare global {
  interface Window {
    Epic7Updater?: {
      downloadAndInstall(url: string, fileName: string): void;
    };
  }
}

export const CURRENT_ANDROID_VERSION = normalizeVersion(__APP_VERSION__);

let startupCheck: Promise<AndroidUpdate | null> | undefined;

// Share the in-flight result when React remounts the startup prompt.
export function checkAndroidUpdateOnce(): Promise<AndroidUpdate | null> {
  if (!window.Epic7Updater) return Promise.resolve(null);
  return startupCheck ??= checkChannels(domesticRepo.trim());
}

export async function checkChannels(repo: string): Promise<AndroidUpdate | null> {
  const sources = [{ name: '国外 GitHub', api: RELEASES_URL, root: 'https://github.com/dandancow874/epic7-calc-mobile' }];
  if (/^[\w-]+\/[\w.-]+$/.test(repo) && !/\/\.{1,2}$/.test(repo)) {
    sources.unshift({ name: '国内 Gitee', api: 'https://gitee.com/api/v5/repos/' + repo + '/releases/latest', root: 'https://gitee.com/' + repo });
  }
  const results = await Promise.all(sources.map(async source => {
    const release = await fetchLatestRelease(source.api);
    if (!release || !/^v?\d+\.\d+\.\d+$/.test(release.tag_name ?? '') || !Array.isArray(release.assets)) return null;
    const tag = release.tag_name!;
    const version = normalizeVersion(tag);
    if (compareVersions(version, CURRENT_ANDROID_VERSION) <= 0) return null;
    const fileName = 'Epic7-Calc-Mobile-v' + version + '-arm64.apk';
    const asset = release.assets.find(item => item?.name === fileName);
    if (!asset) return null;
    const url = source.root + '/releases/download/' + tag + '/' + fileName;
    return { release, version, fileName, channel: { name: source.name, url, size: Math.max(0, Number(asset.size) || 0) } };
  }));
  const available = results.filter(item => item !== null).sort((a,b) => compareVersions(b.version, a.version));
  if (!available.length) return null;
  const {release, version, fileName, channel} = available[0];
  return {
    channels: available.filter(item => item.version === version).map(item => item.channel),
    currentVersion: CURRENT_ANDROID_VERSION, latestVersion: version, fileName,
    downloadUrl: channel.url, downloadSize: channel.size,
    releaseName: release.name || 'v' + version,
    releaseNotes: release.body || '该版本未填写更新说明。',
  };
}

export function downloadAndroidUpdate(update: AndroidUpdate, index = 0) {
  if (!window.Epic7Updater) throw new Error('当前环境不支持APK安装');
  window.Epic7Updater.downloadAndInstall(update.channels[index].url, update.fileName);
}

export function formatDownloadSize(bytes: number) {
  return bytes > 0 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : '大小未知';
}

export function normalizeVersion(value: string) {
  return value.trim().replace(/^v/i, '') || '0.0.0';
}

export function compareVersions(left: string, right: string) {
  const leftParts = normalizeVersion(left).split('.').map(item => Number(item) || 0);
  const rightParts = normalizeVersion(right).split('.').map(item => Number(item) || 0);
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] || 0) - (rightParts[index] || 0);
    if (difference) return difference;
  }
  return 0;
}

async function fetchLatestRelease(api: string): Promise<GitHubRelease | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(api, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function resetAndroidUpdateCheckForTests() {
  startupCheck = undefined;
}
