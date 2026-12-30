import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { useLocation } from 'react-router-dom';

// Not during development, nor for a build that is tried out on the developer's own computer.
const IS_LIVE = import.meta.env.PROD && window.location.hostname !== 'localhost';

/** "/groups/3f2a…" becomes "/groups/[id]": one line in the reports, and no ids leave the app. */
const hideIds = (url: string) => url.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, '[id]');

const withoutIds = <T extends { url: string }>(event: T): T => ({ ...event, url: hideIds(event.url) });

/** Counts page views and measures loading speed with Vercel. No names, amounts or account details are sent. */
export function VercelInsights() {
    const route = hideIds(useLocation().pathname);
    if (!IS_LIVE) return null;
    return (
        <>
            <Analytics route={route} path={route} beforeSend={withoutIds} />
            <SpeedInsights route={route} beforeSend={withoutIds} />
        </>
    );
}
