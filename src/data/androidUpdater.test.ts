import domesticRepo from '../../gitee-repository.txt?raw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkChannels, checkAndroidUpdateOnce, compareVersions, normalizeVersion, resetAndroidUpdateCheckForTests } from './androidUpdater';

afterEach(() => {
  vi.unstubAllGlobals();
  resetAndroidUpdateCheckForTests();
});

describe('Android GitHub updater', () => {
  it('compares semantic versions and strips the v prefix', () => {
    expect(normalizeVersion('v0.1.9')).toBe('0.1.9');
    expect(compareVersions('0.1.10', '0.1.9')).toBeGreaterThan(0);
    expect(compareVersions('0.1.8', '0.1.8')).toBe(0);
  });

  it('checks only once and selects the signed arm64 APK', async () => {
    vi.stubGlobal('window', {
      Epic7Updater: { downloadAndInstall: vi.fn() },
      setTimeout,
      clearTimeout,
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tag_name: 'v9.0.0', name: '新版', body: '更新说明',
        assets: [
          { name: 'Epic7-Calc-Mobile-v9.0.0-arm64.apk.sha256', browser_download_url: 'https://example.invalid/hash' },
          { name: 'Epic7-Calc-Mobile-v9.0.0-arm64.apk', browser_download_url: 'https://github.com/dandancow874/epic7-calc-mobile/releases/download/v9.0.0/app.apk', size: 123 },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(checkAndroidUpdateOnce()).resolves.toMatchObject({ latestVersion: '9.0.0', downloadSize: 123 });
    await expect(checkAndroidUpdateOnce()).resolves.toMatchObject({ latestVersion: '9.0.0' });
    expect(fetchMock).toHaveBeenCalledTimes(domesticRepo.trim() ? 2 : 1);
    if (domesticRepo.trim()) expect(fetchMock).toHaveBeenCalledWith(
      'https://gitee.com/api/v5/repos/' + domesticRepo.trim() + '/releases/latest', expect.any(Object));
  });
});

it('offers only matching domestic releases and tolerates either provider being offline', async () => {
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  const release = (v: string) => ({ ok: true, json: async () => ({ tag_name: 'v'+v, assets: [{name:'Epic7-Calc-Mobile-v'+v+'-arm64.apk'}] }) });
  const fetchMock = vi.fn().mockResolvedValue(release('9.0.0'));
  vi.stubGlobal('fetch',fetchMock);
  expect((await checkChannels('owner/mobile'))?.channels.map(c=>c.name)).toEqual(['国内 Gitee','国外 GitHub']);
  fetchMock.mockResolvedValueOnce(release('8.0.0'));
  expect((await checkChannels('owner/mobile'))?.channels.map(c=>c.name)).toEqual(['国外 GitHub']);
  fetchMock.mockResolvedValueOnce(release('9.0.0')).mockRejectedValueOnce(new Error());
  expect((await checkChannels('owner/mobile'))?.downloadUrl).toBe('https://gitee.com/owner/mobile/releases/download/v9.0.0/Epic7-Calc-Mobile-v9.0.0-arm64.apk');
  fetchMock.mockRejectedValueOnce(new Error());
  expect((await checkChannels('owner/mobile'))?.channels[0].name).toBe('国外 GitHub');
});
