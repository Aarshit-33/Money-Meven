import { lazy } from 'react';
import type { ComponentType } from 'react';

/** The code of a screen couldn't be downloaded. Nothing is wrong with the screen itself. */
export class ScreenLoadError extends Error { }

const RELOADED_AT = 'reloadedAt';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reloads when the server answers, because then a new version has replaced the old files. At most once a minute, so it can't loop. */
async function reloadForNewVersion(): Promise<boolean> {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < 60_000) return false;
    const isServerUp = await fetch('/', { cache: 'no-store' }).then((res) => res.ok, () => false);
    if (!isServerUp) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    window.location.reload();
    return true;
}

/** Loads a screen when it is first opened. A short break in the connection is retried before the user notices. */
export function lazyPage(load: () => Promise<{ default: ComponentType }>) {
    return lazy(async () => {
        for (const pause of [500, 1500, 3000, 0]) {
            try {
                return await load();
            } catch (error) {
                console.warn('A screen could not be loaded', error);
                if (!navigator.onLine) break;
                await wait(pause);
            }
        }
        // While the page reloads, keep showing the loading state.
        if (await reloadForNewVersion()) return new Promise<never>(() => { });
        throw new ScreenLoadError();
    });
}
