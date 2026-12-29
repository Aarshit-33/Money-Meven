import { Link } from 'react-router-dom';

/** The app name on phones. Wide screens show it in the sidebar. */
export default function TopBar() {
    return (
        <div className="flex h-14 items-center border-b bg-card px-4 lg:hidden">
            <Link to="/" className="flex min-h-11 items-center gap-2.5 font-semibold">
                <img src="/favicon.svg" alt="" className="size-7" /> Money Maven
            </Link>
        </div>
    );
}
